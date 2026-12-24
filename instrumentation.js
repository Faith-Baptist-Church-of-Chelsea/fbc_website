// On your own computer with the local test database, run the scheduler every 20 seconds.
// Never with a real database: there the online cron job is the only scheduler.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.VERCEL || process.env.UPDATES_DATABASE_URL || globalThis.__timer) return;
  const { tick } = await import('./lib/updates/send.js');
  globalThis.__timer = setInterval(() => tick().catch((e) => console.error(e.message)), 20000);
}
