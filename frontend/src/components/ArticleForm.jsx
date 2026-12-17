import { useState } from "react";
import { X } from "lucide-react";
import { errorMessage } from "../api/articles";
import { MIN_REWRITE_LENGTH, validateArticle } from "../lib/article";
import { useArticles } from "../state/useArticles";
import Overlay from "./Overlay";

const BLANK = { title: "", author: "", sourceUrl: "", content: "" };

export default function ArticleForm({ article, onClose }) {
  const { createArticle, updateArticle, notify } = useArticles();
  const isNew = !article;
  const [initial] = useState(() =>
    isNew
      ? BLANK
      : {
          title: article.title,
          author: article.author || "Unknown",
          sourceUrl: article.sourceUrl ?? "",
          content: article.content,
        }
  );
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const dirty = Object.keys(values).some((k) => values[k] !== initial[k]);
  const close = () => {
    if (saving) return;
    if (dirty) setConfirmDiscard(true);
    else onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = validateArticle(values, isNew);
    setErrors(found);
    const first = ["title", "author", "sourceUrl", "content"].find((k) => found[k]);
    if (first) {
      e.currentTarget.elements[first].focus();
      return;
    }

    const data = {};
    for (const key of isNew ? Object.keys(values) : ["title", "content"]) {
      data[key] = values[key].trim();
    }

    setSaving(true);
    setFailure("");
    try {
      if (isNew) await createArticle(data);
      else await updateArticle(article._id, data);
      notify(isNew ? "Article added" : "Changes saved");
      onClose();
    } catch (err) {
      setFailure(errorMessage(err, isNew ? "The article was not added." : "Your changes were not saved."));
      setSaving(false);
    }
  };

  const field = (name) => ({
    id: `field-${name}`,
    name,
    value: values[name],
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `error-${name}` : undefined,
    onChange: (e) => {
      setValues((v) => ({ ...v, [name]: e.target.value }));
      setErrors((all) => ({ ...all, [name]: undefined }));
    },
  });
  const error = (name) =>
    errors[name] && (
      <p className="field-error" id={`error-${name}`}>
        {errors[name]}
      </p>
    );

  const length = values.content.trim().length;

  return (
    <Overlay variant="side" labelledBy="form-title" onClose={close}>
      <form className="panel" onSubmit={submit} noValidate>
        <header className="panel-head">
          <h2 id="form-title">{isNew ? "Add an article" : "Edit article"}</h2>
          <button type="button" className="icon-button" aria-label="Close" onClick={close}>
            <X size={20} />
          </button>
        </header>

        <div className="panel-body">
          <div className="field">
            <label htmlFor="field-title">Title</label>
            <input {...field("title")} autoFocus />
            {error("title")}
          </div>
          <div className="field">
            <label htmlFor="field-author">Author</label>
            <input {...field("author")} readOnly={!isNew} />
            {error("author")}
          </div>
          <div className="field">
            <label htmlFor="field-sourceUrl">Source URL</label>
            <input {...field("sourceUrl")} type="url" placeholder="https://" readOnly={!isNew} />
            {error("sourceUrl")}
          </div>
          <div className="field field-grow">
            <label htmlFor="field-content">Article text</label>
            <textarea {...field("content")} />
            {error("content")}
            <p className="field-hint">
              {length.toLocaleString()} characters.
              {length < MIN_REWRITE_LENGTH && ` Rewriting needs at least ${MIN_REWRITE_LENGTH}.`}
            </p>
          </div>
        </div>

        <footer className="panel-foot">
          {failure && <p className="form-failure" role="alert">{failure}</p>}
          {confirmDiscard ? (
            <div className="button-row" role="alert">
              <span>Discard your changes?</span>
              <button type="button" className="button danger" onClick={onClose}>Discard</button>
              <button type="button" className="button" onClick={() => setConfirmDiscard(false)}>Keep editing</button>
            </div>
          ) : (
            <div className="button-row">
              <button type="submit" className="button primary" disabled={saving}>
                {saving ? "Saving…" : isNew ? "Add article" : "Save changes"}
              </button>
              <button type="button" className="button" onClick={close} disabled={saving}>Cancel</button>
            </div>
          )}
        </footer>
      </form>
    </Overlay>
  );
}
