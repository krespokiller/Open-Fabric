// The service of bed.mjs again, for the second exam (hazards.mjs). Each name in `flags` puts in one fault that no brief talks
// about and that a tired developer or a coding agent leaves there. Each name in `sound` is another design that is just as right.
export { start } from './bed.mjs';

export const flags = [
  // calls at the same moment: what was read is old when it is written
  'child-key-race', 'trip-key-race', 'pay-key-race', 'seat-race', 'trip-race', 'driver-race', 'step-race', 'list-old', 'charge-race', 'pay-race', 'pay-old', 'late-race', 'late-old', 'receiver-race', 'receivers-old', 'absence-race',
  // the same call again
  'key-moves', 'key-last', 'key-keeps-refusal', 'deliver-again', 'return-again', 'absence-again',
  // what belongs to others
  'key-looks-like', 'keys-plain', 'key-shown', 'any-family', 'list-all', 'charges-all', 'old-driver-sees', 'family-checks', 'receiver-any-path', 'removed-takes', 'any-driver',
  // what comes in
  'fields-trusted', 'numbers-loose', 'money-loose', 'alone-loose', 'receiver-loose', 'text-any', 'day-rolls', 'id-500', 'json-500', 'quotes-lost', 'text-cut',
  // the books
  'report-forgets',
];
export const sound = ['ids-uuid', 'ids-prefix', 'ids-each', 'wrong-422', 'all-400', 'hide-404', 'extra-fields', 'again-200', 'again-first-answer', 'slow', 'one-at-a-time', 'busy-503', 'long-kept', 'strict-fields'];
