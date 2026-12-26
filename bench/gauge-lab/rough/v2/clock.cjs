// Loaded into the service with NODE_OPTIONS in the check where time passes: the clock of the process is the real one plus the
// milliseconds written in the file ROUGH_CLOCK. Timers go on at their real pace.
const fs = require('node:fs');
const Real = Date, file = process.env.ROUGH_CLOCK;
let shift = 0, read = -1;
const offset = () => {
  const now = Math.floor(Number(process.hrtime.bigint() / 1000000n));
  if (read < 0 || now - read > 100) { read = now; try { shift = Number(fs.readFileSync(file, 'utf8')) || 0; } catch { /* the last one is good */ } }
  return shift;
};
function Shifted(...args) {
  if (!new.target) return new Real(Real.now() + offset()).toString();
  return Reflect.construct(Real, args.length ? args : [Real.now() + offset()], new.target);
}
Object.defineProperty(Shifted, 'name', { value: 'Date' });
Object.defineProperty(Shifted, 'length', { value: 7 });
Shifted.prototype = Real.prototype;
Shifted.prototype.constructor = Shifted;
Shifted.now = () => Real.now() + offset();
Shifted.parse = Real.parse;
Shifted.UTC = Real.UTC;
if (file) globalThis.Date = Shifted;
