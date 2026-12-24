import { useState } from "react";

// <img> that disappears (or shows a fallback) instead of a broken-image icon.
export function SafeImg({ fallback = null, ...props }) {
  const [failed, setFailed] = useState(false);
  if (failed) return fallback;
  return <img {...props} onError={() => setFailed(true)} />;
}

// Team-fan avatar; falls back to a coloured circle with the flag (or first letter).
export function AvatarImg({ flag, alt, className = "", ...props }) {
  const fallback = (
    <span className={`flex items-center justify-center ${className}`}
          style={{ background: "linear-gradient(135deg, #003DA5, #C8102E)", color: "#fff", fontSize: "0.9em", fontWeight: 800 }}>
      {flag || (alt ? alt.charAt(0) : "⚽")}
    </span>
  );
  return <SafeImg alt={alt} className={className} fallback={fallback} {...props} />;
}
