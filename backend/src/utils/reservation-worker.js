export function startReservationWorker(
  reservations,
  intervalMs = 30000,
) {
  let pending = null;
  let stopped = false;

  const run = () => {
    if (stopped || pending) return;

    pending = reservations
      .expireDue()
      .catch(() => {
        console.error("Reservation cleanup failed; it will retry.");
      })
      .finally(() => {
        pending = null;
      });
  };

  const timer = setInterval(run, intervalMs);

  timer.unref();
  run();

  return async () => {
    stopped = true;
    clearInterval(timer);
    await pending;
  };
}