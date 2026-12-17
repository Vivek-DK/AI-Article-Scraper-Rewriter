import { useId } from "react";
import { motion } from "motion/react";

export default function Segmented({ label, options, value, onChange }) {
  const id = useId();
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {value === o.value && (
            <motion.span className="segmented-pill" layoutId={id} transition={{ type: "spring", stiffness: 500, damping: 38 }} />
          )}
          <span className="segmented-text">{o.label}</span>
        </button>
      ))}
    </div>
  );
}
