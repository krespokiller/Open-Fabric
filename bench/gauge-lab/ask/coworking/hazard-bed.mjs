// The shared office of bed.mjs again, for the second exam (hazards.mjs). Each name in `flags` puts in one fault that no brief
// talks about. Each name in `sound` is another design that is just as right.
export { start } from './bed.mjs';

export const flags = [
  // calls at the same moment
  'desk-race', 'day-race', 'included-race', 'room-race', 'waiting-race', 'hours-race', 'visit-race', 'guest-race', 'pay-race', 'paid-old', 'give-race', 'arrive-race',
  // the same call again
  'key-race', 'key-500', 'key-keeps-refusal', 'key-anywhere', 'cancel-again', 'back-twice',
  // what belongs to others
  'key-looks-like', 'keys-plain', 'codes-plain', 'key-shown', 'list-all', 'booking-any', 'member-any', 'code-in-list', 'code-in-error',
  // what comes in
  'fields-trusted', 'money-loose', 'any-field', 'any-word', 'type-500', 'day-rolls', 'month-any', 'id-500', 'json-500', 'quotes-lost', 'text-cut', 'int32',
  // the books
  'bill-price',
];
export const sound = ['ids-uuid', 'ids-prefix', 'wrong-422', 'all-400', 'hide-404', 'extra-fields', 'again-200', 'again-first-answer', 'slow', 'busy-503', 'long-kept', 'strict-fields'];
