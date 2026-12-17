import { useEffect, useRef } from "react";
import { motion } from "motion/react";

const VARIANTS = {
  side: { hidden: { x: "100%" }, shown: { x: 0 } },
  center: { hidden: { opacity: 0, y: 16, scale: 0.97 }, shown: { opacity: 1, y: 0, scale: 1 } },
};

// A native modal dialog: the browser keeps focus inside and returns it after.
export default function Overlay({ variant = "center", labelledBy, onClose, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`overlay overlay-${variant}`}
      aria-labelledby={labelledBy}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <motion.div
        className="scrim"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      />
      <motion.div
        className="overlay-body"
        variants={VARIANTS[variant]}
        initial="hidden"
        animate="shown"
        exit="hidden"
        transition={{ type: "spring", stiffness: 380, damping: 38 }}
      >
        {children}
      </motion.div>
    </dialog>
  );
}
