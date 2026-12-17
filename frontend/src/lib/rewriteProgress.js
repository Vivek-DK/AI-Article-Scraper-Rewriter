export const STEPS = [
  { id: "search", label: "Search Google" },
  { id: "read", label: "Read competitor articles" },
  { id: "write", label: "Write the new version" },
  { id: "save", label: "Save" },
];

export const startProgress = (now = Date.now()) => ({
  status: "running", // running | done | error
  live: true, // false when the server can't report steps
  startedAt: now,
  endedAt: null,
  steps: {},
  sources: [],
  attempts: 0,
  error: null,
});

export function applyEvent(progress, event, now = Date.now()) {
  switch (event.type) {
    case "step":
      return { ...progress, steps: { ...progress.steps, [event.step]: event.status } };
    case "sources":
      return { ...progress, sources: event.urls.map((url) => ({ url, status: "waiting" })) };
    case "source":
      return {
        ...progress,
        sources: progress.sources.map((s) =>
          s.url === event.url ? { ...s, status: event.status } : s
        ),
      };
    case "attempt":
      return { ...progress, attempts: progress.attempts + 1 };
    case "fallback":
      return { ...progress, live: false };
    case "done":
      return { ...progress, status: "done", endedAt: now };
    case "error": {
      // Without a named step, whichever one was running is the one that failed.
      const failed = event.step ?? STEPS.find((s) => progress.steps[s.id] === "active")?.id;
      return {
        ...progress,
        status: "error",
        endedAt: now,
        error: event.message,
        steps: failed ? { ...progress.steps, [failed]: "failed" } : progress.steps,
      };
    }
    default:
      return progress;
  }
}
