export const config = {
  port: process.env.PORT ?? 3000,
  iium: {
    scheduleUrl: "https://myapps.iium.edu.my/StudentOnline/schedule1.php",
    coursesPerPage: 50,
    timeoutMs: 15_000,
  },
  cache: {
    // The schedule has no seat counts, so it changes slowly.
    freshMs: 15 * 60_000,
    // How long an old copy can stand in while IIUM is down.
    staleMs: 24 * 60 * 60_000,
    // After a failed refresh, serve the old copy this long before trying IIUM again.
    retryMs: 60_000,
    // A full semester is about 150 pages. The limit stops arbitrary course/session values filling memory.
    maxEntries: 500,
    // How long browsers may reuse a response.
    browserMaxAgeSeconds: 300,
  },
  // Update each semester; the old IIUM form's own defaults are no longer maintained.
  defaults: {
    kuliyyah: "KICT",
    sem: "1",
    session: "2026/2027",
  },
};
