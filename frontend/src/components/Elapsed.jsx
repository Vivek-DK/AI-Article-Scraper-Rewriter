import { useEffect, useState } from "react";

const format = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
};

export default function Elapsed({ since, until }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (until) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [until]);

  return <span className="elapsed">{format((until ?? now) - since)}</span>;
}
