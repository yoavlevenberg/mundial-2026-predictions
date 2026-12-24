import { useState, useEffect, useCallback, useMemo } from "react";
import { db } from "@/lib/dataStore";
import { participantPredictions, participantScorers, myTeamsRaw } from "@/data/extraData";
import { computeLeaderboard, loadScoringState, emptyBonusContext } from "@/lib/scoringContext";
import { matchesData } from "@/data/matchesData";
import MatchCard from "@/components/mundial/MatchCard";

const HEX_CLIP = "polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)";

const LIVE_DURATION_MS = 3.5 * 60 * 60 * 1000; // covers 90min + extra time + penalties (210min)
const participants = Object.keys(participantPredictions);
const BAR_COLORS = ["#f5c542","#43d17a","#5cc8ff","#ff6b5e","#b39ddb","#80cbc4","#ffb74d","#f48fb1","#a5d6a7","#90caf9","#ffe082","#ce93d8","#80deea","#ef9a9a","#bcaaa4","#fff176","#c5e1a5","#b0bec5","#ff8a65","#e6ee9c"];

function buildLeaderboardLocal(scores, bonusContext) {
  return computeLeaderboard(scores, bonusContext);
}

// Returns { liveMatches: [...], nextMatch: {...} | null }
function getLiveAndNextMatches(matchResults) {
  const now = new Date();
  const liveMatches = [];
  let nextMatch = null;

  for (const match of matchesData) {
    if (!match.time) continue; // skip knockout matches without time
    const [day, month] = match.date.split("/").map(Number);
    const [hours, minutes] = match.time.split(":").map(Number);
    const d = new Date(2026, month - 1, day, hours, minutes, 0);
    const matchId = parseInt(match.num, 10);
    const dbResult = matchResults?.[matchId];

    if (dbResult?.status === "FINISHED") continue;

    const isLiveByTime = now - d < LIVE_DURATION_MS;
    const isDbLive = dbResult?.status === "IN_PLAY" || dbResult?.status === "PAUSED";

    if (d <= now && (isDbLive || (isLiveByTime && dbResult?.status !== "FINISHED"))) {
      liveMatches.push({ match, date: d, isLive: true });
    } else if (!nextMatch && d > now) {
      nextMatch = { match, date: d, isLive: false };
    }
  }

  return { liveMatches, nextMatch };
}

