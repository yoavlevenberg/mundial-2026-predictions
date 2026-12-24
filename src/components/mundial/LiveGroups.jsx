import { useState, useEffect, useCallback } from "react";
import { db } from "@/lib/dataStore";
import { leaderboardMatches } from "@/data/extraData";
import { GROUP_TEAMS, calcGroupStandings, getBest3rdPlaceQualifiers } from "@/lib/groupsLogic";
import { participantBonusData } from "@/data/bonusData";
import Flag from "@/components/mundial/Flag";

// Returns true if all 6 group-stage matches for these teams are FINISHED
function isGroupFinished(groupTeams, statusMap) {
  const groupMatchIds = leaderboardMatches
    .filter((m) => groupTeams.includes(m.home) && groupTeams.includes(m.away))
    .map((m) => m.id);
  return groupMatchIds.length === 6 && groupMatchIds.every((id) => statusMap[id] === "FINISHED");
}

const posColors = [
  { bg: "rgba(67,209,122,.22)", color: "var(--green)" },
  { bg: "rgba(92,200,255,.20)", color: "var(--blue)" },
  { bg: "rgba(245,197,66,.18)", color: "var(--gold)" },
  { bg: "rgba(255,255,255,.06)", color: "var(--muted-color)" },
];

function MyGroupRanking({ groupLabel, identity, onClose }) {
  const ranking = participantBonusData[identity]?.groupRankings?.[groupLabel];
  if (!ranking) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-3"
         style={{ background: "rgba(0,0,0,.7)", backdropFilter: "blur(4px)" }}
         onClick={onClose}>
      <div className="w-full max-w-xs rounded-[18px] border overflow-hidden"
           style={{ background: "var(--panel-solid)", borderColor: "var(--border-color)" }}
           onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b"
             style={{ borderColor: "var(--border-color)" }}>
          <span className="font-black text-[14px]" style={{ color: "var(--gold)" }}>
            הסדר שלי · {groupLabel}
          </span>
          <button onClick={onClose}
                  className="text-[18px] w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/10"
                  style={{ color: "var(--muted-color)" }}>✕</button>
        </div>
        <div className="px-4 py-3 flex flex-col gap-2">
          {ranking.map((team, idx) => {
            const pc = posColors[idx] || posColors[3];
            return (
              <div key={idx} className="flex items-center gap-3 py-1.5 px-2 rounded-[10px]"
                   style={{ background: pc.bg }}>
                <span className="font-mono font-bold text-[14px] w-6 h-6 leading-6 text-center rounded"
                      style={{ background: "rgba(0,0,0,.2)", color: pc.color }}>
                  {idx + 1}
                </span>
                <Flag name={team} size={18} />
                <span className="font-semibold text-[13px]">{team}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function LiveGroups({ identity }) {
  const [scoresMap, setScoresMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [hasResults, setHasResults] = useState(false);
  const [openRankingGroup, setOpenRankingGroup] = useState(null);

  const [statusMap, setStatusMap] = useState({});

  const loadScores = useCallback(async () => {
    const results = await db.entities.MatchResult.list(null, 500);
    const map = {};
    const smap = {};
    leaderboardMatches.forEach((m) => { map[m.id] = ["", ""]; });
    results.forEach((r) => {
      map[r.match_id] = [String(r.home_score), String(r.away_score)];
      if (r.status) smap[r.match_id] = r.status;
    });
    setScoresMap(map);
    setStatusMap(smap);
    setHasResults(results.length > 0);
  }, []);

  useEffect(() => {
    setLoading(true);
    loadScores().finally(() => setLoading(false));
    const unsub = db.entities.MatchResult.subscribe(() => loadScores());
    return () => unsub();
  }, [loadScores]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-[var(--muted-color)]">
        <span className="font-mono text-sm">טוען תוצאות...</span>
      </div>
    );
  }

  if (!hasResults) {
    return (
      <div className="rounded-[14px] p-6 text-center backdrop-blur-lg border"
           style={{ background: "var(--panel)", borderColor: "var(--border-color)" }}>
        <div className="text-3xl mb-2">⏳</div>
        <p className="text-[var(--muted-color)] text-sm">ממתין להזנת תוצאות ראשונות...</p>
        <p className="text-[var(--muted-color)] text-xs mt-1">הדירוג יתעדכן אוטומטית לאחר הזנת תוצאות בטאב "עדכון תוצאות"</p>
      </div>
    );
  }

  const best3rdSet = getBest3rdPlaceQualifiers(scoresMap);

  return (
    <div>
      {/* Legend */}
      <div className="flex flex-wrap gap-2 mb-3 text-[11px]">
        <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border"
              style={{ background: "rgba(67,209,122,.12)", borderColor: "rgba(67,209,122,.3)", color: "var(--green)" }}>
          <span className="w-2 h-2 rounded-sm inline-block" style={{ background: "var(--green)" }} />
          {" "}מקום 1–2 · עולה בוודאות
        </span>
        <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border"
              style={{ background: "rgba(245,197,66,.12)", borderColor: "rgba(245,197,66,.3)", color: "var(--gold)" }}>
          <span className="w-2 h-2 rounded-sm inline-block" style={{ background: "var(--gold)" }} />
          {" "}מקום 3 · עולה (8 הטובים כרגע)
        </span>
        <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border"
              style={{ background: "rgba(255,107,94,.10)", borderColor: "rgba(255,107,94,.3)", color: "var(--red)" }}>
          <span className="w-2 h-2 rounded-sm inline-block" style={{ background: "var(--red)" }} />
          {" "}מקום 3 · לא עולה כרגע
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {Object.entries(GROUP_TEAMS).map(([groupLabel, teams]) => {
          const standings = calcGroupStandings(teams, scoresMap);
          const playedAny = standings.some((t) => t.played > 0);
          const groupDone = isGroupFinished(teams, statusMap);

          return (
            <div key={groupLabel}
                 className="rounded-[14px] p-3 px-3.5 backdrop-blur-lg border"
                 style={{
                   background: "var(--panel)",
                   borderColor: "var(--border-color)",
                   borderTop: `3px solid ${groupDone ? "var(--muted-color)" : "var(--green)"}`,
                   boxShadow: "0 4px 18px rgba(0,0,0,.16)",
                 }}>
              {/* Header */}
              <div className="flex items-center justify-between mb-2 pb-2"
                   style={{ borderBottom: "1px solid var(--border-color)" }}>
                <span className="font-black text-base">{groupLabel}</span>
                <div className="flex items-center gap-1.5">
                  {groupDone ? (
                    <span className="font-mono text-[9px] px-1.5 py-0.5 rounded"
                          style={{ background: "rgba(255,255,255,.08)", color: "var(--muted-color)" }}>
                      ✓ הסתיים
                    </span>
                  ) : playedAny && (
                    <span className="font-mono text-[9px] px-1.5 py-0.5 rounded"
                          style={{ background: "rgba(67,209,122,.15)", color: "var(--green)" }}>
                      ● LIVE
                    </span>
                  )}
                  {identity && participantBonusData[identity]?.groupRankings?.[groupLabel] && (
                    <button
                      onClick={() => setOpenRankingGroup(groupLabel)}
                      className="font-mono text-[9px] px-1.5 py-0.5 rounded border transition-colors"
                      style={{ background: "rgba(245,197,66,.1)", borderColor: "rgba(245,197,66,.35)", color: "var(--gold)" }}
                    >
                      הסדר שלי
                    </button>
                  )}
                </div>
              </div>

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

              {/* Team rows */}
              {standings.map((team, i) => {
                const gd = team.gf - team.ga;

                // Determine qualification status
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
                    <span className="font-mono font-bold text-[12px] text-center"
                          style={{ color: textColor }}>
                      {team.pts}
                    </span>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {openRankingGroup && identity && (
        <MyGroupRanking
          groupLabel={openRankingGroup}
          identity={identity}
          onClose={() => setOpenRankingGroup(null)}
        />
      )}

      {/* הניחושים שלי - עולות ממקום שלישי */}
      {identity && participantBonusData[identity]?.third32?.length > 0 && (
        <MyThird32Section identity={identity} best3rdSet={best3rdSet} />
      )}
    </div>
  );
}

const ACTUAL_QUALIFIED = new Set(["קונגו","שוודיה","גאנה","אקוודור","בוסניה","פרגוואי","סנגל","אלג'יריה"]);

function MyThird32Section({ identity, best3rdSet }) {
  const predicted = participantBonusData[identity]?.third32 || [];

  return (
    <div className="mt-4 rounded-[14px] p-4 border backdrop-blur-lg"
         style={{ background: "var(--panel)", borderColor: "var(--border-color)", borderTop: "3px solid var(--gold)" }}>
      <p className="font-black text-[14px] mb-3" style={{ color: "var(--gold)" }}>
        🥉 הניחושים שלי · עולות ממקום שלישי
      </p>
      <div className="grid grid-cols-2 gap-2">
        {predicted.map((team, idx) => {
          const hit = ACTUAL_QUALIFIED.has(team);
          return (
            <div key={idx}
                 className="flex items-center gap-2 py-2 px-2.5 rounded-[10px]"
                 style={{ background: hit ? "rgba(67,209,122,.18)" : "rgba(255,107,94,.12)" }}>
              <span className="font-mono font-bold text-[12px] w-5 h-5 leading-5 text-center rounded flex-none"
                    style={{ background: "rgba(0,0,0,.2)", color: hit ? "var(--green)" : "var(--red)" }}>
                {idx + 1}
              </span>
              <Flag name={team} size={15} />
              <span className="font-semibold text-[12px] truncate flex-1">{team}</span>
              <span className="text-[11px] flex-none">{hit ? "✓" : "✗"}</span>
            </div>
          );
        })}
      </div>
      <p className="text-[10px] font-mono mt-2.5" style={{ color: "var(--muted-color)" }}>
        ✓ = עלתה בפועל · ✗ = לא עלתה ·{" "}
        {predicted.filter(t => ACTUAL_QUALIFIED.has(t)).length}/8 ניחושים נכונים
      </p>
    </div>
  );
}