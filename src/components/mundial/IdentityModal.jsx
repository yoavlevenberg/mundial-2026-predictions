import { useState } from "react";
import { participantPredictions } from "@/data/extraData";

import { IMAGES } from "@/config/images";
import { SafeImg } from "@/components/mundial/SafeImg";
const STADIUM_BG = IMAGES.identityStadium;
const PATTERN_BG = IMAGES.identityPattern;

// WC2026 Official host-nation avatar backgrounds cycling through USA/Canada/Mexico themes
const AVATAR_THEMES = [
  { bg: "#8B0000", accent: "#C8102E", icon: "🦅" }, // USA
  { bg: "#003DA5", accent: "#00BFFF", icon: "🍁" }, // Canada
  { bg: "#006847", accent: "#CE1126", icon: "🦅" }, // Mexico
  { bg: "#8B0000", accent: "#FFD700", icon: "⭐" },
  { bg: "#003DA5", accent: "#FFD700", icon: "⚽" },
];

function HexCard({ name, index, isSelected, onClick }) {
  const theme = AVATAR_THEMES[index % AVATAR_THEMES.length];
  return (
    <button
      onClick={() => onClick(name)}
      className="flex flex-col items-center gap-2 transition-all duration-150 active:scale-90 select-none"
      style={{ minWidth: 88 }}
    >
      {/* Hexagon shape via clip-path */}
      <div className="relative flex items-center justify-center"
           style={{ width: 80, height: 92 }}>
        {/* Outer glow ring */}
        <div className="absolute inset-0 transition-all duration-200"
             style={{
               clipPath: "polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)",
               background: isSelected
                 ? `linear-gradient(135deg, ${theme.accent}, ${theme.bg})`
                 : "rgba(0,100,220,.4)",
               boxShadow: isSelected ? `0 0 20px ${theme.accent}80` : "none",
               transform: isSelected ? "scale(1.08)" : "scale(1)",
             }} />
        {/* Inner hex */}
        <div className="absolute flex items-center justify-center"
             style={{
               inset: 3,
               clipPath: "polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)",
               background: `linear-gradient(135deg, ${theme.bg}dd, #020D1A)`,
               border: "none",
             }}>
          <span style={{ fontSize: 22 }}>{theme.icon}</span>
        </div>
        {/* Border hex overlay */}
        <svg width="80" height="92" viewBox="0 0 80 92" className="absolute top-0 left-0" style={{ pointerEvents: "none" }}>
          <polygon
            points="40,2 78,23 78,69 40,90 2,69 2,23"
            fill="none"
            stroke={isSelected ? theme.accent : "rgba(0,120,220,.6)"}
            strokeWidth={isSelected ? 2 : 1.5}
            style={{ filter: isSelected ? `drop-shadow(0 0 6px ${theme.accent})` : "none" }}
          />
        </svg>
      </div>
      <span className="font-bold text-[10px] text-center leading-tight px-1"
            style={{ color: isSelected ? "#fff" : "rgba(200,230,255,.75)", maxWidth: 88,
                     textShadow: isSelected ? "0 0 8px rgba(0,180,255,.8)" : "none" }}>
        {name}
      </span>
    </button>
  );
}

