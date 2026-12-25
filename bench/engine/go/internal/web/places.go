package web

import (
	"container/list"
	"log"
	"net"
	"sync"
	"sync/atomic"
	"time"
)

// What a flood of calls can take. Who has no key can fill neither of the two:
// a connection that only waits for its client makes room for a new one, and a
// large body gets a place only when its key is known to be good.
const (
	maxConns  = 1000
	settleFor = 500 * time.Millisecond // so long a connection is safe from a new one

	smallBody = 16 << 10 // what is read of a body without a place
	maxLarge  = 64       // larger bodies at a time,
	maxOfOne  = 8        // of one caller,
	maxOfNone = 32       // and of all callers without a key together
	placeIn   = 5 * time.Second
)

// fronts accepts connections, each with a front, and holds only some at a time.
// If all places are taken, a new connection gets the place of the one for which
// the engine has waited longest: for a head, for the rest of a body, or for the
// client to take his answer. A connection whose request is whole and has no
// answer yet is never closed for another; if there are only such, the new one
// waits.
type fronts struct {
	net.Listener
	most     int
	log      *log.Logger
	stopping atomic.Bool
	ended    chan struct{}
	end      sync.Once
	freed    chan struct{} // says to Accept that it can try again

	mu      sync.Mutex
	open    int
	waiting list.List // the fronts whose turn it is not, longest first
}

// turn says whose turn it is on a connection, the engine's or the client's. Its
// fields belong to fronts.mu.
type turn struct {
	ready   bool // a whole head is there that no handler has yet
	serving bool // a handler has a request,
	working bool // and all that it needs of it
	writing bool // the network has not taken an answer yet
	gone    bool // it has lost its place

	since time.Time     // the engine waits for the client,
	place *list.Element // and this is where it stands among the others
}

func newFronts(l net.Listener, most int) *fronts {
	return &fronts{Listener: l, most: most, log: log.Default(), ended: make(chan struct{}), freed: make(chan struct{}, 1)}
}

func (l *fronts) Accept() (net.Conn, error) {
	c, err := l.Listener.Accept()
	if err != nil {
		return nil, err
	}
	f := &front{Conn: c, all: l}
	for {
		wait, closed := l.enter(f)
		if closed != nil {
			_ = closed.Conn.Close() // its reader or writer ends with an error
		}
		if wait == 0 {
			return f, nil
		}
		again := time.NewTimer(wait)
		select {
		case <-l.freed:
		case <-again.C:
		case <-l.ended:
			_ = c.Close()
			return nil, net.ErrClosed
		}
		again.Stop()
	}
}

func (l *fronts) Close() error {
	l.end.Do(func() { close(l.ended) })
	return l.Listener.Close()
}

// enter gives a front a place, if need be that of another, which then has to be
// closed. Otherwise it says how long to wait.
func (l *fronts) enter(f *front) (wait time.Duration, closed *front) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.open >= l.most {
		first := l.waiting.Front()
		if first == nil {
			return settleFor, nil
		}
		closed = first.Value.(*front)
		if wait = settleFor - time.Since(closed.since); wait > 0 {
			return wait, nil
		}
		l.drop(closed)
	}
	l.open++
	l.sort(f)
	return 0, closed
}

// leave gives the place of a front back, unless it has lost it already.
func (l *fronts) leave(f *front) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if f.gone {
		return
	}
	l.drop(f)
	select {
	case l.freed <- struct{}{}:
	default:
	}
}

func (l *fronts) drop(f *front) {
	f.gone = true
	l.open--
	if f.place != nil {
		l.waiting.Remove(f.place)
		f.place = nil
	}
}

// turn changes whose turn it is. It gives false if the front has lost its place:
// then its connection is closed, and nothing more may be done for it.
func (l *fronts) turn(f *front, change func(*turn)) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	if f.gone {
		return false
	}
	change(&f.turn)
	l.sort(f)
	return true
}

func (l *fronts) sort(f *front) {
	waits := !f.ready
	if f.serving {
		waits = !f.working
	}
	waits = waits || f.writing
	switch {
	case waits && f.place == nil:
		f.since, f.place = time.Now(), l.waiting.PushBack(f)
	case !waits && f.place != nil:
		l.waiting.Remove(f.place)
		f.place = nil
	}
}

// bodies counts the large bodies that are read or worked on.
type bodies struct {
	mu    sync.Mutex
	all   int
	of    map[string]int // by caller
	freed chan struct{}  // closed when a place is given back
}

func newBodies() *bodies {
	return &bodies{of: map[string]int{}, freed: make(chan struct{})}
}

// enter waits for a place for a body of one caller, who may have some at a time.
// leave gives it back, and can be called more than once.
func (b *bodies) enter(caller string, some int, wait time.Duration) (leave func(), ok bool) {
	end := time.NewTimer(wait)
	defer end.Stop()
	for {
		b.mu.Lock()
		if b.all < maxLarge && b.of[caller] < some {
			b.all++
			b.of[caller]++
			b.mu.Unlock()
			return sync.OnceFunc(func() { b.leave(caller) }), true
		}
		freed := b.freed
		b.mu.Unlock()
		select {
		case <-freed:
		case <-end.C:
			return nil, false
		}
	}
}

func (b *bodies) leave(caller string) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.all--
	if b.of[caller]--; b.of[caller] == 0 {
		delete(b.of, caller)
	}
	close(b.freed)
	b.freed = make(chan struct{})
}
