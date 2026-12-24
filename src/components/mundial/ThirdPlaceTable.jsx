import { useState, useEffect, useCallback } from "react";
import { db } from "@/lib/dataStore";
import { leaderboardMatches } from "@/data/extraData";
import { getRanked3rdPlace } from "@/lib/groupsLogic";
import Flag from "@/components/mundial/Flag";

export default function ThirdPlaceTable() {
  const [scoresMap, setScoresMap] = useState({});
  const [loading, setLoading] = useState(true);

  const loadScores = useCallback(async () => {
    const results = await db.entities.MatchResult.list(null, 500);
    const map = {};
    leaderboardMatches.forEach((m) => { map[m.id] = ["", ""]; });
    results.forEach((r) => { map[r.match_id] = [String(r.home_score), String(r.away_score)]; });
    setScoresMap(map);
  }, []);

  useEffect(() => {
    setLoading(true);
    loadScores().finally(() => setLoading(false));
    const unsub = db.entities.MatchResult.subscribe(() => loadScores());
    return () => unsub();
  }, [loadScores]);

  // Single source of truth — same ranking the knockout bracket uses
  const sorted = getRanked3rdPlace(scoresMap);
  const hasAnyPlayed = sorted.length > 0;

  if (loading) return null;

  return (
    <div className="rounded-[14px] overflow-hidden backdrop-blur-lg border mt-4"
         style={{ background: "var(--panel)", borderColor: "var(--border-color)", borderTop: "3px solid var(--gold)", boxShadow: "0 4px 18px rgba(0,0,0,.16)" }}>

      {/* Header */}
      <div className="px-4 py-3 flex items-center justify-between"
           style={{ borderBottom: "1px solid var(--border-color)", background: "rgba(245,197,66,.05)" }}>
        <div>
          <span className="font-extrabold text-[15px]">🥉 מירוץ ממקום שלישי</span>
          <p className="text-[10px] font-mono mt-0.5" style={{ color: "var(--muted-color)" }}>
            8 הטובים מבין 12 קבוצות מקום שלישי עולות לשלב הנוקאאוט
          </p>
        </div>
        <span className="font-mono text-[12px] font-bold px-2 py-1 rounded"
              style={{ background: "rgba(245,197,66,.15)", color: "var(--gold)" }}>
          {hasAnyPlayed ? `${Math.min(sorted.filter(t => t.played > 0).length, 8)}/8` : "0/8"}
        </span>
      </div>

      {/* Column headers */}
      <div className="grid text-[10px] text-[var(--muted-color)] font-mono px-4 py-1.5"
           style={{ gridTemplateColumns: "28px 1fr 70px 22px 22px 22px 28px", borderBottom: "1px solid var(--line)" }}>
        <span className="text-center">#</span>
        <span>קבוצה</span>
        <span>בית</span>
        <span className="text-center">מ׳</span>
        <span className="text-center">נ׳</span>
        <span className="text-center">±</span>
        <span className="text-center">נק׳</span>
      </div>

      {!hasAnyPlayed ? (
        <div className="px-4 py-6 text-center text-[var(--muted-color)] text-[13px]">
          ממתין לתוצאות...
        </div>
      ) : (
        <>
          {sorted.map((team, i) => {
            const isQualified = i < 8;
            const gd = team.gd;
            // Show separator before first non-qualified
            return (
              <div key={team.name}>
                {i === 8 && (
                  <div className="flex items-center gap-2 px-4 py-1"
                       style={{ borderTop: "2px dashed rgba(255,107,94,.4)", background: "rgba(255,107,94,.04)" }}>
                    <span className="text-[10px] font-mono" style={{ color: "var(--red)" }}>✗ לא עולות (4 האחרונות)</span>
                  </div>
                )}
                <div className="grid items-center px-4 py-2.5"
                     style={{
                       gridTemplateColumns: "28px 1fr 70px 22px 22px 22px 28px",
                       borderTop: i === 8 ? "none" : "1px solid var(--line)",
                       background: isQualified ? "rgba(245,197,66,.05)" : "rgba(255,107,94,.03)",
                     }}>
                  <span className="font-mono font-bold text-[13px] text-center"
                        style={{ color: isQualified ? "var(--gold)" : "var(--red)" }}>
                    {i + 1}
                  </span>
                  <span className="flex items-center gap-1.5 font-medium text-[13px] min-w-0">
                    <Flag name={team.name} size={14} />
                    <span className="truncate">{team.name}</span>
                    {isQualified && (
                      <span className="text-[9px] font-mono px-1 py-0.5 rounded-full flex-none"
                            style={{ background: "rgba(245,197,66,.2)", color: "var(--gold)" }}>✓</span>
                    )}
                  </span>
                  <span className="font-mono text-[10px] truncate" style={{ color: "var(--muted-color)" }}>
                    {team.group}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--muted-color)] text-center">{team.played}</span>
                  <span className="font-mono text-[11px] text-[var(--muted-color)] text-center">{team.w}</span>
                  <span className={`font-mono text-[11px] text-center ${gd > 0 ? "text-[var(--green)]" : gd < 0 ? "text-[var(--red)]" : "text-[var(--muted-color)]"}`}>
                    {gd > 0 ? `+${gd}` : gd}
                  </span>
                  <span className="font-mono font-black text-[14px] text-center"
                        style={{ color: isQualified ? "var(--gold)" : "var(--muted-color)" }}>
                    {team.pts}
                  </span>
                </div>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}