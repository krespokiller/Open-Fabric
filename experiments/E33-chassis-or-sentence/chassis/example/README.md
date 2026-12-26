# La Colmena

The server of an invented cooperative of beekeepers. Members bring honey, which goes into shared tanks that
must not overflow. Each delivery is worth its weight at the price of that day for its grade. Once in a while the
manager pays a member everything that is owed, less the 3.5% of the cooperative. A member may take back a
delivery on the day it was made (the day in Madrid), if it is not paid.

`lib/chassis/` is a copy of `../lib`, made by `../test/run.sh`. The rest is what an agent would write.
Needs `DATABASE_URL` and `MANAGER_PASSWORD`.
