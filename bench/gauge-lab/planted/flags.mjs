// Turns the flags of start() into a Set and refuses a name that the service does not know: a typo would start a sound service.
export function readFlags(flags, defects, sound, invisible) {
  const known = new Set([...defects, ...sound, ...invisible.map((x) => x.flags)].flat());
  const set = new Set(flags);
  for (const f of set) if (!known.has(f)) throw new Error(`unknown flag: ${f}`);
  return set;
}
