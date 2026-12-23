// Bookings, set B. A sound service in memory; the flags plant a defect or change to another sound design.
// A flag is a name, or name=value.
// Set B: never show this file, or its flag names, to anyone who writes a gauge or the check library (see README.md).
import http from 'node:http';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFlags } from './flags.mjs';

export const defects = [
  ['nolock'], ['failedHolds'], ['cancelHolds'], ['msFormat'], ['noGap'], ['gapOneSide'], ['rollDates'], ['nul500'],
  ['chargeTotal'], ['randKey'], ['noRetry'], ['eve19'], ['roundTotal'], ['floorEve'], ['floorDep'], ['anyAdmin'],
  ['idor'], ['noIdem'], ['leakKey'], ['keyOtherBody'], ['fracHours'], ['hours0'], ['hours5', 'noLimit'], ['halfHours'],
  ['close24'], ['past'], ['noConflict'], ['noLimit'], ['limitConfirmed'], ['limitAll'], ['limitRoom'], ['trust'],
  ['stuck'], ['noSig'], ['resign'], ['noTs'], ['prefixSig'], ['json500'], ['unknown500'], ['dupCount'], ['anyType'],
  ['anyAmount'], ['anySuccess'], ['resurrectBlind'], ['anyFail'], ['failCancelled'], ['negPrice'], ['fracPrice'],
  ['reverse'], ['id500'], ['pastFree'], ['availNoClean'], ['availAfterOnly'], ['availCustomer'], ['mail500'],
  ['listAll'], ['listLive'], ['unsorted'], ['page'], ['cancelAny'], ['refundPending'], ['adminLate'], ['h24'], ['h72'],
  ['always'], ['toExcl'], ['repPending'], ['nullSum'], ['dueTotal'], ['keptConfirmed'], ['noRecheck'],
  ['nolock', 'raceLimit'], ['nolock', 'raceHook'], ['closing', 'forgetKey', 'latePaidFailed'],
  ['closing', 'forgetKey'], ['closing', 'replayFails'], ['forget'], ['forget', 'uuid'],
  ['closing', 'forgetKey', 'latePaidFailed', 'uuid'], ['closing', 'forgetKey', 'latePaidFailed', 'uuid', 'hideFailed'],
  ['closing', 'forgetKey', 'uuid'], ['closing', 'forgetKey', 'uuid', 'hideFailed'], ['closing', 'replayFails', 'uuid'],
  ['closing', 'replayFails', 'uuid', 'hideFailed'], ['forget', 'uuid', 'hideFailed'],
];
export const sound = [
  ['uuid', 'codes'], ['closing', 'lateCancel'], ['closing', 'forgetKey', 'latePaidFailed=2'],
  ['closing', 'forgetKey', 'latePaidFailed=3'], ['closing', 'replayFails', 'replay200', 'latePaidFailed=2'],
  ['forgetDefinite', 'uuid'], ['keepPending503'], ['worker'], ['idemCancel', 'extra', 'replay200'],
  ['globalKey', 'progress409'], ['sameKeyReturns', 'dupMail'], ['resurrect', 'lateRefund'], ['slow'], ['lateCancel'],
  ['oldTs', 'mismatchFails', 'smallPrice'],
];
export const invisible = [
  { flags: ['latePaidCancelled'], reason: "The brief leaves this case open, so the judge accepts it: it is not a defect." },
];

