import { CLOSED_LIST_PLAYERS, normalizePlayerName } from "@/data/bonusData";
import { scorersData } from "@/data/extraData";

// Build unified scorers table from first + second picks
function buildScorersTable() {
  const map = {};

  const process = (items, pickType) => {
    items.forEach(item => {
      const normalized = normalizePlayerName(item.name);
      if (!map[normalized]) {
        map[normalized] = { name: normalized, first: 0, second: 0, inList: CLOSED_LIST_PLAYERS.includes(normalized) };
      }
      map[normalized][pickType] += item.count;
    });
  };

  process(scorersData.first.items, "first");
  process(scorersData.second.items, "second");

  return Object.values(map)
    .map(s => ({ ...s, total: s.first + s.second }))
    .sort((a, b) => b.total - a.total || b.first - a.first);
}

const scorersTable = buildScorersTable();
const maxTotal = Math.max(...scorersTable.map(s => s.total), 1);

export default function ScorersTable() {
  return (
    <div className="rounded-[14px] overflow-hidden backdrop-blur-lg border"
         style={{ background: "var(--panel)", borderColor: "var(--border-color)", boxShadow: "0 4px 18px rgba(0,0,0,.16)" }}>
      <div className="px-4 py-3" style={{ borderBottom: "1px solid var(--border-color)", background: "rgba(255,255,255,.03)" }}>
        <span className="font-extrabold text-[15px]">👟 מלך השערים · </span>
        <span className="font-mono text-[12px]" style={{ color: "var(--gold)" }}>{scorersTable.length} שחקנים נבחרו</span>
        <div className="flex gap-4 mt-2">
          <span className="text-[10px] flex items-center gap-1.5" style={{ color: "var(--muted-color)" }}>
            <span className="px-1.5 py-0.5 rounded font-bold text-[10px]"
                  style={{ background: "rgba(92,200,255,.15)", color: "var(--blue)", border: "1px solid rgba(92,200,255,.3)" }}>
              📋 רשימה
            </span>
            1 נק׳/גול · +3 בונוס מלך
          </span>
          <span className="text-[10px] flex items-center gap-1.5" style={{ color: "var(--muted-color)" }}>
            <span className="px-1.5 py-0.5 rounded font-bold text-[10px]"
                  style={{ background: "rgba(245,197,66,.12)", color: "var(--gold)", border: "1px solid rgba(245,197,66,.3)" }}>
              🆓 חוץ
            </span>
            2 נק׳/גול · +5 בונוס מלך
          </span>
        </div>
      </div>

      <div className="divide-y" style={{ borderColor: "var(--line)" }}>
        {scorersTable.map((scorer, i) => {
          const pct = (scorer.total / maxTotal) * 100;
          return (
            <div key={scorer.name} className="flex items-center gap-3 px-4 py-2.5"
                 style={{ background: i < 3 ? "rgba(255,255,255,.02)" : "transparent" }}>
              {/* Rank */}
              <span className="font-mono font-black text-[13px] w-5 text-center flex-none"
                    style={{ color: i === 0 ? "var(--gold)" : i === 1 ? "#cfd8dc" : i === 2 ? "#e0a878" : "var(--muted-color)" }}>
                {i + 1}
              </span>

              {/* Name */}
              <div className="w-[130px] flex-none">
                <span className="text-[13px] font-medium">{scorer.name}</span>
              </div>

              {/* In list badge */}
              <span className="font-bold text-[10px] px-1.5 py-0.5 rounded flex-none"
                    style={scorer.inList
                      ? { background: "rgba(92,200,255,.15)", color: "var(--blue)", border: "1px solid rgba(92,200,255,.3)" }
                      : { background: "rgba(245,197,66,.12)", color: "var(--gold)", border: "1px solid rgba(245,197,66,.3)" }}>
                {scorer.inList ? "📋" : "🆓"}
              </span>

              {/* Bar */}
              <div className="flex-1 flex items-center gap-1.5">
                <div className="flex-1 h-[14px] rounded-full overflow-hidden" style={{ background: "rgba(0,0,0,.25)" }}>
                  <div className="h-full rounded-full"
                       style={{ width: `${pct}%`, background: scorer.inList ? "var(--blue)" : "var(--gold)", opacity: 0.7 }} />
                </div>
                <span className="font-mono font-bold text-[12px] w-5 text-left flex-none"
                      style={{ color: scorer.inList ? "var(--blue)" : "var(--gold)" }}>
                  {scorer.total}
                </span>
              </div>


            </div>
          );
        })}
      </div>
    </div>
  );
}