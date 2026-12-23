// The testbed of planted defects. load('booking', 'a') gives { start, defects, sound, invisible } of one service.
export const briefs = ['booking', 'giftcards', 'dispatch'];
export const sets = ['a', 'b'];
export const all = briefs.flatMap((brief) => sets.map((set) => ({ brief, set })));

export function load(brief, set) {
  if (!briefs.includes(brief) || !sets.includes(set)) throw new Error(`no such testbed: ${brief} ${set}`);
  return import(`./${brief}-${set}.mjs`);
}
