import { app } from '@/lib/app';
import { fail } from '@/lib/chassis';

const nothingHere = app.route({ public: true, handler: () => fail(404, 'not_found', 'There is nothing at this address.') });

export { nothingHere as GET, nothingHere as POST, nothingHere as PUT, nothingHere as PATCH, nothingHere as DELETE };
