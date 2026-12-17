import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as api from "../api/articles";
import { headline } from "../lib/article";
import { loadWithWake } from "../lib/loadWithWake";
import { applyEvent, startProgress } from "../lib/rewriteProgress";
import { ArticlesContext } from "./useArticles";

const CACHE_KEY = "articles-cache-v1";
const WAKE_NOTICE_MS = 3000;

function readCache() {
  try {
    const saved = JSON.parse(localStorage.getItem(CACHE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function writeCache(articles) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(articles));
  } catch {
    // Storage is full or blocked. The app works without the saved copy.
  }
}

export default function ArticlesProvider({ children }) {
  const [articles, setArticles] = useState(readCache);
  // loading | waking | ready | error
  const [connection, setConnection] = useState(() => ({ status: "loading", since: Date.now() }));
  const [rewrites, setRewrites] = useState({});
  const [freshId, setFreshId] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [toasts, setToasts] = useState([]);
  const run = useRef(0);
  const toastId = useRef(0);

  const ready = connection.status === "ready";

  const accept = useCallback((list) => {
    setArticles(list);
    setConnection((c) => ({ ...c, status: "ready" }));
  }, []);

  const connect = useCallback(() => {
    const id = ++run.current;
    const current = () => id === run.current;
    const notice = setTimeout(() => {
      if (current()) setConnection((c) => ({ ...c, status: "waking" }));
    }, WAKE_NOTICE_MS);

    loadWithWake(api.getArticles, { canWake: !api.IS_LOCAL })
      .then((list) => current() && accept(list))
      .catch(() => current() && setConnection((c) => ({ ...c, status: "error" })))
      .finally(() => clearTimeout(notice));
  }, [accept]);

  useEffect(() => {
    connect();
  }, [connect]);

  useEffect(() => {
    if (ready) writeCache(articles);
  }, [ready, articles]);

  const retry = useCallback(() => {
    setConnection({ status: "loading", since: Date.now() });
    connect();
  }, [connect]);

  const dismissToast = useCallback(
    (id) => setToasts((list) => list.filter((t) => t.id !== id)),
    []
  );

  const notify = useCallback((message, options = {}) => {
    const id = ++toastId.current;
    setToasts((list) => [...list.slice(-2), { id, message, ...options }]);
  }, []);

  const replace = useCallback(
    (article) => setArticles((list) => list.map((a) => (a._id === article._id ? article : a))),
    []
  );

  const createArticle = useCallback(async (data) => {
    const article = await api.createArticle(data);
    setArticles((list) => [article, ...list]);
  }, []);

  const updateArticle = useCallback(
    async (id, data) => replace(await api.updateArticle(id, data)),
    [replace]
  );

  const deleteArticle = useCallback(async (id) => {
    await api.deleteArticle(id);
    setArticles((list) => list.filter((a) => a._id !== id));
  }, []);

  const dismissRewrite = useCallback(
    (id) =>
      setRewrites((all) => {
        const rest = { ...all };
        delete rest[id];
        return rest;
      }),
    []
  );

  const startRewrite = useCallback(
    async (article) => {
      const id = article._id;
      const update = (event) =>
        setRewrites((all) => (all[id] ? { ...all, [id]: applyEvent(all[id], event) } : all));

      setFreshId(null);
      setRewrites((all) => ({ ...all, [id]: startProgress() }));

      let last = null;
      try {
        await api.rewriteArticle(id, (event) => {
          last = event;
          update(event);
        });
      } catch {
        last = {
          type: "error",
          message: "The connection dropped. The rewrite may still finish, so reload in a minute before trying again.",
        };
        update(last);
      }

      if (last?.type !== "done") {
        notify(`Rewrite failed: ${headline(article.title)}`, { tone: "error", to: `/article/${id}` });
        return;
      }

      const saved = last.article ?? (await api.getArticles().catch(() => [])).find((a) => a._id === id);
      // Leave the finished steps visible for a moment before showing the text.
      setTimeout(() => {
        if (saved) replace(saved);
        setFreshId(id);
        dismissRewrite(id);
        notify(`Rewrite saved: ${headline(article.title)}`, { to: `/article/${id}` });
      }, 1200);
    },
    [notify, replace, dismissRewrite]
  );

  // Replacing an existing rewrite asks first.
  const requestRewrite = useCallback(
    (article) =>
      article.rewrittenContent ? setDialog({ type: "rewrite", article }) : startRewrite(article),
    [startRewrite]
  );

  const value = useMemo(
    () => ({
      articles, connection, ready, retry,
      rewrites, freshId, requestRewrite, startRewrite, dismissRewrite,
      createArticle, updateArticle, deleteArticle,
      dialog, setDialog, toasts, notify, dismissToast,
    }),
    [
      articles, connection, ready, retry,
      rewrites, freshId, requestRewrite, startRewrite, dismissRewrite,
      createArticle, updateArticle, deleteArticle,
      dialog, toasts, notify, dismissToast,
    ]
  );

  return <ArticlesContext.Provider value={value}>{children}</ArticlesContext.Provider>;
}
