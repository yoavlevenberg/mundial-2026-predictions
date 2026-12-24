import { useState, useEffect, useCallback } from "react";
import { db } from "@/lib/dataStore";
import { leaderboardMatches } from "@/data/extraData";
import { GROUP_TEAMS, calcGroupStandings, getBest3rdPlaceQualifiers } from "@/lib/groupsLogic";
import { participantBonusData } from "@/data/bonusData";
import Flag from "@/components/mundial/Flag";

const posColors = [
  { bg: "rgba(67,209,122,.22)", color: "var(--green)" },
  { bg: "rgba(92,200,255,.20)", color: "var(--blue)" },
  { bg: "rgba(245,197,66,.18)", color: "var(--gold)" },
  { bg: "rgba(255,255,255,.06)", color: "var(--muted-color)" },
];

// Full group standings table (same as the Groups tab) for a single group
export default function MatchGroupTable({ groupLabel, identity }) {
  const [scoresMap, setScoresMap] = useState(null);

  const loadScores = useCallback(async () => {
    const results = await db.entities.MatchResult.list(null, 500);
    const map = {};
    leaderboardMatches.forEach((m) => { map[m.id] = ["", ""]; });
    results.forEach((r) => { map[r.match_id] = [String(r.home_score), String(r.away_score)]; });
    setScoresMap(map);
  }, []);

  useEffect(() => {
    loadScores();
    const unsub = db.entities.MatchResult.subscribe(() => loadScores());
    return () => unsub();
  }, [loadScores]);

  const teams = GROUP_TEAMS[groupLabel];
  if (!teams || !scoresMap) return null;

  const standings = calcGroupStandings(teams, scoresMap);
  const best3rdSet = getBest3rdPlaceQualifiers(scoresMap);

  const myRanking = identity ? participantBonusData[identity]?.groupRankings?.[groupLabel] : null;

  return (
    <div className="rounded-[12px] p-3 border" style={{ background: "rgba(0,0,0,.2)", borderColor: "var(--border-color)" }}>
      {myRanking && (
        <div className="mb-2.5 pb-2.5" style={{ borderBottom: "1px solid var(--border-color)" }}>
          <p className="text-[10px] font-mono mb-1.5" style={{ color: "var(--gold)" }}>הסדר שלי</p>
          <div className="flex gap-1.5">
            {myRanking.map((team, idx) => {
              const pc = posColors[idx] || posColors[3];
              return (
                <div key={idx} className="flex items-center gap-1 px-2 py-1 rounded-[8px]"
                     style={{ background: pc.bg }}>
                  <span className="font-mono font-bold text-[10px]" style={{ color: pc.color }}>{idx + 1}</span>
                  <Flag name={team} size={13} />
                  <span className="text-[10px] font-semibold truncate max-w-[48px]">{team}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {/* Column headers */}
      <div className="grid text-[10px] text-[var(--muted-color)] font-mono mb-0.5"
           style={{ gridTemplateColumns: "20px 1fr 16px 16px 16px 20px" }}>
        <span />
        <span />
        <span className="text-center">מ׳</span>
        <span className="text-center">נ׳</span>
        <span className="text-center">±</span>
        <span className="text-center">נק׳</span>
      </div>

      {standings.map((team, i) => {
        const gd = team.gf - team.ga;
        let bgColor, textColor, badge = null;
        if (i === 0 || i === 1) {
          bgColor = i === 0 ? "rgba(67,209,122,.22)" : "rgba(92,200,255,.20)";
          textColor = i === 0 ? "var(--green)" : "var(--blue)";
        } else if (i === 2) {
          const qualifies = best3rdSet.has(team.name);
          bgColor = qualifies ? "rgba(245,197,66,.18)" : "rgba(255,107,94,.12)";
          textColor = qualifies ? "var(--gold)" : "var(--red)";
          badge = qualifies
            ? <span style={{ fontSize: 8, color: "var(--gold)" }}>✓</span>
            : <span style={{ fontSize: 8, color: "var(--red)" }}>✗</span>;
        } else {
          bgColor = "rgba(255,255,255,.06)";
          textColor = "var(--muted-color)";
        }

        return (
          <div key={team.name}
               className="grid items-center py-1.5"
               style={{
                 gridTemplateColumns: "20px 1fr 16px 16px 16px 20px",
                 borderTop: i > 0 ? "1px solid var(--line)" : "none",
               }}>
            <span className="font-mono font-bold text-[11px] w-[18px] h-[18px] leading-[18px] text-center rounded flex-none"
                  style={{ background: bgColor, color: textColor }}>
              {i + 1}
            </span>
            <span className="font-medium text-[12px] flex items-center gap-1 min-w-0">
              <Flag name={team.name} size={13} />
              <span className="truncate">{team.name}</span>
              {badge}
            </span>
            <span className="font-mono text-[10px] text-[var(--muted-color)] text-center">{team.played}</span>
            <span className="font-mono text-[10px] text-[var(--muted-color)] text-center">{team.w}</span>
            <span className={`font-mono text-[10px] text-center ${gd > 0 ? "text-[var(--green)]" : gd < 0 ? "text-[var(--red)]" : "text-[var(--muted-color)]"}`}>
              {gd > 0 ? `+${gd}` : gd}
            </span>
            <span className="font-mono font-bold text-[12px] text-center" style={{ color: textColor }}>
              {team.pts}
            </span>
          </div>
        );
      })}
    </div>
  );
}