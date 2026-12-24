import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Flag from "@/components/mundial/Flag";
import { GROUP_TEAMS } from "@/lib/groupsLogic";
import { participantBonusData } from "@/data/bonusData";
import MatchGroupTable from "@/components/mundial/MatchGroupTable";
import MyGroupOrderCard from "@/components/mundial/MyGroupOrderCard";
import ScoreVotersModal from "@/components/mundial/ScoreVotersModal";
import { participantPredictions } from "@/data/extraData";

function getGroupLabel(teamName) {
  const entry = Object.entries(GROUP_TEAMS).find(([, teams]) => teams.includes(teamName));
  return entry ? entry[0] : null;
}

const strengthBorder = {
  strong: "var(--green)",
  mid: "var(--blue)",
  weak: "var(--gold)",
  split: "var(--red)",
};

const barColor = {
  win: "linear-gradient(90deg, var(--green), #2fa860)",
  loss: "linear-gradient(90deg, var(--blue), #3a9fd6)",
  draw: "linear-gradient(90deg, var(--muted-color), #6a8f7c)",
};

const MAX_MATCH_DURATION_MS = 3 * 60 * 60 * 1000; // 3 hours max for any match

function isMatchStale(match) {
  if (!match.date || !match.time) return false;
  const [day, month] = match.date.split("/").map(Number);
  const [hours, minutes] = match.time.split(":").map(Number);
  const kickoff = new Date(2026, month - 1, day, hours, minutes, 0);
  return Date.now() - kickoff.getTime() > MAX_MATCH_DURATION_MS;
}

