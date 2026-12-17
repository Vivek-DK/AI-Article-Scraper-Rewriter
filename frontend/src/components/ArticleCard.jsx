import { motion } from "motion/react";
import { PenLine, Pencil, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { canRewrite, formatDate, headline, MIN_REWRITE_LENGTH, wordCount, withoutReferences } from "../lib/article";
import { useArticles } from "../state/useArticles";
import RewriteProgress from "./RewriteProgress";

const SHEET = { type: "spring", stiffness: 260, damping: 32 };

export default function ArticleCard({ article }) {
  const { ready, rewrites, requestRewrite, startRewrite, dismissRewrite, setDialog } = useArticles();
  const { _id: id, title, author, content, rewrittenContent, rewrittenAt } = article;
  const progress = rewrites[id];
  const busy = progress && progress.status !== "error";
  const longEnough = canRewrite(article);

  return (
    <motion.li
      layout="position"
      className={`card ${rewrittenContent ? "card-rewritten" : ""}`}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={SHEET}
    >
      {/* The rewrite is the blue page behind. Both pages spread out when opened. */}
      {rewrittenContent && (
        <div className="card-back">
          <motion.div className="sheet sheet-blue" layoutId={`rewrite-${id}`} transition={SHEET} />
        </div>
      )}
      <motion.div className="sheet" layoutId={`original-${id}`} transition={SHEET} />

      <div className="card-content">
        <h2>
          <Link to={`/article/${id}`} className="card-link">{headline(title)}</Link>
        </h2>
        <p className="card-author">{author || "Unknown author"}</p>
        <p className="card-excerpt">{content}</p>

        {progress ? (
          <RewriteProgress
            progress={progress}
            onRetry={() => startRewrite(article)}
            onDismiss={() => dismissRewrite(id)}
          />
        ) : (
          <p className="card-state">
            {rewrittenContent ? (
              <>
                <strong>Rewritten{rewrittenAt && ` ${formatDate(rewrittenAt)}`}</strong>
                <span>{wordCount(content)} words, now {wordCount(withoutReferences(rewrittenContent))}</span>
              </>
            ) : (
              <>
                <span>Original only</span>
                <span>{longEnough ? `${wordCount(content)} words` : `Too short to rewrite, needs ${MIN_REWRITE_LENGTH} characters`}</span>
              </>
            )}
          </p>
        )}

        <div className="card-actions">
          <button
            className={`button ${rewrittenContent ? "" : "primary"}`}
            onClick={() => requestRewrite(article)}
            disabled={!ready || busy || !longEnough}
          >
            <PenLine size={16} aria-hidden="true" />
            {busy ? "Rewriting…" : rewrittenContent ? "Rewrite again" : "Rewrite"}
          </button>
          <button className="icon-button" aria-label={`Edit ${title}`} title="Edit" disabled={!ready || busy} onClick={() => setDialog({ type: "edit", article })}>
            <Pencil size={17} />
          </button>
          <button className="icon-button icon-danger" aria-label={`Delete ${title}`} title="Delete" disabled={!ready || busy} onClick={() => setDialog({ type: "delete", article })}>
            <Trash2 size={17} />
          </button>
        </div>
      </div>
    </motion.li>
  );
}
