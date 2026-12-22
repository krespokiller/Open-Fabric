// Creates the tables when the server starts. If the database is not up yet, the first request does it.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { ready } = await import('./lib/db');
    await ready().catch((err) => console.error('The tables could not be created yet:', err));
  }
}
