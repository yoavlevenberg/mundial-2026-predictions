import Flag from "@/components/mundial/Flag";
import { TEAM_TIERS } from "@/data/bonusData";

const myTeamsRaw = {
  first: ["פורטוגל","צרפת","פורטוגל","אנגליה","ספרד","ספרד","צרפת","צרפת","צרפת","ספרד","צרפת","ספרד","ספרד","צרפת","צרפת","ברזיל","ספרד","ספרד","ספרד","צרפת","צרפת","צרפת","אורוגוואי","ספרד","צרפת","ספרד","ספרד","צרפת","צרפת","צרפת","ספרד","ספרד","צרפת","ספרד","אנגליה","ספרד","ארגנטינה","פורטוגל","אנגליה","צרפת"],
  second: ["נורווגיה","הולנד","הולנד","הולנד","קנדה","הולנד","הולנד","הולנד","אקוודור",'ארה"ב',"נורווגיה","יפן","בלגיה","נורווגיה","הולנד","הולנד","הולנד","הולנד","הולנד","אורוגוואי","הולנד","הולנד","הולנד","נורווגיה","בלגיה","הולנד",'ארה"ב',"מרוקו","הולנד","אורוגוואי","בלגיה","הולנד","נורווגיה","הולנד","הולנד","הולנד",'ארה"ב',"הולנד","הולנד","הולנד"],
};

const TIER_LABEL = { A: "A", B: "B", C: "C" };
const TIER_COLOR = {
  A: { bg: "rgba(255,107,94,.18)", color: "#ff6b5e", border: "rgba(255,107,94,.4)" },
  B: { bg: "rgba(92,200,255,.15)", color: "#5cc8ff", border: "rgba(92,200,255,.35)" },
  C: { bg: "rgba(67,209,122,.15)", color: "#43d17a", border: "rgba(67,209,122,.35)" },
};
const TIER_MULT = { A: "×1", B: "×2", C: "×3" };

// Build combined table
function buildTeamsTable() {
  const map = {};
  [...myTeamsRaw.first, ...myTeamsRaw.second].forEach(team => {
    if (!map[team]) map[team] = { name: team, first: 0, second: 0 };
  });
  myTeamsRaw.first.forEach(t => { if (map[t]) map[t].first++; });
  myTeamsRaw.second.forEach(t => { if (map[t]) map[t].second++; });
  return Object.values(map)
    .map(t => ({ ...t, total: t.first + t.second }))
    .sort((a, b) => b.total - a.total || b.first - a.first);
}

const teamsTable = buildTeamsTable();
const maxTotal = Math.max(...teamsTable.map(t => t.total), 1);

export default function MyTeamsTable() {
  return (
    <div className="rounded-[14px] overflow-hidden backdrop-blur-lg border"
         style={{ background: "var(--panel)", borderColor: "var(--border-color)", boxShadow: "0 4px 18px rgba(0,0,0,.16)" }}>
      <div className="px-4 py-3" style={{ borderBottom: "1px solid var(--border-color)", background: "rgba(255,255,255,.03)" }}>
        <span className="font-extrabold text-[15px]">⭐ הנבחרת שלי · </span>
        <span className="font-mono text-[12px]" style={{ color: "var(--gold)" }}>{teamsTable.length} נבחרות נבחרו</span>
        <div className="flex gap-3 mt-2">
          {[["A","×1 — חזקה (צרפת, ספרד...)"],["B","×2 — בינונית (הולנד, נורווגיה...)"],["C","×3 — חלשה"]].map(([tier, label]) => {
            const c = TIER_COLOR[tier];
            return (
              <span key={tier} className="text-[10px] flex items-center gap-1"
                    style={{ color: "var(--muted-color)" }}>
                <span className="font-bold px-1.5 rounded text-[10px]"
                      style={{ background: c.bg, color: c.color, border: `1px solid ${c.border}` }}>
                  {tier}
                </span>
                {label}
              </span>
            );
          })}
        </div>
      </div>

      <div className="divide-y" style={{ borderColor: "var(--line)" }}>
        {teamsTable.map((team, i) => {
          const tier = TEAM_TIERS[team.name] || "C";
          const tc = TIER_COLOR[tier];
          const pct = (team.total / maxTotal) * 100;
          return (
            <div key={team.name} className="flex items-center gap-3 px-4 py-2.5"
                 style={{ background: i < 3 ? "rgba(255,255,255,.02)" : "transparent" }}>
              {/* Rank */}
              <span className="font-mono font-black text-[13px] w-5 text-center flex-none"
                    style={{ color: i === 0 ? "var(--gold)" : i === 1 ? "#cfd8dc" : i === 2 ? "#e0a878" : "var(--muted-color)" }}>
                {i + 1}
              </span>

              {/* Flag + Name */}
              <div className="flex items-center gap-1.5 w-[110px] flex-none">
                <Flag name={team.name} size={18} />
                <span className="text-[13px] font-medium truncate">{team.name}</span>
              </div>

              {/* Tier badge */}
              <span className="font-mono font-bold text-[11px] px-1.5 py-0.5 rounded flex-none"
                    style={{ background: tc.bg, color: tc.color, border: `1px solid ${tc.border}` }}>
                {TIER_LABEL[tier]} {TIER_MULT[tier]}
              </span>

              {/* Bar */}
              <div className="flex-1 flex items-center gap-1.5">
                <div className="flex-1 h-[14px] rounded-full overflow-hidden" style={{ background: "rgba(0,0,0,.25)" }}>
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: "var(--gold)", opacity: 0.75 }} />
                </div>
                <span className="font-mono font-bold text-[12px] w-6 text-left flex-none" style={{ color: "var(--gold)" }}>
                  {team.total}
                </span>
              </div>


            </div>
          );
        })}
      </div>
    </div>
  );
}