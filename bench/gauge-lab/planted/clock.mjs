// Moves the clock of this process to a time of today (UTC), and it runs on from there. One defect of set A can only be seen
// after 09:00 UTC, so a score must not depend on the hour at which it is taken. It only works for a checker that runs in
// this same process.
export function setClock(time) {
  const Real = Date;
  const [h, m] = time.split(':').map(Number);
  const today = new Real();
  const shift = Real.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), h, m) - today.getTime();
  globalThis.Date = class extends Real {
    constructor(...args) { if (args.length) super(...args); else super(Real.now() + shift); }
    static now() { return Real.now() + shift; }
  };
}
