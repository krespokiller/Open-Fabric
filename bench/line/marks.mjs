// What a client who marks lines has answered. A mark is a number of the list, or a +, a colon and a few words. Everything else in the answer is chatter.
const MARK = /^\W{0,3}(\d+|\+)\W{0,3} *:/;
export const LONGEST = 17; // the number, the colon and 15 words, more or less

/** `kept`: the marks that can be read. `long`: the ones that have to be said again shorter. `ok`: nothing is wrong. None of the three: it did not answer what it was asked. */
export function readMarks(text) {
  const lines = String(text ?? '').split('\n').map((l) => l.trim()).filter(Boolean), marks = lines.filter((l) => MARK.test(l)), short = (l) => l.split(/\s+/).length <= LONGEST;
  return { kept: marks.filter(short), long: marks.filter((l) => !short(l)), ok: !marks.length && lines.some((l) => /^\W*(ok|okay)\W*$/i.test(l)) };
}
