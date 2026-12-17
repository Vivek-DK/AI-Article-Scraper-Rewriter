import { AnimatePresence, motion } from "motion/react";
import { siteName } from "../lib/article";
import { STEPS } from "../lib/rewriteProgress";
import Elapsed from "./Elapsed";
import Scribble from "./Scribble";

const SOURCE_TEXT = { waiting: "Waiting", reading: "Reading", read: "Read", skipped: "Couldn’t be read, skipped" };
const STATE_TEXT = { active: "in progress", done: "done", failed: "failed" };

export default function RewriteProgress({ progress, onRetry, onDismiss }) {
  const { status, live, steps, sources, attempts, error, startedAt, endedAt } = progress;
  const current = STEPS.find((s) => steps[s.id] === "active");
  const heading = { running: "Rewriting", done: "Rewrite saved", error: "Rewrite failed" }[status];

  return (
    <motion.section
      className="progress"
      aria-label="Rewrite progress"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <header className="progress-head">
        <h3>{heading}</h3>
        <Elapsed since={startedAt} until={endedAt} />
      </header>
      <p className="sr-only" role="status">
        {status === "running" ? current?.label : heading}
      </p>

      {live ? (
        <ol className="steps">
          {STEPS.map(({ id, label }) => {
            const state = steps[id] ?? "waiting";
            return (
              <li key={id} className={`step step-${state}`}>
                <StepMark state={state} />
                <div className="step-body">
                  <span className="step-label">
                    {label}
                    {STATE_TEXT[state] && <span className="sr-only">, {STATE_TEXT[state]}</span>}
                  </span>

                  {id === "read" && sources.length > 0 && (
                    <ul className="sources">
                      {sources.map((s, i) => (
                        <motion.li
                          key={s.url}
                          className={`source source-${s.status}`}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.08 }}
                        >
                          <a href={s.url} target="_blank" rel="noreferrer">{siteName(s.url)}</a>
                          <span>{SOURCE_TEXT[s.status]}</span>
                        </motion.li>
                      ))}
                    </ul>
                  )}

                  <AnimatePresence>
                    {id === "write" && state === "active" && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        style={{ overflow: "hidden" }}
                      >
                        <Scribble />
                        {attempts > 1 && (
                          <p className="step-note">The last try didn’t work. Now on attempt {attempts}.</p>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        status === "running" && (
          <div className="progress-basic">
            <Scribble />
            <p>Searching, reading and writing. This server can’t report individual steps.</p>
          </div>
        )
      )}

      {status === "error" && (
        <div className="progress-error">
          <p>{error}</p>
          <div className="button-row">
            <button className="button primary" onClick={onRetry}>Try again</button>
            <button className="button" onClick={onDismiss}>Dismiss</button>
          </div>
        </div>
      )}
    </motion.section>
  );
}

function StepMark({ state }) {
  return (
    <span className="mark" aria-hidden="true">
      <svg viewBox="0 0 24 24">
        <circle className="mark-ring" cx="12" cy="12" r="10" />
        {state === "active" && <circle className="mark-spin" cx="12" cy="12" r="10" pathLength="100" />}
        {state === "done" && (
          <motion.path
            className="mark-tick"
            d="M7 12.500l3.500 3.500L17 8.500"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.3 }}
          />
        )}
        {state === "failed" && <path className="mark-tick" d="M8 8l8 8M16 8l-8 8" />}
      </svg>
    </span>
  );
}