export default function MatchCard({ match, result, userPrediction, defaultOpen = false, identity, leaderboard = [] }) {
  const [open, setOpen] = useState(defaultOpen);
  const [showDist, setShowDist] = useState(false);
  const [showTop10, setShowTop10] = useState(false);
  const [showGroup, setShowGroup] = useState(false);
  const [showMyOrder, setShowMyOrder] = useState(false);
  const [votersModal, setVotersModal] = useState(null); // { score, voters }
  const groupLabel = getGroupLabel(match.home);
  const matchNum = parseInt(match.num, 10);
  const isKnockout = matchNum >= 73; // Matches 73+ are knockout stage
  const hasMyOrder = !isKnockout && !!(groupLabel && identity && participantBonusData[identity]?.groupRankings?.[groupLabel]);
  const stale = isMatchStale(match);
  const maxCount = Math.max(...match.scores.map((s) => s.count));
  const homePct = ((match.homeVotes / match.total) * 100).toFixed(1);
  const drawPct = ((match.drawVotes / match.total) * 100).toFixed(1);
  const awayPct = ((match.awayVotes / match.total) * 100).toFixed(1);

  const accentColor = strengthBorder[match.strength] || "var(--border-color)";

  // Build a map of score -> voters (with rank from leaderboard)
  const rankMap = {};
  leaderboard.forEach((p, i) => { rankMap[p.name] = { rank: i + 1, total: p.total }; });

  function getVotersForScore(scoreStr) {
    const matchId = parseInt(match.num, 10);
    return Object.entries(participantPredictions)
      .filter(([, preds]) => {
        const pred = preds[matchId];
        return pred && `${pred[0]}-${pred[1]}` === scoreStr;
      })
      .map(([name]) => ({ name, ...( rankMap[name] || { rank: 999, total: 0 }) }))
      .sort((a, b) => a.rank - b.rank);
  }

  return (
    <article
      id={`match-${match.num}`}
      data-match-num={match.num}
      className="rounded-[16px] overflow-hidden transition-all duration-200"
      style={{
        background: "rgba(8,8,8,.88)",
        border: open ? `1.5px solid rgba(57,255,20,.4)` : `1px solid rgba(57,255,20,.15)`,
        borderInlineStart: `3px solid ${accentColor}`,
        backdropFilter: "blur(16px)",
        boxShadow: open
          ? `0 0 30px rgba(57,255,20,.12), 0 6px 28px rgba(0,0,0,.5)`
          : "0 2px 14px rgba(0,0,0,.4)",
      }}
    >
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full bg-transparent border-none cursor-pointer text-inherit font-inherit text-right p-3.5 select-none active:bg-white/[.04]"
      >
        {/* Header row */}
        <div className="flex items-center gap-2 mb-2.5 flex-wrap">
          {/* Match number badge */}
          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-[5px] flex-none"
                style={{ background: "rgba(255,255,255,.08)", color: "var(--gold-d)" }}>
            #{match.num}
          </span>
          <span className="font-mono text-[10px] text-[var(--muted-color)] tracking-wider">{match.date}</span>
          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-[5px] flex-none"
                style={{ background: "rgba(92,200,255,.1)", color: "var(--blue)" }}>
            🕐 {match.time}
          </span>
          {userPrediction && (
            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-[5px] flex-none"
                  style={{ background: "rgba(245,197,66,.12)", color: "var(--gold)", border: "1px solid rgba(245,197,66,.3)" }}>
              🎯 <span dir="ltr">{userPrediction[1]} : {userPrediction[0]}</span>
            </span>
          )}
          {result?.status === "IN_PLAY" && !stale && (
            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-[5px] flex-none animate-pulse"
                  style={{ background: "rgba(220,0,0,.18)", color: "#ff4444", border: "1px solid rgba(220,0,0,.5)" }}>
              🔴 חי
            </span>
          )}
          {result?.status === "PAUSED" && !stale && (
            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-[5px] flex-none"
                  style={{ background: "rgba(245,197,66,.12)", color: "var(--gold)", border: "1px solid rgba(245,197,66,.4)" }}>
              ⏸ מחצית
            </span>
          )}
          {(result?.status === "IN_PLAY" || result?.status === "PAUSED") && stale && (
            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-[5px] flex-none"
                  style={{ background: "rgba(100,100,100,.15)", color: "rgba(200,200,200,.7)", border: "1px solid rgba(150,150,150,.3)" }}>
              ✓ הסתיים
            </span>
          )}
          {result?.status === "FINISHED" && (
            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-[5px] flex-none"
                  style={{ background: "rgba(100,100,100,.15)", color: "rgba(200,200,200,.7)", border: "1px solid rgba(150,150,150,.3)" }}>
              ✓ הסתיים
            </span>
          )}
          {/* Strength dot */}
          <span className="w-1.5 h-1.5 rounded-full flex-none ml-auto"
                style={{ background: accentColor, boxShadow: `0 0 6px ${accentColor}` }} />
        </div>

        {/* Teams */}
        <div className="flex items-center justify-between gap-2 mb-3">
          {/* Home */}
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <Flag name={match.home} size={20} />
            <span className="font-extrabold truncate" style={{ fontSize: "clamp(12px,3.2vw,15px)" }}>
              {match.home}
            </span>
          </div>
          {/* Score / VS */}
          {result ? (
            <div className="flex flex-col items-center gap-0.5">
              <span dir="ltr" className="font-mono font-black text-[16px] flex-none px-2.5 py-0.5 rounded-lg border"
                    style={{ color: "#39ff14", background: "rgba(57,255,20,.1)", borderColor: "rgba(57,255,20,.4)", boxShadow: "0 0 12px rgba(57,255,20,.2)", textShadow: "0 0 10px rgba(57,255,20,.7)" }}>
                {result.away_score} : {result.home_score}
              </span>
              {result.fullTime_away_score != null && (result.fullTime_away_score !== result.away_score || result.fullTime_home_score !== result.home_score) && (
                <span dir="ltr" className="font-mono text-[10px] px-1.5 py-0.5 rounded"
                      style={{ color: "rgba(200,200,200,.6)", background: "rgba(100,100,100,.15)", border: "1px solid rgba(150,150,150,.25)" }}>
                  סופית: {result.fullTime_home_score} : {result.fullTime_away_score}
                </span>
              )}
              {result.match_duration === "PENALTY_SHOOTOUT" && result.pen_home_score != null && (
                <span dir="ltr" className="font-mono text-[10px] px-1.5 py-0.5 rounded"
                      style={{ color: "rgba(245,197,66,.8)", background: "rgba(245,197,66,.1)", border: "1px solid rgba(245,197,66,.3)" }}>
                  פנדלים: {result.pen_home_score} : {result.pen_away_score}
                </span>
              )}
            </div>
          ) : (
            <span className="font-mono font-black text-[11px] flex-none px-2 py-0.5 rounded"
                  style={{ color: "rgba(124,58,237,.8)", background: "rgba(124,58,237,.08)", border: "1px solid rgba(124,58,237,.3)" }}>VS</span>
          )}
          {/* Away */}
          <div className="flex items-center gap-1.5 min-w-0 flex-1 justify-end">
            <span className="font-extrabold truncate text-right" style={{ fontSize: "clamp(12px,3.2vw,15px)" }}>
              {match.away}
            </span>
            <Flag name={match.away} size={20} />
          </div>
        </div>

        {/* 1X2 bar */}
        <div className="flex w-full h-[8px] rounded-full overflow-hidden mb-1.5" style={{ background: "rgba(0,0,0,.3)" }}>
          <div className="h-full transition-all duration-500" style={{ width: `${homePct}%`, background: "var(--green)" }} />
          <div className="h-full transition-all duration-500" style={{ width: `${drawPct}%`, background: "rgba(143,182,160,.6)" }} />
          <div className="h-full transition-all duration-500" style={{ width: `${awayPct}%`, background: "var(--blue)" }} />
        </div>

        {/* Labels */}
        <div className="flex justify-between text-[10.5px] items-center">
          <span className="flex items-center gap-1" style={{ color: "var(--green)" }}>
            <b className="font-mono">{homePct}%</b>
            <span className="text-[9px] opacity-70">({match.homeVotes})</span>
          </span>
          <span className="flex items-center gap-1" style={{ color: "var(--muted-color)" }}>
            <b className="font-mono">{drawPct}%</b>
            <span className="text-[9px] opacity-70">תיקו</span>
          </span>
          <span className="flex items-center gap-1" style={{ color: "var(--blue)" }}>
            <span className="text-[9px] opacity-70">({match.awayVotes})</span>
            <b className="font-mono">{awayPct}%</b>
          </span>
        </div>

        {/* Personal prediction vs community mini chart */}
        {userPrediction && (() => {
          const myH = Number(userPrediction[0]);
          const myA = Number(userPrediction[1]);
          const myOutcome = myH > myA ? "home" : myH < myA ? "away" : "draw";
          const homePctN = (match.homeVotes / match.total) * 100;
          const drawPctN = (match.drawVotes / match.total) * 100;
          const awayPctN = (match.awayVotes / match.total) * 100;
          const withMajority =
            (myOutcome === "home" && match.homeVotes >= match.drawVotes && match.homeVotes >= match.awayVotes) ||
            (myOutcome === "draw" && match.drawVotes >= match.homeVotes && match.drawVotes >= match.awayVotes) ||
            (myOutcome === "away" && match.awayVotes >= match.homeVotes && match.awayVotes >= match.drawVotes);

          return (
            <div className="mt-2.5 rounded-[10px] px-3 py-2 flex items-center gap-3"
                 style={{ background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.08)" }}>
              {/* Stacked bar */}
              <div className="flex-1 flex flex-col gap-1">
                <div className="flex w-full h-[10px] rounded-full overflow-hidden" style={{ background: "rgba(0,0,0,.3)" }}>
                  <div className="h-full transition-all duration-500 relative"
                       style={{ width: `${homePctN}%`, background: myOutcome === "home" ? "var(--gold)" : "var(--green)", opacity: myOutcome === "home" ? 1 : 0.5 }}>
                    {myOutcome === "home" && <span className="absolute right-0.5 top-[-1px] text-[8px]">🎯</span>}
                  </div>
                  <div className="h-full transition-all duration-500 relative"
                       style={{ width: `${drawPctN}%`, background: myOutcome === "draw" ? "var(--gold)" : "rgba(143,182,160,.6)", opacity: myOutcome === "draw" ? 1 : 0.5 }}>
                    {myOutcome === "draw" && <span className="absolute right-0.5 top-[-1px] text-[8px]">🎯</span>}
                  </div>
                  <div className="h-full transition-all duration-500 relative"
                       style={{ width: `${awayPctN}%`, background: myOutcome === "away" ? "var(--gold)" : "var(--blue)", opacity: myOutcome === "away" ? 1 : 0.5 }}>
                    {myOutcome === "away" && <span className="absolute right-0.5 top-[-1px] text-[8px]">🎯</span>}
                  </div>
                </div>
                <div className="flex justify-between text-[9px] font-mono" style={{ color: "var(--muted-color)" }}>
                  <span style={{ color: myOutcome === "home" ? "var(--gold)" : undefined }}>{homePctN.toFixed(0)}%</span>
                  <span style={{ color: myOutcome === "draw" ? "var(--gold)" : undefined }}>{drawPctN.toFixed(0)}% תיקו</span>
                  <span style={{ color: myOutcome === "away" ? "var(--gold)" : undefined }}>{awayPctN.toFixed(0)}%</span>
                </div>
              </div>
              {/* Status pill */}
              <div className="flex-none text-[10px] font-bold px-2 py-1 rounded-[7px] text-center"
                   style={{
                     background: withMajority ? "rgba(67,209,122,.15)" : "rgba(255,107,94,.15)",
                     color: withMajority ? "#43d17a" : "#ff6b5e",
                     border: `1px solid ${withMajority ? "rgba(67,209,122,.35)" : "rgba(255,107,94,.35)"}`,
                     minWidth: 52,
                   }}>
                {withMajority ? "🤝 רוב" : "⚡ מיעוט"}
              </div>
            </div>
          );
        })()}

        {/* Expand arrow */}
        <div className="flex justify-center mt-2">
          <span className="text-[12px] transition-transform duration-200"
                style={{ display: "inline-block", transform: open ? "rotate(180deg)" : "none",
                         color: open ? "var(--gold)" : "var(--muted-color)" }}>
            ▾
          </span>
        </div>
      </button>

      {/* Expanded scores */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden"
          >
            {/* Distribution collapsible header */}
            <button type="button" onClick={() => setShowDist((v) => !v)}
                    className="w-full text-xs px-3.5 py-2.5 font-semibold flex items-center justify-between cursor-pointer"
                    style={{ borderTop: "1px solid rgba(255,255,255,.07)", color: "var(--gold)", background: "transparent", border: "none", borderTopStyle: "solid", borderTopWidth: 1, borderTopColor: "rgba(255,255,255,.07)" }}>
              <span className="flex items-center gap-2"><span>📊</span> התפלגות תוצאות · {match.total} ניחושים</span>
              <span className="text-[12px] transition-transform duration-200"
                    style={{ display: "inline-block", transform: showDist ? "rotate(180deg)" : "none" }}>▾</span>
            </button>
            {showDist && (
            <div className="px-3.5 pb-4 flex flex-col gap-1.5">
              {match.scores.map((s) => {
                const isUserPick = userPrediction && s.score === `${userPrediction[0]}-${userPrediction[1]}`;
                return (
                  <button
                    key={s.score}
                    type="button"
                    onClick={() => setVotersModal({ score: s.score, voters: getVotersForScore(s.score) })}
                    className="grid items-center gap-2 rounded-[8px] w-full text-right transition-all active:scale-[.98] hover:opacity-90 cursor-pointer"
                    style={{
                      gridTemplateColumns: "40px 1fr 62px",
                      background: isUserPick ? "rgba(245,197,66,.1)" : "rgba(255,255,255,.02)",
                      border: isUserPick ? "1px solid rgba(245,197,66,.4)" : "1px solid rgba(255,255,255,.05)",
                      padding: "4px 5px",
                    }}>
                    <span className="font-mono font-bold text-[13px] text-center" dir="ltr"
                          style={{ color: isUserPick ? "var(--gold)" : "inherit" }}>
                      {s.score.split("-").reverse().join("-")}
                    </span>
                    <div className="h-[16px] rounded-full overflow-hidden" style={{ background: "rgba(0,0,0,.3)" }}>
                      <div
                        className="h-full rounded-full min-w-[3px] transition-all duration-500"
                        style={{ width: `${(s.count / maxCount) * 100}%`, background: isUserPick ? "linear-gradient(90deg, var(--gold), var(--gold-d))" : barColor[s.type] }}
                      />
                    </div>
                    <span className="font-mono font-bold text-[12px] text-left flex items-center gap-0.5 whitespace-nowrap">
                      {isUserPick && <span className="text-[10px]">🎯</span>}{s.count}
                      <span className="text-[10px] font-normal" style={{ color: "var(--muted-color)" }}>
                        ({Math.round((s.count / 40) * 100)}%)
                      </span>
                      <span className="text-[9px] mr-1" style={{ color: "rgba(255,255,255,.2)" }}>👆</span>
                    </span>
                  </button>
                );
              })}
              <p className="text-[9px] text-center mt-1" style={{ color: "rgba(255,255,255,.18)" }}>לחץ על תוצאה לראות מי ניחש אותה</p>
            </div>
            )}

            {/* Top-10 distribution */}
            {(() => {
              const matchId = parseInt(match.num, 10);
              const top10 = leaderboard.slice(0, 10);
              if (top10.length === 0) return null;
              const counts = {};
              top10.forEach((p, idx) => {
                const pred = participantPredictions[p.name]?.[matchId];
                if (!pred) return;
                const k = `${pred[0]}-${pred[1]}`;
                (counts[k] = counts[k] || { count: 0, voters: [] });
                counts[k].count++;
                counts[k].voters.push({ name: p.name, rank: idx + 1, total: p.total });
              });
              const rows = Object.entries(counts).map(([score, v]) => ({ score, ...v }))
                .sort((a, b) => b.count - a.count);
              const totalT10 = rows.reduce((s, r) => s + r.count, 0);
              if (totalT10 === 0) return null;
              const maxT10 = Math.max(...rows.map((r) => r.count), 1);
              return (
                <>
                  <button type="button" onClick={() => setShowTop10((v) => !v)}
                          className="w-full text-xs px-3.5 py-2.5 font-semibold flex items-center justify-between cursor-pointer"
                          style={{ borderTop: "1px solid rgba(255,255,255,.07)", color: "#E8C46A", background: "transparent", border: "none", borderTopStyle: "solid", borderTopWidth: 1, borderTopColor: "rgba(255,255,255,.07)" }}>
                    <span className="flex items-center gap-2"><span>🏆</span> מה ניחשו עשרת המובילים</span>
                    <span className="text-[12px] transition-transform duration-200"
                          style={{ display: "inline-block", transform: showTop10 ? "rotate(180deg)" : "none" }}>▾</span>
                  </button>
                  {showTop10 && (
                    <div className="px-3.5 pb-4 flex flex-col gap-1.5">
                      {rows.map((r) => {
                        const isUserPick = userPrediction && r.score === `${userPrediction[0]}-${userPrediction[1]}`;
                        return (
                          <button key={r.score} type="button"
                               onClick={() => setVotersModal({ score: r.score, voters: r.voters, topOnly: true })}
                               className="grid items-center gap-2 rounded-[8px] w-full text-right transition-all active:scale-[.98] hover:opacity-90 cursor-pointer"
                               style={{ gridTemplateColumns: "40px 1fr 100px",
                                        background: isUserPick ? "rgba(245,197,66,.1)" : "rgba(255,255,255,.02)",
                                        border: isUserPick ? "1px solid rgba(245,197,66,.4)" : "1px solid rgba(255,255,255,.05)",
                                        padding: "4px 5px" }}>
                            <span className="font-mono font-bold text-[13px] text-center" dir="ltr"
                                  style={{ color: isUserPick ? "var(--gold)" : "inherit" }}>
                              {r.score.split("-").reverse().join("-")}
                            </span>
                            <div className="h-[16px] rounded-full overflow-hidden" style={{ background: "rgba(0,0,0,.3)" }}>
                              <div className="h-full rounded-full min-w-[3px] transition-all duration-500"
                                   style={{ width: `${(r.count / maxT10) * 100}%`, background: isUserPick ? "linear-gradient(90deg, var(--gold), var(--gold-d))" : "linear-gradient(90deg,#E8C46A,#b8923a)" }} />
                            </div>
                            <span className="font-mono font-bold text-[11px] text-left flex items-center gap-0.5 whitespace-nowrap">
                              {isUserPick && <span className="text-[10px]">🎯</span>}{r.count}/10
                              <span className="text-[9px] font-normal" style={{ color: "var(--muted-color)" }}>({Math.round((r.count / totalT10) * 100)}%)</span>
                              <span className="text-[9px] mr-1" style={{ color: "rgba(255,255,255,.2)" }}>👆</span>
                            </span>
                          </button>
                        );
                      })}
                      <p className="text-[9px] text-center mt-1" style={{ color: "rgba(255,255,255,.25)" }}>לחץ על תוצאה לראות מי מהעשירייה ניחש אותה</p>
                    </div>
                  )}
                </>
              );
            })()}

            {/* My group order collapsible */}
            {hasMyOrder && (
              <>
                <button type="button" onClick={() => setShowMyOrder((v) => !v)}
                        className="w-full text-xs px-3.5 py-2.5 font-semibold flex items-center justify-between cursor-pointer"
                        style={{ borderTop: "1px solid rgba(255,255,255,.07)", color: "var(--gold)", background: "transparent", border: "none", borderTopStyle: "solid", borderTopWidth: 1, borderTopColor: "rgba(255,255,255,.07)" }}>
                  <span className="flex items-center gap-2"><span>🏅</span> הסדר של הבית שלי</span>
                  <span className="text-[12px] transition-transform duration-200"
                        style={{ display: "inline-block", transform: showMyOrder ? "rotate(180deg)" : "none" }}>▾</span>
                </button>
                {showMyOrder && (
                  <div className="px-3.5 pb-4">
                    <MyGroupOrderCard groupLabel={groupLabel} identity={identity} />
                  </div>
                )}
              </>
            )}

            {/* Group collapsible header */}
            {groupLabel && !isKnockout && (
              <>
                <button type="button" onClick={() => setShowGroup((v) => !v)}
                        className="w-full text-xs px-3.5 py-2.5 font-semibold flex items-center justify-between cursor-pointer"
                        style={{ borderTop: "1px solid rgba(255,255,255,.07)", color: "var(--blue)", background: "transparent", border: "none", borderTopStyle: "solid", borderTopWidth: 1, borderTopColor: "rgba(255,255,255,.07)" }}>
                  <span className="flex items-center gap-2"><span>🏠</span> {groupLabel}</span>
                  <span className="text-[12px] transition-transform duration-200"
                        style={{ display: "inline-block", transform: showGroup ? "rotate(180deg)" : "none" }}>▾</span>
                </button>
                {showGroup && (
                  <div className="px-3.5 pb-4">
                    <MatchGroupTable groupLabel={groupLabel} identity={identity} />
                  </div>
                )}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Voters modal */}
      {votersModal && (
        <ScoreVotersModal
          score={votersModal.score}
          voters={votersModal.voters}
          home={match.home}
          away={match.away}
          onClose={() => setVotersModal(null)}
        />
      )}
    </article>
  );
}