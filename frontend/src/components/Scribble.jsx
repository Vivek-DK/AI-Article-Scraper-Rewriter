import { motion, useReducedMotion } from "motion/react";

// Pencil lines that keep being written while work is in progress.
const LINES = [
  "M4 10 q6 -9 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0",
  "M4 28 q5 -8 10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0",
  "M4 46 q7 -9 14 0 t14 0 t14 0 t14 0 t14 0 t14 0 t14 0",
];

export default function Scribble() {
  const still = useReducedMotion();
  return (
    <svg className="scribble" viewBox="0 0 170 56" aria-hidden="true">
      {LINES.map((d, i) => (
        <motion.path
          key={d}
          d={d}
          initial={{ pathLength: still ? 1 : 0, opacity: 1 }}
          animate={still ? undefined : { pathLength: [0, 1, 1, 1], opacity: [1, 1, 1, 0] }}
          transition={{
            duration: 4.8,
            times: [0, 0.3, 0.88, 1],
            delay: i * 0.9,
            repeat: Infinity,
            repeatDelay: 0.4,
            ease: "easeInOut",
          }}
        />
      ))}
    </svg>
  );
}
