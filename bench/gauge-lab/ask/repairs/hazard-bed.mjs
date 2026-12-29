// The repair workshop of bed.mjs again, for the second exam (hazards.mjs). Each name in `flags` puts in one fault that no brief
// talks about. Each name in `sound` is another design that is just as right.
export { start } from './bed.mjs';

export const flags = [
  // calls at the same moment
  'bench-race', 'assign-race', 'quote-race', 'answer-race', 'start-race', 'stock-race', 'stock-old', 'finish-race', 'end-race', 'pay-race', 'paid-old', 'claim-race',
  // the same call again
  'key-race', 'key-500', 'key-keeps-refusal', 'key-anywhere', 'start-again', 'give-up-again', 'deliver-again', 'arrival-key', 'claim-key',
  // what belongs to others
  'key-looks-like', 'keys-plain', 'key-shown', 'list-all', 'bill-any', 'answer-any', 'old-one-sees', 'code-in-list', 'code-in-step',
  // what comes in
  'fields-trusted', 'money-loose', 'refund-any', 'any-field', 'any-word', 'type-500', 'day-rolls', 'month-any', 'id-500', 'json-500', 'quotes-lost', 'text-cut', 'part-unknown', 'parts-by-line', 'half-stock', 'int32',
  // the books
  'report-quoted',
];
export const sound = ['ids-uuid', 'ids-prefix', 'wrong-422', 'all-400', 'hide-404', 'extra-fields', 'again-200', 'again-first-answer', 'slow', 'busy-503', 'long-kept', 'strict-fields', 'claim-stays-quoted'];
