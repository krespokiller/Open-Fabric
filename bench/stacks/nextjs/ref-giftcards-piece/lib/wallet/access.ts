// Rule: who may do what. Pure functions.
export type Caller = { role: 'admin' } | { role: 'customer'; id: string };
type Owned = { customer_id: string };

const owns = (caller: Caller, thing: Owned) => caller.role === 'customer' && caller.id === thing.customer_id;

export const mayCreateCustomers = (caller: Caller) => caller.role === 'admin';
export const mayReadReport = (caller: Caller) => caller.role === 'admin';
export const mayMoveLastDay = (caller: Caller) => caller.role === 'admin';
export const mayGiveBack = (caller: Caller) => caller.role === 'admin';
// A card is read by who bought it and a spend by who made it. Anybody else is told that it does not exist.
export const mayRead = (caller: Caller, thing: Owned) => caller.role === 'admin' || owns(caller, thing);
