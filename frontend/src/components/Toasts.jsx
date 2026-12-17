import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useArticles } from "../state/useArticles";

export default function Toasts() {
  const { toasts, dismissToast } = useArticles();
  return (
    <div className="toasts" role="status">
      <AnimatePresence>
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} onDismiss={dismissToast} />
        ))}
      </AnimatePresence>
    </div>
  );
}

function Toast({ toast, onDismiss }) {
  const { id, message, tone, to } = toast;
  const { pathname } = useLocation();

  useEffect(() => {
    const timer = setTimeout(() => onDismiss(id), tone === "error" ? 10000 : 5000);
    return () => clearTimeout(timer);
  }, [id, tone, onDismiss]);

  return (
    <motion.div
      layout
      className={`toast ${tone === "error" ? "toast-error" : ""}`}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 40 }}
      transition={{ type: "spring", stiffness: 420, damping: 34 }}
    >
      <span>{message}</span>
      {to && to !== pathname && <Link to={to} onClick={() => onDismiss(id)}>Open</Link>}
      <button className="icon-button" aria-label="Dismiss" onClick={() => onDismiss(id)}>
        <X size={16} />
      </button>
    </motion.div>
  );
}
