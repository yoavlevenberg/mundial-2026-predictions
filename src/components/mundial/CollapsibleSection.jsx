import { useState } from "react";
import { ChevronDown } from "lucide-react";

export default function CollapsibleSection({ icon, title, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div>
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 rounded-[14px] px-4 py-3 transition-all hover:opacity-90 relative overflow-hidden"
        style={{
          background: open ? "rgba(57,255,20,.06)" : "rgba(255,255,255,.025)",
          border: open ? "1.5px solid rgba(57,255,20,.4)" : "1px solid rgba(255,255,255,.06)",
          boxShadow: open ? "0 0 20px rgba(57,255,20,.1)" : "none",
          backdropFilter: "blur(10px)",
        }}
      >
        {open && (
          <div className="absolute bottom-0 left-0 right-0 h-[1px]"
               style={{ background: "linear-gradient(90deg, transparent, rgba(57,255,20,.3), transparent)" }} />
        )}
        <span className="w-8 h-8 rounded-full flex items-center justify-center text-[15px] flex-none"
              style={{
                background: open ? "rgba(57,255,20,.15)" : "rgba(255,255,255,.04)",
                border: open ? "1px solid rgba(57,255,20,.4)" : "1px solid rgba(255,255,255,.08)",
                filter: open ? "drop-shadow(0 0 6px rgba(57,255,20,.4))" : "none",
              }}>
          {icon}
        </span>
        <span className="font-extrabold text-[14px] text-right flex-1"
              style={{ color: open ? "#39ff14" : "#e8ffe8" }}>
          {title}
        </span>
        <ChevronDown size={16} className={`flex-none transition-transform ${open ? "rotate-180" : ""}`}
                     style={{ color: open ? "#39ff14" : "rgba(255,255,255,.3)" }} />
      </button>
      {open && <div className="mt-3">{children}</div>}
    </div>
  );
}