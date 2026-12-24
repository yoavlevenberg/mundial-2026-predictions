import { useMemo } from "react";
import { participantPredictions, leaderboardMatches } from "@/data/extraData";
import { calcPoints } from "@/lib/scoring";
import Flag from "@/components/mundial/Flag";

const participants = Object.keys(participantPredictions);
const N = participants.length;

// Pre-compute community stats per match (done once at module load)
const communityStats = {};
leaderboardMatches.forEach((m) => {
  let homeSum = 0, awaySum = 0, homeWins = 0, draws = 0, awayWins = 0, count = 0;
  participants.forEach((p) => {
    const pred = participantPredictions[p]?.[m.id];
    if (!pred) return;
    const [h, a] = pred;
    homeSum += h;
    awaySum += a;
    if (h > a) homeWins++;
    else if (h < a) awayWins++;
    else draws++;
    count++;
  });
  const avgHome = count ? (homeSum / count).toFixed(1) : "–";
  const avgAway = count ? (awaySum / count).toFixed(1) : "–";
  const pct = (v) => count ? Math.round((v / count) * 100) : 0;
  communityStats[m.id] = { avgHome, avgAway, homeWins, draws, awayWins, count, pct };
});

const OUTCOME_COLORS = {
  myWin: "#43d17a",
  draw: "#5cc8ff",
  awayWin: "#ff6b5e",
};

function OutcomeBar({ homeWins, draws, awayWins, count, myOutcome }) {
  if (!count) return null;
  const hp = Math.round((homeWins / count) * 100);
  const dp = Math.round((draws / count) * 100);
  const ap = 100 - hp - dp;

  return (
    <div className="flex flex-col gap-1 w-full">
      <div className="flex rounded-full overflow-hidden h-2" style={{ minWidth: 80 }}>
        <div style={{ width: `${hp}%`, background: OUTCOME_COLORS.myWin, opacity: myOutcome === "home" ? 1 : 0.45 }} />
        <div style={{ width: `${dp}%`, background: OUTCOME_COLORS.draw, opacity: myOutcome === "draw" ? 1 : 0.45 }} />
        <div style={{ width: `${ap}%`, background: OUTCOME_COLORS.awayWin, opacity: myOutcome === "away" ? 1 : 0.45 }} />
      </div>
      <div className="flex justify-between text-[9px] font-mono" style={{ color: "var(--muted-color)" }}>
        <span style={{ color: myOutcome === "home" ? OUTCOME_COLORS.myWin : undefined }}>{hp}%</span>
        <span style={{ color: myOutcome === "draw" ? OUTCOME_COLORS.draw : undefined }}>{dp}%</span>
        <span style={{ color: myOutcome === "away" ? OUTCOME_COLORS.awayWin : undefined }}>{ap}%</span>
      </div>
    </div>
  );
}

