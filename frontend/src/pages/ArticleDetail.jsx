import { useState } from "react";
import { motion } from "motion/react";
import { ArrowLeft, PenLine, Pencil, Trash2 } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import ConnectionPanel from "../components/ConnectionPanel";
import RewriteProgress from "../components/RewriteProgress";
import Segmented from "../components/Segmented";
import { canRewrite, formatDate, headline, keepHeadingsTogether, MIN_REWRITE_LENGTH, siteName, splitHeadings, wordCount, withoutReferences } from "../lib/article";
import { useMediaQuery } from "../lib/useMediaQuery";
import { useArticles } from "../state/useArticles";

const SHEET = { type: "spring", stiffness: 260, damping: 32 };

// The page already has an h1, so headings inside the rewrite move down a level.
const MARKDOWN = {
  h1: "h3",
  h2: "h4",
  h3: "h5",
  h4: "h6",
  a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>,
  table: ({ children }) => <div className="table-scroll"><table>{children}</table></div>,
};

export default function ArticleDetail() {
  const { id } = useParams();
  const { articles, connection, ready, rewrites, requestRewrite, setDialog } = useArticles();
  const wide = useMediaQuery("(min-width: 900px)");
  const [choice, setChoice] = useState("both");
  const article = articles.find((a) => a._id === id);

  if (!article) {
    return (
      <main className="page">
        <BackLink />
        <ConnectionPanel />
        {ready ? (
          <div className="empty">
            <h1>Article not found</h1>
            <p>It may have been deleted, or the address may be wrong.</p>
          </div>
        ) : (
          connection.status !== "error" && (
            <div className="card card-loading" aria-label="Loading article"><i /><i /><i /><i /></div>
          )
        )}
      </main>
    );
  }

  const progress = rewrites[id];
  const busy = progress && progress.status !== "error";
  const longEnough = canRewrite(article);
  const view = choice === "both" && !wide ? "rewrite" : choice;
  const options = [
    { value: "original", label: "Original" },
    ...(wide ? [{ value: "both", label: "Side by side" }] : []),
    { value: "rewrite", label: "Rewrite" },
  ];

  return (
    <main className="page page-article">
      <BackLink />
      <ConnectionPanel />

      <header className="article-head">
        <motion.h1 initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
          {headline(article.title)}
        </motion.h1>
        <p className="article-meta">
          By {article.author || "an unknown author"}
          {article.sourceUrl && (
            <>, from <a href={article.sourceUrl} target="_blank" rel="noreferrer">{siteName(article.sourceUrl)}</a></>
          )}
        </p>
        <div className="article-bar">
          <Segmented label="View" options={options} value={view} onChange={setChoice} />
          <div className="button-row">
            <button className="button primary" onClick={() => requestRewrite(article)} disabled={!ready || busy || !longEnough}>
              <PenLine size={16} aria-hidden="true" />
              {busy ? "Rewriting…" : article.rewrittenContent ? "Rewrite again" : "Rewrite"}
            </button>
            <button className="button" disabled={!ready || busy} onClick={() => setDialog({ type: "edit", article })}>
              <Pencil size={16} aria-hidden="true" /> Edit
            </button>
            <button className="button quiet-danger" disabled={!ready || busy} onClick={() => setDialog({ type: "delete", article })}>
              <Trash2 size={16} aria-hidden="true" /> Delete
            </button>
          </div>
        </div>
      </header>

      <div className={`sheets sheets-${view}`}>
        {view !== "rewrite" && (
          <Sheet layoutId={`original-${id}`} title="Original" note={`${wordCount(article.content)} words`}>
            <div className="prose">
              {article.content.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}
            </div>
          </Sheet>
        )}
        {view !== "original" && <RewriteSheet article={article} longEnough={longEnough} />}
      </div>
    </main>
  );
}

function BackLink() {
  return (
    <Link to="/" className="back-link">
      <ArrowLeft size={17} aria-hidden="true" /> All articles
    </Link>
  );
}

function Sheet({ layoutId, title, note, blue, children }) {
  return (
    <motion.section layout="position" className={`page-sheet ${blue ? "page-sheet-blue" : ""}`} aria-label={title} transition={SHEET}>
      <motion.div className="sheet" layoutId={layoutId} transition={SHEET} />
      <motion.div className="page-sheet-content" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15, duration: 0.3 }}>
        <header className="sheet-head">
          <h2>{title}</h2>
          {note && <span>{note}</span>}
        </header>
        {children}
      </motion.div>
    </motion.section>
  );
}

function RewriteSheet({ article, longEnough }) {
  const { rewrites, freshId, startRewrite, dismissRewrite } = useArticles();
  const { _id: id, rewrittenContent, rewrittenAt, competitorLinks = [] } = article;
  const progress = rewrites[id];
  const body = keepHeadingsTogether(splitHeadings(withoutReferences(rewrittenContent)));
  const note = rewrittenContent && !progress
    ? `${wordCount(body)} words${rewrittenAt ? `, ${formatDate(rewrittenAt)}` : ""}`
    : null;

  return (
    <Sheet layoutId={`rewrite-${id}`} title="Rewrite" note={note} blue>
      {progress && (
        <RewriteProgress
          progress={progress}
          onRetry={() => startRewrite(article)}
          onDismiss={() => dismissRewrite(id)}
        />
      )}

      {!progress && !rewrittenContent && (
        <div className="sheet-empty">
          <h3>No rewrite yet</h3>
          <p>
            {longEnough
              ? "Rewriting finds competing articles on Google, reads them, and writes an improved version here."
              : `This article is too short to rewrite. Edit it so the text has at least ${MIN_REWRITE_LENGTH} characters.`}
          </p>
        </div>
      )}

      {rewrittenContent && progress?.status !== "running" && progress?.status !== "done" && (
        <motion.div
          key={rewrittenAt}
          initial={freshId === id ? { clipPath: "inset(0 0 100% 0)" } : false}
          animate={{ clipPath: "inset(0 0 0% 0)" }}
          transition={{ duration: 1.4, ease: [0.3, 0, 0.2, 1] }}
        >
          <div className="prose">
            <Markdown remarkPlugins={[remarkGfm]} components={MARKDOWN}>{body}</Markdown>
          </div>
          {competitorLinks.length > 0 && (
            <footer className="references">
              <h3>Articles used as references</h3>
              <ul>
                {competitorLinks.map((url) => (
                  <li key={url}><a href={url} target="_blank" rel="noreferrer" title={url}>{siteName(url)}</a></li>
                ))}
              </ul>
            </footer>
          )}
        </motion.div>
      )}
    </Sheet>
  );
}
