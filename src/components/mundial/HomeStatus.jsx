import { useMemo } from "react";
import { participantPredictions, leaderboardMatches } from "@/data/extraData";
import { matchesData } from "@/data/matchesData";
import { calcPoints } from "@/lib/scoring";

const hasRes = (a) => a && String(a[0]) !== "" && String(a[1]) !== "";

// "dd/mm" -> sortable number
const dateKey = (d) => {
  if (!d) return 0;
  const [dd, mm] = String(d).split("/").map(Number);
  return (mm || 0) * 100 + (dd || 0);
};

function useScoresMap(matchResults) {
  return useMemo(() => {
    const m = {};
    Object.values(matchResults || {}).forEach((r) => { m[r.match_id] = [r.home_score, r.away_score]; });
    return m;
  }, [matchResults]);
}

// ============ 1) כרטיס "המצב שלי" ============
export function MyStatusCard({ identity, board, matchResults, onTabChange }) {
  const scores = useScoresMap(matchResults);

  const info = useMemo(() => {
    if (!identity || !board?.length) return null;
    const idx = board.findIndex((p) => p.name === identity);
    if (idx < 0) return null;
    const me = board[idx];

    // last matchday: most recent date with finished matches
    const finished = leaderboardMatches.filter((m) => hasRes(scores[m.id]));
    let lastGain = 0, lastCount = 0;
    if (finished.length) {
      const lastDate = finished.reduce((mx, m) => Math.max(mx, dateKey(m.date)), 0);
      finished.filter((m) => dateKey(m.date) === lastDate).forEach((m) => {
        const p = participantPredictions[identity]?.[m.id];
        if (!p) return;
        const x = calcPoints(p, scores[m.id]);
        if (x !== null) { lastGain += x; lastCount++; }
      });
    }

    // next match (earliest unplayed by date+time) + my prediction
    const next = [...matchesData]
      .filter((m) => !hasRes(scores[parseInt(m.num, 10)]))
      .sort((a, b) => dateKey(a.date) - dateKey(b.date) || String(a.time || "").localeCompare(String(b.time || "")))[0];
    const nextPred = next ? participantPredictions[identity]?.[parseInt(next.num, 10)] : null;

    // rank change vs the same snapshot the leaderboard uses (mundial_prev_ranks)
    let rankChange = null;
    try {
      const prev = JSON.parse(localStorage.getItem("mundial_prev_ranks") || "{}");
      if (prev[identity] !== undefined) rankChange = prev[identity] - idx;
    } catch { /* ignore */ }

    return { rank: idx + 1, total: me.total, rankChange: rankChange ?? 0, lastGain, lastCount, next, nextPred };
  }, [identity, board, scores]);

  if (!info) return null;
  const arrow = info.rankChange > 0 ? `▲${info.rankChange}` : info.rankChange < 0 ? `▼${Math.abs(info.rankChange)}` : "—";
  const arrowColor = info.rankChange > 0 ? "#43d17a" : info.rankChange < 0 ? "var(--red)" : "var(--muted-color)";

  return (
    <div className="rounded-[14px] p-3.5 mb-3"
         style={{ background: "linear-gradient(135deg, rgba(245,197,66,.08), rgba(0,61,165,.10))", border: "1px solid rgba(245,197,66,.3)" }}>
      <div className="flex items-center gap-3">
        <button onClick={() => onTabChange?.("board")} className="flex flex-col items-center px-3 py-1.5 rounded-[10px] active:scale-95 transition-all"
                style={{ background: "rgba(245,197,66,.12)", border: "1px solid rgba(245,197,66,.35)" }}>
          <span className="text-[9px] font-bold" style={{ color: "var(--muted-color)" }}>מקום</span>
          <span className="font-mono font-black text-[20px] leading-tight text-[var(--gold)]">{info.rank}</span>
          <span className="font-mono font-bold text-[10px]" style={{ color: arrowColor }}>{arrow}</span>
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="font-mono font-black text-[22px] text-[var(--gold)]">{info.total}</span>
            <span className="text-[10px]" style={{ color: "var(--muted-color)" }}>נקודות</span>
            {info.lastCount > 0 && (
              <span className="font-mono font-bold text-[12px]" style={{ color: info.lastGain > 0 ? "#43d17a" : "var(--muted-color)" }}>
                {info.lastGain > 0 ? `+${info.lastGain}` : info.lastGain} במחזור האחרון
              </span>
            )}
          </div>
          {!info.next && (
            <div className="text-[11px] mt-1 truncate" style={{ color: "rgba(255,255,255,.75)" }}>🏁 הטורניר הסתיים · כל 104 המשחקים נוקדו</div>
          )}
          {info.next && (
            <div className="text-[11px] mt-1 truncate" style={{ color: "rgba(255,255,255,.75)" }}>
              הבא: <b>{info.next.home} - {info.next.away}</b>
              <span className="font-mono" style={{ color: "var(--muted-color)" }}> · {info.next.date} {info.next.time || ""}</span>
              {info.nextPred
                ? <span className="font-mono font-bold text-[var(--gold)]"> · הניחוש שלך {info.nextPred[0]}-{info.nextPred[1]}</span>
                : <span style={{ color: "var(--muted-color)" }}> · אין ניחוש</span>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============ 3) מה קרה במחזור האחרון ============
export function LastRoundRecap({ matchResults }) {
  const scores = useScoresMap(matchResults);

  const recap = useMemo(() => {
    const names = Object.keys(participantPredictions);
    const finished = leaderboardMatches.filter((m) => hasRes(scores[m.id]));
    if (!finished.length) return null;
    const lastDate = finished.reduce((mx, m) => Math.max(mx, dateKey(m.date)), 0);
    const dayMatches = finished.filter((m) => dateKey(m.date) === lastDate).sort((a, b) => a.id - b.id);
    if (!dayMatches.length) return null;

    const lines = dayMatches.map((m) => {
      const a = scores[m.id];
      let dir = 0; const bulls = [];
      names.forEach((n) => {
        const p = participantPredictions[n]?.[m.id];
        if (!p) return;
        const x = calcPoints(p, a);
        if (x === null) return;
        if (x >= 2) dir++;
        if (x >= 3) bulls.push(n);
      });
      return { id: m.id, label: `${m.home} ${a[0]}-${a[1]} ${m.away}`, dir, bulls };
    });

    // biggest gainers of the day
    const gains = names.map((n) => {
      let g = 0;
      dayMatches.forEach((m) => {
        const p = participantPredictions[n]?.[m.id];
        if (!p) return;
        const x = calcPoints(p, scores[m.id]);
        if (x !== null) g += x;
      });
      return { n, g };
    }).sort((x, y) => y.g - x.g);
    const topG = gains[0]?.g ?? 0;
    const topNames = gains.filter((x) => x.g === topG && topG > 0).map((x) => x.n).slice(0, 3);

    const dateStr = dayMatches[0].date;
    return { dateStr, lines, topNames, topG };
  }, [scores]);

  if (!recap) return null;

  return (
    <div className="rounded-[14px] p-3.5 mb-3" style={{ background: "rgba(255,255,255,.03)", border: "1px solid var(--line)" }}>
      <div className="text-[10px] font-bold mb-2" style={{ color: "var(--muted-color)" }}>🌙 מה קרה במחזור האחרון ({recap.dateStr})</div>
      <div className="space-y-1.5">
        {recap.lines.map((l) => (
          <div key={l.id} className="text-[11.5px]" style={{ color: "rgba(255,255,255,.85)" }}>
            <b>{l.label}</b>
            <span style={{ color: "var(--muted-color)" }}> — {l.dir} פגעו בכיוון</span>
            {l.bulls.length > 0 && (
              <span style={{ color: "var(--gold)" }}> · בול: {l.bulls.join(", ")}</span>
            )}
          </div>
        ))}
      </div>
      {recap.topNames.length > 0 && (
        <div className="text-[11px] mt-2 pt-2" style={{ borderTop: "1px solid var(--line)", color: "#43d17a" }}>
          🚀 הרוויחו הכי הרבה: {recap.topNames.join(", ")} (+{recap.topG})
        </div>
      )}
    </div>
  );
}
