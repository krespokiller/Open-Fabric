// Rule: who may do what. Pure functions.
export type Caller = { role: 'admin' } | { role: 'customer'; id: string };
type Owned = { customer_id: string };

const owns = (caller: Caller, account: Owned) => caller.role === 'customer' && caller.id === account.customer_id;

export const mayCreateCustomers = (caller: Caller) => caller.role === 'admin';
export const mayReadReport = (caller: Caller) => caller.role === 'admin';
// Someone who may not even read an account is told that it does not exist.
export const mayRead = (caller: Caller, account: Owned) => caller.role === 'admin' || owns(caller, account);
// Take money out of an account (spend, transfer) or top it up.
export const mayOperate = owns;
// The owner may not reverse: it would take back a purchase already delivered.
export const mayReverse = (caller: Caller) => caller.role === 'admin';