export default function CommunityComparisonTable({ userName, actualScores }) {
  const myPreds = participantPredictions[userName];

  // Compute per-match data
  const rows = useMemo(() => {
    if (!myPreds) return [];
    return leaderboardMatches.map((m) => {
      const myPred = myPreds[m.id];
      if (!myPred) return null;
      const actual = actualScores?.[m.id];
      const pts = calcPoints(myPred, actual);
      const hasResult = pts !== null;
      const comm = communityStats[m.id];

      const myOutcome = myPred[0] > myPred[1] ? "home" : myPred[0] < myPred[1] ? "away" : "draw";
      const commOutcomeHome = comm.pct(comm.homeWins);
      const commOutcomeAway = comm.pct(comm.awayWins);
      const commOutcomeDraw = comm.pct(comm.draws);
      const majorityOutcome = commOutcomeHome >= commOutcomeAway && commOutcomeHome >= commOutcomeDraw ? "home"
        : commOutcomeDraw >= commOutcomeAway ? "draw" : "away";
      const withCommunity = myOutcome === majorityOutcome;

      return { m, myPred, actual, pts, hasResult, comm, myOutcome, withCommunity };
    }).filter(Boolean);
  }, [myPreds, actualScores]);

  if (!myPreds) return null;

  // Summary stats
  const withComm = rows.filter((r) => r.withCommunity).length;
  const againstComm = rows.length - withComm;

  return (
    <div dir="rtl">
      {/* Summary */}
      <div className="rounded-[14px] p-4 mb-3 border backdrop-blur-lg"
           style={{ background: "var(--panel)", borderColor: "var(--border-color)" }}>
        <p className="font-bold text-[13px] mb-3">🌍 השוואה לקהילה</p>
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: "כמו הרוב", val: withComm, color: "#43d17a" },
            { label: "נגד הרוב", val: againstComm, color: "#ff6b5e" },
            { label: "משתתפים", val: N, color: "var(--muted-color)" },
          ].map(({ label, val, color }) => (
            <div key={label} className="rounded-[10px] p-3 flex flex-col items-center gap-1"
                 style={{ background: "rgba(255,255,255,.04)" }}>
              <span className="font-mono font-black text-[20px]" style={{ color }}>{val}</span>
              <span className="text-[10px] text-center" style={{ color: "var(--muted-color)" }}>{label}</span>
            </div>
          ))}
        </div>
        {/* Legend */}
        <div className="flex gap-3 mt-3 pt-2.5 flex-wrap" style={{ borderTop: "1px solid var(--border-color)" }}>
          {[
            { color: OUTCOME_COLORS.myWin, label: "ניצחון ביתי" },
            { color: OUTCOME_COLORS.draw, label: "תיקו" },
            { color: OUTCOME_COLORS.awayWin, label: "ניצחון אורח" },
          ].map(({ color, label }) => (
            <div key={label} className="flex items-center gap-1.5">
              <div className="w-3 h-2 rounded-full" style={{ background: color }} />
              <span className="text-[10px]" style={{ color: "var(--muted-color)" }}>{label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-[14px] overflow-hidden border backdrop-blur-lg"
           style={{ background: "var(--panel)", borderColor: "var(--border-color)" }}>
        <div className="grid px-3 py-2 text-[10px] font-mono"
             style={{ gridTemplateColumns: "1fr auto auto", gap: "8px",
                      borderBottom: "1px solid var(--border-color)", color: "var(--muted-color)",
                      background: "rgba(255,255,255,.03)" }}>
          <span>משחק</span>
          <span className="text-center">שלי</span>
          <span className="text-center">קהילה</span>
        </div>

        {rows.map(({ m, myPred, actual, pts, hasResult, comm, myOutcome, withCommunity }, i) => {
          const ptsBg = !hasResult ? "transparent"
            : pts >= 3 ? "rgba(67,209,122,.04)"
            : pts === 2 ? "rgba(92,200,255,.04)"
            : "transparent";

          const myColor = !hasResult ? "var(--txt)"
            : pts >= 3 ? "#43d17a"
            : pts === 2 ? "#5cc8ff"
            : "#ff6b5e";

          return (
            <div key={m.id}
                 className="grid items-center px-3 py-3"
                 style={{
                   gridTemplateColumns: "1fr auto auto",
                   gap: "8px",
                   borderTop: i > 0 ? "1px solid var(--line)" : "none",
                   background: ptsBg,
                 }}>
              {/* Match info */}
              <div className="flex flex-col gap-1 min-w-0">
                <span className="font-mono text-[9px]" style={{ color: "var(--muted-color)" }}>{m.date} · מ׳{m.id}</span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <div className="flex items-center gap-1">
                    <Flag name={m.home} size={14} />
                    <span className="text-[11px] font-semibold truncate" style={{ maxWidth: 56 }}>{m.home}</span>
                  </div>
                  <span className="text-[10px]" style={{ color: "var(--muted-color)" }}>vs</span>
                  <div className="flex items-center gap-1">
                    <Flag name={m.away} size={14} />
                    <span className="text-[11px] font-semibold truncate" style={{ maxWidth: 56 }}>{m.away}</span>
                  </div>
                </div>
                {/* Actual result */}
                {hasResult && (
                  <span className="font-mono text-[9px]" style={{ color: "var(--muted-color)" }} dir="ltr">
                    תוצאה: {actual[0]}:{actual[1]}
                  </span>
                )}
              </div>

              {/* My prediction */}
              <div className="flex flex-col items-center gap-0.5 flex-none">
                <span className="font-mono font-black text-[16px]" style={{ color: myColor }} dir="ltr">
                  {myPred[0]}:{myPred[1]}
                </span>
                {hasResult && (
                  <span className="font-mono text-[9px] font-bold"
                        style={{ color: myColor }}>
                    {pts >= 3 ? "✓ מדויק" : pts === 2 ? "↗ כיוון" : "✗"}
                  </span>
                )}
              </div>

              {/* Community vote bar */}
              <div className="flex-none" style={{ width: 64 }}>
                <OutcomeBar
                  homeWins={comm.homeWins}
                  draws={comm.draws}
                  awayWins={comm.awayWins}
                  count={comm.count}
                  myOutcome={myOutcome}
                />
                <div className="flex justify-center mt-1">
                  <span className="text-[9px] font-mono"
                        style={{ color: withCommunity ? "#43d17a" : "#ff6b5e" }}>
                    {withCommunity ? "🤝 עם הרוב" : "⚡ נגד הרוב"}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}