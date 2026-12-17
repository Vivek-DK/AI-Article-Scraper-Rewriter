import { motion } from "motion/react";
import { IS_LOCAL } from "../api/articles";
import { useArticles } from "../state/useArticles";
import Elapsed from "./Elapsed";
import Scribble from "./Scribble";

// Shown while the server wakes up, or when it can't be reached.
export default function ConnectionPanel() {
  const { connection, articles, retry } = useArticles();
  const { status, since } = connection;
  if (status !== "waking" && status !== "error") return null;

  const failed = status === "error";
  const saved = articles.length > 0;

  return (
    <motion.section
      className={`connection ${failed ? "connection-error" : ""}`}
      role="status"
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
    >
      {!failed && <Scribble />}
      <div>
        <h2>
          {failed ? "Can’t reach the server" : "Waking up the server"}
          {!failed && <span aria-hidden="true"><Elapsed since={since} /></span>}
        </h2>
        <p>
          {failed
            ? IS_LOCAL
              ? "Start the backend on your computer, then try again."
              : "It didn’t answer. Check your internet connection, then try again."
            : "It sleeps after a quiet spell, so the first visit can take up to about 80 seconds. Everything after that is quick."}
        </p>
        {saved && <p>You can read the articles saved from your last visit. Changes are off until the server answers.</p>}
        {failed && <button className="button primary" onClick={retry}>Try again</button>}
      </div>
    </motion.section>
  );
}
