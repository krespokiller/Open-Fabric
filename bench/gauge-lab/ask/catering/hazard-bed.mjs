// The service of bed.mjs again, for the second exam (hazards.mjs). Each name in `flags` puts in one fault that no brief talks
// about and that a tired developer or a coding agent leaves there. Each name in `sound` is another design that is just as right.
export { start } from './bed.mjs';

export const flags = [
  // calls at the same moment: what was read is old when it is written
  'event-key-race', 'money-key-race', 'quotes-race', 'pay-race', 'pay-old', 'deposit-old', 'pay-revives', 'refund-race', 'wage-race', 'worker-race', 'staff-old', 'serve-race', 'cancel-race', 'guests-split', 'guests-old',
  // the same call again
  'key-moves', 'key-last', 'key-of-all', 'key-keeps-refusal', 'cancel-again', 'serve-again', 'staff-twice',
  // what belongs to others
  'key-looks-like', 'keys-plain', 'key-shown', 'any-customer', 'list-all', 'old-worker-sees', 'shortcut-first', 'customer-pays', 'any-worker',
  // what comes in
  'fields-trusted', 'numbers-loose', 'money-loose', 'text-any', 'day-rolls', 'id-500', 'json-500', 'quotes-lost', 'text-cut', 'int32',
  // the books
  'report-forgets',
];
export const sound = ['ids-uuid', 'ids-prefix', 'ids-each', 'wrong-422', 'all-400', 'hide-404', 'extra-fields', 'again-200', 'again-first-answer', 'slow', 'one-at-a-time', 'busy-503', 'long-kept', 'strict-fields'];