export default function PersonalDashboard({ name, onTabChange }) {
  const [scores, setScores] = useState({});
  const [bonusContext, setBonusContext] = useState(null);
  const [matchResults, setMatchResults] = useState({});
  const [now, setNow] = useState(() => new Date());
  const [showScorerPicker, setShowScorerPicker] = useState(false);
  const [profileAvatar, setProfileAvatar] = useState(() => localStorage.getItem(`mundial_avatar_${name}`) || null);

  const handleSelectAvatar = (scorerKey) => {
    setProfileAvatar(scorerKey);
    const key = `mundial_avatar_${name}`;
    if (scorerKey) {
      localStorage.setItem(key, scorerKey);
    } else {
      localStorage.removeItem(key);
    }
    // Dispatch storage event so other components (same tab) update immediately
    window.dispatchEvent(new StorageEvent("storage", { key, newValue: scorerKey || null }));
  };

  const idx = participants.indexOf(name);
  const avatarColor = BAR_COLORS[idx >= 0 ? idx % BAR_COLORS.length : 0];

  const loadData = useCallback(async () => {
    try {
      const state = await loadScoringState();
      const matchMap = {};
      state.results.forEach((r) => { matchMap[r.match_id] = r; });
      setScores(state.scores);
      setMatchResults(matchMap);
      setBonusContext(state.context);
    } catch (err) {
      console.error("Failed to load PersonalDashboard data:", err);
      // Set empty state to allow dashboard to still render
      setScores({});
      setMatchResults({});
      setBonusContext(emptyBonusContext());
    }
  }, []);

  useEffect(() => {
    loadData();
    const u1 = db.entities.MatchResult.subscribe(() => loadData());
    const u2 = db.entities.BonusData.subscribe(() => loadData());
    return () => { u1(); u2(); };
  }, [loadData]);

  // Tick every second
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const leaderboard = useMemo(() => buildLeaderboardLocal(scores, bonusContext), [scores, bonusContext]);

  const { liveMatches, nextMatch: nextMatchInfo } = useMemo(() => getLiveAndNextMatches(matchResults), [matchResults, now]);  

  const countdown = useMemo(() => {
    if (!nextMatchInfo || liveMatches.length > 0) return null;
    const diff = nextMatchInfo.date - now;
    if (diff <= 0) return null;
    return {
      d: Math.floor(diff / 86400000),
      h: Math.floor((diff % 86400000) / 3600000),
      m: Math.floor((diff % 3600000) / 60000),
      s: Math.floor((diff % 60000) / 1000),
    };
  }, [nextMatchInfo, liveMatches, now]);

  if (!name) return null;

  const myRank = leaderboard.findIndex((p) => p.name === name);
  const myData = leaderboard[myRank] || { total: 0, matchPts: 0, bonusTotal: 0, exact: 0, streak: 0 };

  const scorerInfo = participantScorers[name];
  const teamFirst = myTeamsRaw.first[idx] || null;
  const teamSecond = myTeamsRaw.second[idx] || null;

  const pad = (n) => String(n).padStart(2, "0");

  const rankLabel = myRank === 0 ? "🥇" : myRank === 1 ? "🥈" : myRank === 2 ? "🥉" : `#${myRank + 1}`;
  const rankColor = myRank === 0 ? "var(--gold)" : myRank === 1 ? "#cfd8dc" : myRank === 2 ? "#e0a878" : "var(--txt)";

  return (
    <div dir="rtl" className="flex flex-col gap-4 pb-6">


      {/* סטטיסטיקות אישיות */}
      {(() => {
        const finishedCount = Object.values(matchResults).filter(r => r.status === "FINISHED").length;
        const totalMatches = 104;
        return (
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-[14px] p-3.5 border flex flex-col items-center gap-1 backdrop-blur-lg"
             style={{ background: "var(--panel)", borderColor: "var(--border-color)" }}>
          <span className="text-[24px] font-black" style={{ color: rankColor }}>{rankLabel}</span>
          <span className="text-[10px] text-[var(--muted-color)] font-semibold">מיקום</span>
        </div>
        <div className="rounded-[14px] p-3.5 border flex flex-col items-center gap-1 backdrop-blur-lg"
             style={{ background: "var(--panel)", borderColor: "var(--border-color)" }}>
          <span className="text-[24px] font-black font-mono" style={{ color: "var(--gold)" }}>
            {finishedCount}<span className="text-[14px] font-bold" style={{ color: "var(--muted-color)" }}>/{totalMatches}</span>
          </span>
          <span className="text-[10px] text-[var(--muted-color)] font-semibold">מחזור</span>
        </div>
        <div className="rounded-[14px] p-3.5 border flex flex-col items-center gap-1 backdrop-blur-lg"
             style={{ background: "var(--panel)", borderColor: "var(--border-color)" }}>
          <span className="text-[24px] font-black font-mono"
                style={{ color: myData.streak >= 3 ? "var(--red)" : "var(--txt)" }}>
            {myData.streak >= 3 ? `🔥${myData.streak}` : myData.streak}
          </span>
          <span className="text-[10px] text-[var(--muted-color)] font-semibold">רצף</span>
        </div>
      </div>
        );
      })()}

      {/* משחקים לייב */}
      {liveMatches.length > 0 && (
        <div className="flex flex-col gap-3">
          <div className="rounded-[14px] px-4 py-2.5 border flex items-center justify-between"
               style={{ background: "rgba(220,0,0,.12)", borderColor: "rgba(220,0,0,.5)", boxShadow: "0 0 20px rgba(220,0,0,.15)" }}>
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full animate-pulse flex-none" style={{ background: "#ff3333" }} />
              <span className="text-[13px] font-black" style={{ color: "#ff4444" }}>
                🔴 LIVE · {liveMatches.length > 1 ? `${liveMatches.length} משחקים חיים!` : "משחק חי כרגע!"}
              </span>
            </div>
          </div>
          {liveMatches.map(({ match }) => (
            <MatchCard
              key={match.num}
              match={match}
              result={matchResults[parseInt(match.num, 10)]}
              userPrediction={participantPredictions[name]?.[parseInt(match.num, 10)]}
              defaultOpen={true}
              identity={name}
              leaderboard={leaderboard}
            />
          ))}
        </div>
      )}

      {/* ספירה לאחור + כרטיס משחק הבא */}
      {liveMatches.length === 0 && nextMatchInfo && (
        <div>
          {countdown && (
            <div className="rounded-[14px] p-4 border mb-3"
                 style={{ background: "var(--panel)", borderColor: "var(--border-color)" }}>
              <p className="text-[11px] font-mono text-center mb-3" style={{ color: "var(--muted-color)" }}>⏱️ המשחק הבא מתחיל בעוד</p>
              <div className="grid grid-cols-4 gap-2">
                {[
                   { val: countdown.s, label: "שנייה", color: "var(--red)" },
                   { val: countdown.m, label: "דקה", color: "var(--blue)" },
                   { val: countdown.h, label: "שעה", color: "var(--green)" },
                   { val: countdown.d, label: "יום", color: "var(--gold)" },
                 ].map(({ val, label, color }) => (
                  <div key={label} className="rounded-[10px] py-3 flex flex-col items-center border"
                       style={{ background: `${color}14`, borderColor: `${color}44` }}>
                    <span className="text-[22px] font-black font-mono" style={{ color }}>{pad(val)}</span>
                    <span className="text-[9px] font-semibold mt-0.5" style={{ color: "var(--muted-color)" }}>{label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <MatchCard
            match={nextMatchInfo.match}
            result={matchResults[parseInt(nextMatchInfo.match.num, 10)]}
            userPrediction={participantPredictions[name]?.[parseInt(nextMatchInfo.match.num, 10)]}
            defaultOpen={true}
            identity={name}
            leaderboard={leaderboard}
          />
        </div>
      )}

      {/* 3 משחקים הבאים */}
      <NextMatchesList
        name={name}
        matchResults={matchResults}
        excludeNums={[
          ...liveMatches.map(({ match }) => match.num),
          ...(liveMatches.length === 0 && nextMatchInfo ? [nextMatchInfo.match.num] : []),
        ]}
        leaderboard={leaderboard}
      />
    </div>
  );
}

function NextMatchesList({ name, matchResults, excludeNums = [], leaderboard }) {
  const now = useMemo(() => new Date(), [matchResults]); // update when results change
  const upcoming = [];
  for (const m of matchesData) {
    if (excludeNums.includes(m.num)) continue; // skip matches already shown above
    if (!m.time) continue; // skip knockout matches without time
    const [day, month] = m.date.split("/").map(Number);
    const [hours, minutes] = m.time.split(":").map(Number);
    const d = new Date(2026, month - 1, day, hours, minutes, 0);
    const dbResult = matchResults?.[parseInt(m.num, 10)];
    if (dbResult?.status === "FINISHED") continue; // skip finished matches
    const isLiveByTime = now - d < LIVE_DURATION_MS;
    const isStale = !isLiveByTime && (dbResult?.status === "IN_PLAY" || dbResult?.status === "PAUSED");
    if (isStale) continue; // skip matches stuck in live state but started >4h ago
    if (d > now || (isLiveByTime && (dbResult?.status === "IN_PLAY" || dbResult?.status === "PAUSED"))) {
      upcoming.push({ match: m, date: d });
    }
    if (upcoming.length === 3) break;
  }
  if (upcoming.length === 0) return null;
  return (
    <div>
      <p className="font-bold text-[13px] mb-2.5" style={{ color: "var(--muted-color)" }}>⏭️ המשחקים הבאים</p>
      <div className="flex flex-col gap-2.5">
        {upcoming.map(({ match }) => (
          <MatchCard
            key={match.num}
            match={match}
            result={matchResults[parseInt(match.num, 10)]}
            userPrediction={participantPredictions[name]?.[parseInt(match.num, 10)]}
            identity={name}
            leaderboard={leaderboard}
          />
        ))}
      </div>
    </div>
  );
}