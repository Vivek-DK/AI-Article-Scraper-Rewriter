import { useDeferredValue, useState } from "react";
import { AnimatePresence } from "motion/react";
import { Plus, Search } from "lucide-react";
import ArticleCard from "../components/ArticleCard";
import ConnectionPanel from "../components/ConnectionPanel";
import Segmented from "../components/Segmented";
import { filterArticles } from "../lib/article";
import { useArticles } from "../state/useArticles";

export default function ArticleList() {
  const { articles, connection, ready, setDialog } = useArticles();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const visible = filterArticles(articles, useDeferredValue(query), filter);

  const rewritten = articles.filter((a) => a.rewrittenContent).length;
  const waiting = !articles.length && !ready && connection.status !== "error";

  return (
    <main className="page">
      <div className="list-head">
        <h1>Articles</h1>
        <button className="button primary" disabled={!ready} onClick={() => setDialog({ type: "create" })}>
          <Plus size={17} aria-hidden="true" /> Add article
        </button>
      </div>

      <ConnectionPanel />

      {articles.length > 0 && (
        <div className="toolbar">
          <label className="search">
            <Search size={17} aria-hidden="true" />
            <input type="search" placeholder="Search by title or author" aria-label="Search articles" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <Segmented
            label="Show"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: `All ${articles.length}` },
              { value: "original", label: `Original only ${articles.length - rewritten}` },
              { value: "rewritten", label: `Rewritten ${rewritten}` },
            ]}
          />
        </div>
      )}

      {waiting && (
        <ul className="cards" aria-label="Loading articles">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="card card-loading">
              <i /><i /><i /><i />
            </li>
          ))}
        </ul>
      )}

      <ul className="cards">
        <AnimatePresence initial={false} mode="popLayout">
          {visible.map((a) => <ArticleCard key={a._id} article={a} />)}
        </AnimatePresence>
      </ul>

      {ready && !articles.length && (
        <div className="empty">
          <h2>No articles yet</h2>
          <p>Add one with its text and source address, then rewrite it.</p>
          <button className="button primary" onClick={() => setDialog({ type: "create" })}>Add article</button>
        </div>
      )}
      {articles.length > 0 && !visible.length && (
        <div className="empty">
          <h2>No matching articles</h2>
          <p>Try another word, or show all articles.</p>
          <button className="button" onClick={() => { setQuery(""); setFilter("all"); }}>Show all</button>
        </div>
      )}
    </main>
  );
}