export default function IdentityModal({ onSelect, onClose, canClose }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const names = Object.keys(participantPredictions).sort((a, b) => a.localeCompare(b, "he"));
  const filtered = query.trim() ? names.filter((n) => n.includes(query.trim())) : names;

  const handleConfirm = () => {
    if (selected) onSelect(selected);
  };

  return (
    <div dir="rtl" className="fixed inset-0 z-[100] flex items-center justify-center"
         style={{ background: "rgba(1,4,16,.95)" }}>

      {/* Stadium background */}
      <div className="absolute inset-0 overflow-hidden">
        <SafeImg src={STADIUM_BG} alt="" className="w-full h-full object-cover object-top"
             style={{ opacity: 0.55, filter: "saturate(0.7)" }} />
        <div className="absolute inset-0"
             style={{ background: "linear-gradient(to bottom, rgba(1,4,16,.3) 0%, rgba(1,4,16,.65) 50%, rgba(1,4,16,.95) 100%)" }} />
      </div>

      {/* Pattern overlay */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <SafeImg src={PATTERN_BG} alt="" className="w-full h-full object-cover"
             style={{ opacity: 0.08, mixBlendMode: "screen" }} />
      </div>

      {/* WC2026 badge corners */}
      <div className="absolute top-4 right-4 text-center">
        <div className="font-black text-[10px] leading-none px-2 py-1 rounded"
             style={{ background: "rgba(0,61,165,.6)", border: "1px solid rgba(0,120,255,.5)", color: "#fff" }}>
          <div style={{ fontSize: 16 }}>🏆</div>
          <div style={{ fontSize: 9, letterSpacing: 1 }}>26</div>
        </div>
      </div>
      <div className="absolute top-4 left-4 text-center">
        <div className="font-black text-[10px] leading-none px-2 py-1 rounded"
             style={{ background: "rgba(0,61,165,.6)", border: "1px solid rgba(0,120,255,.5)", color: "#fff" }}>
          <div style={{ fontSize: 16 }}>🏆</div>
          <div style={{ fontSize: 9, letterSpacing: 1 }}>26</div>
        </div>
      </div>

      {/* FIFA WC2026 footer watermark */}
      <div className="absolute bottom-4 right-4 text-right">
        <div style={{ color: "rgba(255,255,255,.2)", fontSize: 9, fontWeight: 900, letterSpacing: 2, lineHeight: 1.3 }}>
          FIFA<br/>WORLD CUP<br/>26™
        </div>
      </div>
      <div className="absolute bottom-4 left-4">
        <div style={{ color: "rgba(255,255,255,.2)", fontSize: 18 }}>⚽</div>
      </div>

      {/* Main card */}
      <div className="relative w-full max-w-[420px] flex flex-col items-center px-5 py-6 mx-4">

        {/* Red accent line top */}
        <div className="w-24 h-[3px] mb-5 rounded-full"
             style={{ background: "linear-gradient(90deg, #8B0000, #C8102E, #8B0000)" }} />

        {/* Title */}
        <div className="text-center mb-1">
          <h2 className="font-black text-[32px] leading-none mb-1"
              style={{ color: "#fff", textShadow: "0 0 40px rgba(0,100,220,.8), 0 2px 8px rgba(0,0,0,.9)" }}>
            מי אתה? 👋
          </h2>
          <p className="text-[13px] font-medium" style={{ color: "rgba(180,210,255,.6)" }}>
            בחר את שמך כדי שהאתר יותאם אישית אליך
          </p>
        </div>

        {/* Search bar */}
        <div className="w-full mt-5 mb-4 relative">
          <div className="absolute right-3 top-1/2 -translate-y-1/2 font-black text-[11px] px-1.5 py-0.5 rounded"
               style={{ background: "rgba(0,61,165,.7)", color: "#fff", border: "1px solid rgba(0,120,255,.5)" }}>
            🏆26
          </div>
          <input
            type="text"
            autoFocus
            placeholder="חפש את שמך..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-4 pr-14 py-3 text-sm focus:outline-none"
            style={{
              background: "rgba(0,20,60,.7)",
              border: "1.5px solid rgba(0,120,255,.5)",
              borderRadius: 8,
              color: "#E8F4FF",
              boxShadow: "0 0 20px rgba(0,100,220,.2)",
            }}
          />
          <div className="absolute left-3 top-1/2 -translate-y-1/2"
               style={{ color: "rgba(100,160,255,.6)", fontSize: 14 }}>🔍</div>
        </div>

        {/* Hex cards horizontal scroll */}
        <div className="w-full overflow-x-auto pb-3" style={{ scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}>
          <div className="flex gap-4 px-4" style={{ minWidth: "max-content" }}>
            {filtered.map((n, i) => (
              <HexCard
                key={n}
                name={n}
                index={i}
                isSelected={selected === n}
                onClick={(name) => setSelected(name)}
              />
            ))}
            {filtered.length === 0 && (
              <p className="text-center py-6 text-[13px] w-full" style={{ color: "rgba(180,200,255,.4)" }}>לא נמצא משתתף</p>
            )}
          </div>
        </div>

        {/* Shield CTA button */}
        <div className="mt-2 flex flex-col items-center gap-2">
          {/* Shield shape button */}
          <button
            onClick={handleConfirm}
            disabled={!selected}
            className="relative flex items-center justify-center font-black text-[16px] tracking-wider transition-all duration-200"
            style={{
              width: 180,
              height: 64,
              clipPath: "polygon(0% 0%, 100% 0%, 100% 70%, 50% 100%, 0% 70%)",
              background: selected
                ? "linear-gradient(180deg, #C8102E 0%, #8B0000 60%, #5C0000 100%)"
                : "linear-gradient(180deg, #1a2a4a 0%, #0d1a30 100%)",
              boxShadow: selected ? "0 0 30px rgba(200,16,46,.5), 0 8px 20px rgba(0,0,0,.6)" : "none",
              color: "#fff",
              border: "none",
              cursor: selected ? "pointer" : "not-allowed",
              opacity: selected ? 1 : 0.5,
              transform: selected ? "scale(1)" : "scale(0.97)",
            }}
          >
            בחר זהות
          </button>

          {/* Blue glow ring below shield */}
          {selected && (
            <div className="rounded-full"
                 style={{ width: 120, height: 4, background: "radial-gradient(ellipse, rgba(0,120,255,.7) 0%, transparent 70%)", filter: "blur(4px)" }} />
          )}
          <p className="text-[11px] mt-1" style={{ color: "rgba(180,210,255,.4)" }}>בחר זהות</p>
        </div>

        {canClose && (
          <button onClick={onClose}
                  className="absolute top-1 left-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold"
                  style={{ background: "rgba(0,20,60,.8)", color: "rgba(180,210,255,.6)", border: "1px solid rgba(0,80,200,.3)" }}>
            ✕
          </button>
        )}
      </div>
    </div>
  );
}