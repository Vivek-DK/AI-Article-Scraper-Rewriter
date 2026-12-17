import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { useLocation, useNavigate } from "react-router-dom";
import { errorMessage } from "../api/articles";
import { useArticles } from "../state/useArticles";
import ArticleForm from "./ArticleForm";
import Overlay from "./Overlay";

export default function Dialogs() {
  const { dialog, setDialog, startRewrite } = useArticles();
  const close = () => setDialog(null);

  return (
    <AnimatePresence>
      {dialog?.type === "create" && <ArticleForm key="create" onClose={close} />}
      {dialog?.type === "edit" && <ArticleForm key="edit" article={dialog.article} onClose={close} />}
      {dialog?.type === "delete" && <DeleteDialog key="delete" article={dialog.article} onClose={close} />}
      {dialog?.type === "rewrite" && (
        <Overlay key="rewrite" labelledBy="rewrite-title" onClose={close}>
          <h2 id="rewrite-title">Replace the current rewrite?</h2>
          <p>A new version of “{dialog.article.title}” will replace the one you have now. The original stays the same.</p>
          <div className="button-row">
            <button
              className="button primary"
              onClick={() => {
                close();
                startRewrite(dialog.article);
              }}
            >
              Rewrite again
            </button>
            <button className="button" onClick={close}>Keep current</button>
          </div>
        </Overlay>
      )}
    </AnimatePresence>
  );
}

function DeleteDialog({ article, onClose }) {
  const { deleteArticle, notify } = useArticles();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const remove = async () => {
    setBusy(true);
    setFailure("");
    try {
      await deleteArticle(article._id);
      onClose();
      notify("Article deleted");
      if (pathname !== "/") navigate("/");
    } catch (err) {
      setFailure(errorMessage(err, "The article was not deleted."));
      setBusy(false);
    }
  };

  return (
    <Overlay labelledBy="delete-title" onClose={() => !busy && onClose()}>
      <h2 id="delete-title">Delete this article?</h2>
      <p>“{article.title}” and its rewrite will be removed. This can’t be undone.</p>
      {failure && <p className="form-failure" role="alert">{failure}</p>}
      <div className="button-row">
        <button className="button danger" onClick={remove} disabled={busy}>
          {busy ? "Deleting…" : "Delete article"}
        </button>
        <button className="button" onClick={onClose} disabled={busy}>Cancel</button>
      </div>
    </Overlay>
  );
}
