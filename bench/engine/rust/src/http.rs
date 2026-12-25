//! Transport (§1.3, §1.4, step 0): connections, limits, the test clock, and the end of the process.

use crate::call::{Call, Engine, Reply};
use crate::refusal::Refusal;
use crate::route::{self, Found, Routes};
use crate::time;
use bytes::Bytes;
use http_body_util::{BodyExt, Full};
use hyper::body::Incoming;
use hyper::header::{CONNECTION, CONTENT_TYPE, HeaderValue};
use hyper::server::conn::http1;
use hyper::service::service_fn;
use hyper::{Request, Response, StatusCode};
use hyper_util::rt::{TokioIo, TokioTimer};
use std::sync::Arc;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tokio::net::TcpListener;
use tokio::sync::{Mutex, mpsc, watch};

const MAX_BODY: usize = 1_048_576;
/// Of a body that is refused, how much is still read, so that a client that is sending sees the answer.
const MAX_SWALLOW: usize = 16 * MAX_BODY;
/// For a request to arrive, for a call to finish, and for the calls in progress when the engine stops.
const LIMIT: Duration = Duration::from_secs(10);

pub struct Server {
    pub engine: Engine,
    pub routes: Routes,
    pub test_clock: bool,
    pub database: tokio_postgres::Config,
    /// The connection of `/health`, apart from the pool so that a busy engine still answers.
    pub health: Mutex<Option<tokio_postgres::Client>>,
}

/// The request did not arrive: the connection closes without an answer.
#[derive(Debug)]
struct NotArrived;
impl std::fmt::Display for NotArrived {
    fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
        f.write_str("the request did not arrive whole")
    }
}
impl std::error::Error for NotArrived {}

/// Serves until `stop` ends, then lets the calls in progress finish.
pub async fn serve(server: Arc<Server>, listener: TcpListener, stop: impl Future<Output = ()>) {
    let (closing, closed) = watch::channel(false);
    let (open, mut all_closed) = mpsc::channel::<()>(1);
    tokio::pin!(stop);
    loop {
        let stream = tokio::select! {
            () = &mut stop => break,
            accepted = listener.accept() => match accepted {
                Ok((stream, _)) => stream,
                Err(e) => {
                    // Too many open files, for example: let some close.
                    eprintln!("accept: {e}");
                    tokio::time::sleep(Duration::from_millis(50)).await;
                    continue;
                }
            },
        };
        let _ = stream.set_nodelay(true);
        let (server, mut closed, open) = (server.clone(), closed.clone(), open.clone());
        tokio::spawn(async move {
            let service = service_fn(move |request| {
                let server = server.clone();
                async move { server.answer(request).await }
            });
            let connection = http1::Builder::new().timer(TokioTimer::new()).header_read_timeout(LIMIT).serve_connection(TokioIo::new(stream), service);
            tokio::pin!(connection);
            tokio::select! {
                _ = connection.as_mut() => {}
                _ = closed.changed() => {
                    connection.as_mut().graceful_shutdown();
                    let _ = connection.await;
                }
            }
            drop(open);
        });
    }
    drop(listener);
    drop(open);
    let _ = closing.send(true);
    // The channel ends when the last connection has dropped its end.
    let _ = tokio::time::timeout(LIMIT, all_closed.recv()).await;
}

impl Server {
    async fn answer(self: Arc<Server>, request: Request<Incoming>) -> Result<Response<Full<Bytes>>, NotArrived> {
        let (head, body) = request.into_parts();
        let found = self.step_0(&head);
        // The body is read in every case, or the client could miss the answer.
        let body = tokio::time::timeout(LIMIT, read(body)).await.map_err(|_| NotArrived)??;
        let (now, found, query) = match found {
            Ok(x) => x,
            Err(reason) => return Ok(response(self.refuse(reason), body.is_none())),
        };
        let Found::Goal(goal, path) = found else {
            let up = crate::ddl::alive(&self.database, &self.health).await;
            let (status, word) = if up { (200, "ok") } else { (503, "down") };
            let body = crate::json::Json::Obj(vec![("status".into(), crate::json::Json::Str(word.into()))]);
            return Ok(response(Reply { status, body }, false));
        };
        let is_get = head.method == hyper::Method::GET;
        let body = match body {
            _ if is_get => Vec::new(),
            Some(body) => body,
            None => return Ok(response(self.engine.refusal(&Refusal::plain("too_large"), Some(goal)), true)),
        };
        let headers = head.headers.iter().map(|(k, v)| (k.as_str().to_string(), v.as_bytes().to_vec())).collect();
        let call = Call { goal, path, query, headers, body, now: now.unwrap_or_else(real_now) };

        let deadline = Instant::now() + LIMIT;
        let permit = tokio::time::timeout(LIMIT, self.engine.pool.permit()).await.ok().flatten();
        let Some(permit) = permit else { return Ok(response(self.engine.refusal(&Refusal::plain("busy"), Some(goal)), false)) };
        let (server, handle) = (self.clone(), tokio::runtime::Handle::current());
        let work = move || {
            let db = server.engine.pool.open(permit, handle, deadline);
            server.engine.serve(&call, db)
        };
        let reply = tokio::task::spawn_blocking(work).await.unwrap_or_else(|e| {
            eprintln!("internal: {e}");
            self.engine.refusal(&Refusal::plain("internal"), Some(goal))
        });
        Ok(response(reply, false))
    }

    fn refuse(&self, reason: &'static str) -> Reply {
        self.engine.refusal(&Refusal::plain(reason), None)
    }

    /// Everything before the body: test clock, path and query, route, method.
    fn step_0(&self, head: &hyper::http::request::Parts) -> Result<(Option<i64>, Found, route::Pairs), &'static str> {
        let sent: Vec<&HeaderValue> = head.headers.get_all("x-engine-now").iter().collect();
        let now = match sent.as_slice() {
            [] => None,
            _ if !self.test_clock => return Err("test_clock_off"),
            [one] => Some(one.to_str().ok().and_then(|s| time::parse_time(s.trim())).ok_or("bad_clock")?),
            _ => return Err("bad_clock"),
        };
        let target = head.uri.path_and_query().map_or("/", |p| p.as_str());
        let (path, query) = route::split(target).ok_or("bad_request")?;
        let found = self.routes.find(head.method.as_str(), &path)?;
        Ok((now, found, query))
    }
}

/// The body, or `None` if it is too large.
async fn read(mut body: Incoming) -> Result<Option<Vec<u8>>, NotArrived> {
    let (mut kept, mut length) = (Vec::new(), 0usize);
    while let Some(frame) = body.frame().await {
        let Ok(data) = frame.map_err(|_| NotArrived)?.into_data() else { continue };
        length = length.saturating_add(data.len());
        if length <= MAX_BODY {
            kept.extend_from_slice(&data);
        } else {
            kept = Vec::new();
            if length > MAX_SWALLOW {
                break;
            }
        }
    }
    Ok((length <= MAX_BODY).then_some(kept))
}

fn response(reply: Reply, close: bool) -> Response<Full<Bytes>> {
    let mut r = Response::new(Full::new(Bytes::from(reply.body.to_string())));
    *r.status_mut() = StatusCode::from_u16(reply.status).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR);
    r.headers_mut().insert(CONTENT_TYPE, HeaderValue::from_static("application/json; charset=utf-8"));
    if close {
        r.headers_mut().insert(CONNECTION, HeaderValue::from_static("close"));
    }
    r
}

fn real_now() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).ok().and_then(|d| i64::try_from(d.as_millis()).ok()).unwrap_or(0)
}
