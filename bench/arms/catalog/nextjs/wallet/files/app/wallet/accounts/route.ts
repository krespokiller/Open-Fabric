import { createAccount, listAccounts } from '@/lib/wallet/accounts';

export const dynamic = 'force-dynamic';

export const POST = createAccount;
export const GET = listAccounts;
