import { useLayoutEffect } from "react";
import { MotionConfig } from "motion/react";
import { BrowserRouter, Link, Route, Routes, useLocation } from "react-router-dom";
import Dialogs from "./components/Dialogs";
import Toasts from "./components/Toasts";
import ArticleDetail from "./pages/ArticleDetail";
import ArticleList from "./pages/ArticleList";
import ArticlesProvider from "./state/ArticlesProvider";
import "./App.css";

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <ArticlesProvider>
          <ScrollToTop />
          <header className="site-head">
            <Link to="/" className="brand">
              <img src="/favicon.svg" alt="" width="28" height="28" />
              Article Rewriter
            </Link>
          </header>
          <Routes>
            <Route path="/" element={<ArticleList />} />
            <Route path="/article/:id" element={<ArticleDetail />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          <Dialogs />
          <Toasts />
        </ArticlesProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}

function NotFound() {
  return (
    <main className="page">
      <div className="empty">
        <h1>Page not found</h1>
        <Link to="/" className="button primary">See all articles</Link>
      </div>
    </main>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
