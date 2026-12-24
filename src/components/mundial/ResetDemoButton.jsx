import { resetDemoData } from "@/lib/dataStore";

// Drops every local edit (admin changes) and returns to the frozen tournament data.
export default function ResetDemoButton({ onDone, className = "", style }) {
  const reset = () => {
    if (!window.confirm("לאפס את נתוני הדמו? כל השינויים שביצעת בדפדפן הזה יימחקו והנתונים יחזרו למצב המקורי.")) return;
    resetDemoData();
    if (onDone) onDone();
  };
  return (
    <button type="button" onClick={reset} className={className} style={style}>
      ↺ איפוס נתוני הדמו
    </button>
  );
}
