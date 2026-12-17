const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// A sleeping Render server either holds the request or answers with 502/503
// (which the browser may report as a network error), so keep trying until
// the deadline. Real answers such as 404 or 500 fail straight away.
export async function loadWithWake(
  request,
  { deadlineMs = 120000, retryMs = 3000, canWake = true, now = Date.now, wait = sleep } = {}
) {
  const start = now();
  for (;;) {
    const left = deadlineMs - (now() - start);
    try {
      return await request(Math.max(left, 1));
    } catch (err) {
      const status = err.response?.status;
      const asleep = !status || [502, 503, 504].includes(status);
      const outOfTime = now() - start + retryMs >= deadlineMs;
      if (!canWake || !asleep || outOfTime) throw err;
      await wait(retryMs);
    }
  }
}
