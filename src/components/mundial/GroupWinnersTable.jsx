import { useState } from "react";
import { participantBonusData } from "@/data/bonusData";
import { groupsData } from "@/data/extraData";
import Flag from "@/components/mundial/Flag";

const TOTAL = Object.keys(participantBonusData).length;
const PARTICIPANT_NAMES = Object.keys(participantBonusData);

const posColors = [
  { bg: "rgba(67,209,122,.22)", color: "var(--green)" },
  { bg: "rgba(92,200,255,.20)", color: "var(--blue)" },
  { bg: "rgba(245,197,66,.18)", color: "var(--gold)" },
  { bg: "rgba(255,255,255,.06)", color: "var(--muted-color)" },
];

const buildWinnerCounts = (groupLabel) => {
  const counts = {};
  Object.values(participantBonusData).forEach((p) => {
    const first = p.groupRankings?.[groupLabel]?.[0];
    if (first) counts[first] = (counts[first] || 0) + 1;
  });
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count, pct: Math.round((count / TOTAL) * 100) }));
};

function AllRankingsPanel({ groupLabel, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-2"
         style={{ background: "rgba(0,0,0,.7)", backdropFilter: "blur(4px)" }}
         onClick={onClose}>
      <div className="w-full max-w-xl rounded-[18px] border overflow-hidden"
           style={{ background: "var(--panel-solid)", borderColor: "var(--border-color)", maxHeight: "85vh" }}
           onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b"
             style={{ borderColor: "var(--border-color)" }}>
          <span className="font-black text-[15px]" style={{ color: "var(--gold)" }}>
            סדר {groupLabel} — כל המשתתפים
          </span>
          <button onClick={onClose}
                  className="text-[18px] w-8 h-8 rounded-full flex items-center justify-center transition-colors hover:bg-white/10"
                  style={{ color: "var(--muted-color)" }}>✕</button>
        </div>
        {/* Table */}
        <div className="overflow-y-auto custom-scrollbar" style={{ maxHeight: "calc(85vh - 56px)" }}>
          {/* Column headers */}
          <div className="grid gap-1 px-4 py-2 text-[10px] font-mono sticky top-0"
               style={{ gridTemplateColumns: "100px repeat(4, 1fr)", background: "var(--panel-solid)", borderBottom: "1px solid var(--border-color)", color: "var(--muted-color)" }}>
            <span>משתתף</span>
            <span className="text-center" style={{ color: "var(--green)" }}>1</span>
            <span className="text-center" style={{ color: "var(--blue)" }}>2</span>
            <span className="text-center" style={{ color: "var(--gold)" }}>3</span>
            <span className="text-center" style={{ color: "var(--muted-color)" }}>4</span>
          </div>
          {PARTICIPANT_NAMES.map((name) => {
            const ranking = participantBonusData[name]?.groupRankings?.[groupLabel];
            if (!ranking) return null;
            return (
              <div key={name} className="grid gap-1 px-4 py-2 border-b items-center"
                   style={{ gridTemplateColumns: "100px repeat(4, 1fr)", borderColor: "var(--line)" }}>
                <span className="text-[11px] font-semibold truncate" style={{ color: "var(--txt)" }}>{name}</span>
                {ranking.map((team, idx) => {
                  const pc = posColors[idx] || posColors[3];
                  return (
                    <div key={idx} className="flex flex-col items-center gap-0.5">
                      <Flag name={team} size={18} />
                      <span className="text-[9px] text-center leading-tight" style={{ color: pc.color, maxWidth: 44, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{team}</span>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function GroupWinnersTable({ identity }) {
  const [openGroup, setOpenGroup] = useState(null);

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {groupsData.map((g) => {
          const winners = buildWinnerCounts(g.label);
          const maxCount = winners[0]?.count || 1;

          return (
            <div key={g.label} className="rounded-[14px] p-3.5 backdrop-blur-lg border"
                 style={{ background: "var(--panel)", borderColor: "var(--border-color)", boxShadow: "0 4px 18px rgba(0,0,0,.16)" }}>
              {/* Header */}
              <div className="flex items-center justify-between mb-2.5">
                <p className="font-extrabold text-[13px] text-[var(--gold)]">{g.label}</p>
                <button
                  onClick={() => setOpenGroup(g.label)}
                  className="text-[10px] font-mono px-2 py-0.5 rounded-full border transition-colors"
                  style={{ background: "rgba(245,197,66,.08)", borderColor: "rgba(245,197,66,.3)", color: "var(--gold)" }}
                >
                  סדרי כל המשתתפים ▾
                </button>
              </div>

              <div className="flex flex-col gap-1.5">
                {winners.map((w, i) => (
                  <div key={w.name} className="flex items-center gap-2">
                    <Flag name={w.name} size={16} />
                    <span className={`text-[12px] flex-none w-[80px] truncate ${i === 0 ? "font-bold" : ""}`}>
                      {w.name}
                    </span>
                    <div className="flex-1 h-[12px] rounded-full overflow-hidden" style={{ background: "rgba(0,0,0,.3)" }}>
                      <div className="h-full rounded-full min-w-[3px]"
                           style={{ width: `${(w.count / maxCount) * 100}%`, background: i === 0 ? "var(--gold)" : "var(--blue)" }} />
                    </div>
                    <span className="font-mono font-bold text-[11px] flex-none w-[44px] text-left"
                          style={{ color: i === 0 ? "var(--gold)" : "var(--muted-color)" }}>
                      {w.count}·{w.pct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {openGroup && (
        <AllRankingsPanel groupLabel={openGroup} onClose={() => setOpenGroup(null)} />
      )}
    </>
  );
}