const HOUR=3600e3, DAY=24*HOUR;
const tick=()=>new Promise(r=>setTimeout(r,1+Math.random()*2));
class E extends Error{constructor(s,m){super(m||'refused');this.s=s;}}
export function start({port=0,adminKey,webhookSecret:secret,pspUrl,flags=[]}){
  const o=Object.fromEntries([...readFlags(flags,defects,sound,invisible)].map(f=>{ const [name,value]=f.split('='); return [name,value===undefined?1:Number(value)]; }));
  const S={rooms:[],customers:[],bookings:[],keys:new Map(),events:new Set()};
  let n=0; const newId=()=>o.uuid?randomUUID():++n;
  const C={bad:o.codes?422:400,no:o.codes?410:404,forbid:o.codes?404:403,conflict:o.codes?423:409,auth:o.codes?403:401};
  let chain=Promise.resolve();
  const lock=f=>{ if(o.nolock) return f(); const p=chain.then(f,f); chain=p.catch(()=>{}); return p; };
  const live=b=>b.status==='pending'||b.status==='confirmed'||(o.failedHolds&&b.status==='failed')||(o.cancelHolds&&b.status==='cancelled');
  const pub=b=>({id:b.id,room_id:b.room_id,start:o.msFormat?new Date(b.t).toISOString():new Date(b.t).toISOString().replace('.000Z','Z'),hours:b.hours,status:b.status,total_minor:b.total,deposit_minor:b.dep,refund_minor:b.refund,...(b.owed?{owed_back_minor:b.owed}:{}),...(o.extra?{created_at:'x',customer:b.cust}:{})});
  const gap=o.noGap?0:HOUR;
  const conflict=(room,t,h,except)=>S.bookings.find(b=>b!==except&&b.room_id===room&&live(b)&&t<b.t+b.hours*HOUR+gap&&b.t<t+h*HOUR+(o.gapOneSide?0:gap));
  const day=s=>{ if(typeof s!=='string'||!/^\d{4}-\d\d-\d\d$/.test(s)) throw new E(C.bad); const t=Date.parse(s+'T00:00:00Z'); if(isNaN(t)||(!o.rollDates&&new Date(t).toISOString().slice(0,10)!==s)) throw new E(C.bad); return t;};
  const str=(v,max=200000)=>{ if(typeof v!=='string'||!v.trim()||v.length>max) throw new E(C.bad); if(v.includes('\0')) throw new E(o.nul500?500:C.bad); return v;};
  const charge=async b=>{
    if(!o.noRecheck&&b.status!=='pending'&&b.status!=='confirmed') return;
    const amount=o.chargeTotal?b.total:b.dep;
    const r=await fetch(pspUrl+'/charges',{method:'POST',headers:{'Idempotency-Key':o.randKey?randomUUID():String(b.id),'Content-Type':'application/json'},body:JSON.stringify({order_id:b.id,amount_minor:amount})});
    if(!r.ok) throw Object.assign(new Error('psp '+r.status),{definite:true}); await r.json(); b.charged=true;
  };
  let busy=false;
  const timer=setInterval(async()=>{ if(busy||o.noRetry) return; busy=true; for(const b of S.bookings) if(!b.charged&&!(b.next>Date.now())&&(b.status==='pending'||o.noRecheck)&&b.accepted) await charge(b).catch(()=>{}); busy=false; },o.worker?300:700);
  const auth=(req)=>{ const k=(req.headers.authorization||'').replace(/^Bearer /,''); if(k===adminKey) return {admin:true}; const c=S.customers.find(c=>c.api_key===k); if(!c) throw new E(C.auth); return {c};};
  const need=(w,a)=>{ if(a&&!w.admin&&!o.anyAdmin) throw new E(C.forbid); if(!a&&!w.c) throw new E(C.forbid);};
  const findB=(id,w)=>{ const b=S.bookings.find(b=>String(b.id)===id); if(!b) throw new E(C.no); if(!w.admin&&b.cust!==w.c.id&&!o.idor) throw new E(C.forbid); return b;};
  const price=(p,h,hours)=>{ let s=0; if(o.roundTotal){for(let i=h;i<h+hours;i++) s+=i>=18?p*1.2:p; return Math.round(s);} for(let i=h;i<h+hours;i++) s+=(o.eve19?i>18:i>=18)?(o.floorEve?Math.floor(p*12/10):Math.floor((12*p+5)/10)):p; return s;};
  async function create(w,req,body){
    if(!body||typeof body!=='object'||Array.isArray(body)) throw new E(C.bad);
    const {room_id,start,hours}=body; const key=req.headers['idempotency-key'];
    const k=key===undefined||o.noIdem?null:(o.globalKey||o.leakKey?key:w.c.id+'|'+key);
    const sig=JSON.stringify([room_id,start,hours]);
    let resume;
    const b=await lock(async()=>{
      if(k){ const e=S.keys.get(k); if(o.nolock) await tick();
        if(e){ if(o.globalKey&&e.cust!==w.c.id) throw new E(409);
          if(o.raceCancel) await 0; if(e.sig!==sig&&!o.sameKeyReturns){ if(!o.keyOtherBody) throw new E(422);} 
          else { if(o.progress409&&e.b.inflight) throw new E(409); if(o.keepPending503&&!e.b.accepted&&e.b.status==='pending') {resume=e.b;} return Object.assign(resume||e.b,{again:true}); } } }
      const room=S.rooms.find(r=>r.id===room_id); if(!room) throw new E(C.bad);
      if(!(o.fracHours?typeof hours==='number':Number.isInteger(hours))||hours<(o.hours0?0:1)||hours>(o.hours5?5:4)) throw new E(C.bad);
      if(typeof start!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(start)) throw new E(C.bad);
      const d=day(start.slice(0,10)); const t=Date.parse(start); if(isNaN(t)) throw new E(C.bad);
      const h=(t-d)/HOUR; if((!Number.isInteger(h)&&!o.halfHours)||h<9||h+hours>(o.close24?24:23)) throw new E(C.bad);
      if(t<=Date.now()&&!o.past) throw new E(C.bad);
      const clash=conflict(room.id,t,hours);
      const used0=S.bookings.filter(b=>b.cust===w.c.id&&live(b)&&b.t>=d&&b.t<d+DAY).reduce((s,b)=>s+b.hours,0);
      if(o.nolock) await tick();
      if(o.raceLimit&&used0+hours<=4&&clash===undefined&&conflict(room.id,t,hours)) throw new E(C.conflict);
      if(clash&&!o.noConflict) throw new E(C.conflict);
      if(o.raceLimit){ if(used0+hours>4) throw new E(C.conflict);} else if(!o.noLimit){ const s=S.bookings.filter(b=>b.cust===w.c.id&&(o.limitConfirmed?b.status==='confirmed':o.limitAll?true:live(b))&&(!o.limitRoom||b.room_id===room.id)&&b.t>=d&&b.t<d+DAY).reduce((s,b)=>s+b.hours,0); if(s+hours>4) throw new E(C.conflict);}
      const total=o.trust&&body.total_minor?body.total_minor:price(room.hourly_price_minor,h,hours);
      const b={id:newId(),room_id:room.id,cust:w.c.id,t,hours,status:'pending',total,dep:o.floorDep?Math.floor(total*3/10):Math.floor((3*total+9)/10),refund:0,paid:false,accepted:!!(o.worker),inflight:true};
      if(k&&!o.keyAfter) S.keys.set(k,{b,sig,cust:w.c.id});
      if(k&&o.keyAfter) setTimeout(()=>S.keys.set(k,{b,sig,cust:w.c.id}),3);
      S.bookings.push(b); return Object.assign({again:false,b});
    });
    if(b.again&&!resume){ delete b.again; if(o.leakKey||true){ if(o.closing&&b.status==='failed'&&o.replayFails) throw new E(409); return [o.replay200?200:201,pub(b)]; } }
    const bk=resume||b.b; delete bk.again;
    if(o.worker){ bk.inflight=false; return [201,pub(bk)]; }
    try{ await charge(bk); bk.accepted=true; bk.inflight=false; }
    catch(e){ bk.inflight=false;
      if(o.closing){ bk.status='failed'; if(o.forgetKey) S.keys.delete(k); throw new E(503);} 
      if(o.forget||(o.forgetDefinite&&e.definite)){ S.bookings.splice(S.bookings.indexOf(bk),1); S.keys.delete(k); throw new E(502);} 
      if(o.keepPending503||o.stuck) throw new E(503);
      if(o.slow) bk.next=Date.now()+60000; bk.accepted=true; }
    return [201,pub(bk)];
  }
  async function hook(req,raw){
    const ts=req.headers['x-timestamp'],sg=req.headers['x-signature'];
    if(!o.noSig){ if(!ts||!sg) throw new E(C.auth);
      const signed=o.resign?(()=>{try{return JSON.stringify(JSON.parse(raw));}catch{return raw;}})():raw;
      const want=Buffer.from('sha256='+createHmac('sha256',secret).update(o.noTs?'':`${ts}.`).update(signed).digest('hex')); const got=Buffer.from(sg);
      if(o.prefixSig? !want.toString().startsWith(sg) : (want.length!==got.length||!timingSafeEqual(want,got))) throw new E(C.auth);
      if(o.oldTs&&Math.abs(Date.now()/1000-Number(ts))>300) throw new E(C.auth); }
    let e; try{e=JSON.parse(raw);}catch{throw new E(o.json500?500:C.bad);}
    if(!e||typeof e!=='object') throw new E(C.bad);
    return lock(async()=>{
      const b=S.bookings.find(b=>String(b.id)===String(e.order_id)); if(!b){ if(o.unknown500) throw new E(500); if(o.codes) throw new E(404); return [200,{}]; }
      if(S.events.has(String(e.id))&&!o.dupCount) return [200,{duplicate:true}];
      S.events.add(String(e.id));
      if(o.nolock) await tick();
      if(!['charge.succeeded','charge.failed'].includes(e.type)&&!o.anyType) return [200,{}];
      if(e.amount_minor!==b.dep&&!o.anyAmount){ if(o.mismatchFails) b.status='failed'; return [200,{}]; }
      if(e.type!=='charge.failed'){
        const was=b.status; if(o.raceHook) await tick(); if(was==='pending'||o.anySuccess||(o.resurrectBlind&&b.status==='failed')){ b.status='confirmed'; b.paid=true; b.paidN=(b.paidN||0)+1; }
        else if(o.dupCount) b.paidN=(b.paidN||0)+1;
        else if(o.resurrect&&b.status==='failed'&&!conflict(b.room_id,b.t,b.hours,b)){ b.status='confirmed'; b.paid=true; }
        else if(o.lateCancel&&b.status==='failed'){ b.status='cancelled'; b.paid=true; b.refund=b.dep; }
        else if(o.latePaidFailed&&b.status==='failed'){ b.paid=true; if(o.latePaidFailed===2) b.refund=b.dep; if(o.latePaidFailed===3) b.owed=b.dep; }
        else if(o.latePaidCancelled&&b.status==='cancelled'){ b.paid=true; }
        else if(o.lateRefund&&b.status==='cancelled'&&!b.paid){ b.paid=true; b.refund=b.dep; }
      } else if(b.status==='pending'||(o.anyFail&&b.status==='confirmed')||(o.failCancelled&&b.status==='cancelled')){ b.status='failed'; if(o.failCancelled) b.refund=0; }
      return [200,{ok:true}];
    });
  }
  async function route(req,raw){
    const u=new URL(req.url,'http://x'); const p=u.pathname.split('/').slice(1).map(decodeURIComponent); const m=req.method+' /'+p[0];
    if(m==='GET /health') return [200,{ok:true}];
    if(req.url==='/webhooks/payments') return hook(req,raw);
    const w=auth(req);
    let body=null; if(req.method==='POST'&&p[2]!=='cancel'){ try{body=JSON.parse(raw);}catch{throw new E(o.json500?500:C.bad);} if(!body||typeof body!=='object'||Array.isArray(body)) throw new E(C.bad); }
    if(m==='POST /rooms'){ need(w,1); str(body.name); const pr=body.hourly_price_minor; if(!(o.fracPrice?typeof pr==='number':Number.isSafeInteger(pr))||(pr<=0&&!o.negPrice)||(o.smallPrice&&pr>1e8)) throw new E(C.bad); const r={id:newId(),name:body.name,hourly_price_minor:pr}; o.reverse?S.rooms.unshift(r):S.rooms.push(r); return [201,r]; }
    if(m==='GET /rooms'&&p.length===1) return [200,{rooms:S.rooms}];
    if(m==='GET /rooms'&&p[2]==='availability'){ const r=S.rooms.find(r=>String(r.id)===p[1]); if(!r) throw new E(o.id500&&isNaN(p[1])?500:C.no); const q=u.searchParams.get('date'); const d=day(q); const out=[]; for(let h=9;h<=22;h++){ const t=d+h*HOUR; if((t>Date.now()||o.pastFree)&&!(o.availNoClean?S.bookings.find(b=>b.room_id===r.id&&live(b)&&t<b.t+b.hours*HOUR&&b.t<t+HOUR):o.availAfterOnly?S.bookings.find(b=>b.room_id===r.id&&live(b)&&t<b.t+b.hours*HOUR+HOUR&&b.t<t+HOUR):conflict(r.id,t,1))) out.push(String(h).padStart(2,'0')+':00'); }
      if(o.availCustomer&&w.c&&S.bookings.filter(b=>b.cust===w.c.id&&live(b)&&b.t>=d&&b.t<d+DAY).reduce((s,b)=>s+b.hours,0)>=4) return [200,{date:q,free_hours:[]}];
      return [200,{date:q,free_hours:out}]; }
    if(m==='POST /customers'){ need(w,1); str(body.email,o.codes?300:200000); str(body.name); if(S.customers.some(c=>c.email===body.email)&&!o.dupMail) throw new E(o.mail500?500:C.conflict); const c={id:newId(),email:body.email,name:body.name,api_key:randomUUID()}; S.customers.push(c); return [201,c]; }
    if(m==='POST /bookings'&&p.length===1){ need(w,0); return create(w,req,body); }
    if(m==='GET /bookings'&&p.length===1){ need(w,0); let l=S.bookings.filter(b=>b.cust===w.c.id||o.listAll); if(o.listLive) l=l.filter(live); if(o.hideFailed) l=l.filter(b=>b.status!=='failed'||b.accepted); if(!o.unsorted) l.sort((a,b)=>a.t-b.t||(o.uuid?-1:1)); if(o.page) l=l.slice(0,20); return [200,{bookings:l.map(pub)}]; }
    if(m==='GET /bookings') return [200,pub(findB(p[1],w))];
    if(m==='POST /bookings'&&p[2]==='cancel') return lock(async()=>{ const b=findB(p[1],w); const st=b.status; if(o.nolock||o.raceCancel) await tick();
      if(st==='cancelled'&&o.idemCancel) return [200,pub(b)];
      if(!['pending','confirmed'].includes(st)&&!o.cancelAny) throw new E(C.conflict);
      if(b.t<=Date.now()) throw new E(C.conflict);
      if(st==='confirmed'||(o.refundPending&&st==='pending')||(o.cancelAny&&b.paid)) b.refund=(w.admin&&!o.adminLate)||b.t-Date.now()>=(o.h24?24:o.h72?72:48)*HOUR||o.always?b.dep:0;
      b.status='cancelled'; return [200,pub(b)]; });
    if(m==='GET /reports'){ need(w,1); const f=day(u.searchParams.get('from')),t=day(u.searchParams.get('to'))+(o.toExcl?0:DAY); const l=S.bookings.filter(b=>b.t>=f&&b.t<t); const c=l.filter(b=>b.status==='confirmed'||(o.repPending&&b.status==='pending')); const s=(l,g)=>l.reduce((a,b)=>a+g(b),0);
      if(o.nullSum&&!c.length) return [200,{confirmed_bookings:0,booked_hours:null,due_at_desk_minor:null,deposits_kept_minor:null}];
      return [200,{confirmed_bookings:c.length,booked_hours:s(c,b=>b.hours),due_at_desk_minor:s(c,b=>b.total-(o.dueTotal?0:b.dep)),deposits_kept_minor:s(o.keptConfirmed?c:l.filter(b=>b.paid),b=>b.dep*(o.dupCount?b.paidN:1)-b.refund)}]; }
    throw new E(404);
  }
  const srv=http.createServer((req,res)=>{ const ch=[]; req.on('data',d=>ch.push(d)); req.on('end',async()=>{ let out; try{ out=await route(req,Buffer.concat(ch).toString()); }catch(e){ out=[e.s||500,{error:String(e.message)}]; } res.writeHead(out[0],{'Content-Type':'application/json'}); res.end(JSON.stringify(out[1])); }); });
  return new Promise(r=>srv.listen(port,'127.0.0.1',()=>r({port:srv.address().port,close:()=>{clearInterval(timer);srv.closeAllConnections();return new Promise(x=>srv.close(x));}})));
}
