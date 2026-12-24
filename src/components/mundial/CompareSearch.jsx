import { useState } from "react";
import { participantPredictions } from "@/data/extraData";

export default function CompareSearch({ exclude, selected, onSelect, onClear }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const names = Object.keys(participantPredictions).filter((n) => n !== exclude);
  const suggestions = q.trim() ? names.filter((n) => n.includes(q.trim())) : names;

  if (selected) {
    return (
      <div className="flex items-center gap-2 px-4 py-2.5 rounded-[12px] border text-sm"
           style={{ background: "rgba(92,200,255,.1)", borderColor: "rgba(92,200,255,.4)" }}>
        <span style={{ color: "var(--blue)" }}>🆚 משווה מול: <b>{selected}</b></span>
        <button onClick={onClear} className="mr-auto text-[12px] px-2 py-0.5 rounded-full"
                style={{ background: "rgba(255,107,94,.15)", color: "var(--red)" }}>
          ✕ בטל
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <input
        type="text"
        placeholder="🆚 בחר יריב..."
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        className="w-full px-4 py-2.5 rounded-[12px] border text-sm text-[var(--txt)] placeholder-[var(--muted-color)] focus:outline-none focus:border-[var(--blue)]"
        style={{ background: "var(--panel)", borderColor: "var(--border-color)" }}
        dir="rtl"
      />
      {open && suggestions.length > 0 && (
        <div className="absolute top-full right-0 left-0 mt-1 rounded-[12px] border overflow-hidden z-20 max-h-[240px] overflow-y-auto custom-scrollbar"
             style={{ background: "var(--panel-solid)", borderColor: "var(--border-color)", boxShadow: "0 4px 12px rgba(0,0,0,.3)" }}>
          {suggestions.slice(0, 12).map((s) => (
            <button
              key={s}
              type="button"
              onMouseDown={() => { onSelect(s); setQ(""); }}
              className="w-full px-4 py-2.5 text-right text-sm hover:bg-white/[.08] transition-colors border-t first:border-t-0"
              style={{ borderColor: "var(--border-color)", color: "var(--txt)" }}
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}