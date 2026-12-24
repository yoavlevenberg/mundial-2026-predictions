import { useState, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { db } from "@/lib/dataStore";
import { participantPredictions, leaderboardMatches } from "@/data/extraData";
import { calcPoints } from "@/lib/scoring";
import { computeLeaderboard, loadScoringState } from "@/lib/scoringContext";
import Flag from "@/components/mundial/Flag";
import { TEAM_AVATARS } from "@/components/mundial/AvatarScorerPicker";
import { AvatarImg } from "@/components/mundial/SafeImg";
import { participantBonusData, TEAM_TIERS } from "@/data/bonusData";

// Find upcoming matches (no result yet) where myPrediction direction ≠ rivalPrediction direction
function findOvertakeOpportunities(myName, rivalName, scores) {
  if (!myName || !rivalName) return [];
  const myPreds = participantPredictions[myName] || {};
  const rivalPreds = participantPredictions[rivalName] || {};
  const results = [];

  leaderboardMatches.forEach((m) => {
    const actual = scores[m.id];
    const hasResult = actual && actual[0] !== "" && actual[1] !== "";
    if (hasResult) return; // skip finished matches

    const myPred = myPreds[m.id];
    const rivalPred = rivalPreds[m.id];
    if (!myPred || !rivalPred) return;

    const myDir = myPred[0] > myPred[1] ? 1 : myPred[0] < myPred[1] ? -1 : 0;
    const rivalDir = rivalPred[0] > rivalPred[1] ? 1 : rivalPred[0] < rivalPred[1] ? -1 : 0;

    if (myDir !== rivalDir) {
      results.push({ m, myPred, rivalPred });
    }
  });

  return results.slice(0, 1); // show only the next opportunity
}

const ALL_NAMES = Object.keys(participantPredictions);

function calcProfileData(name, scores) {
  const preds = participantPredictions[name] || {};
  let totalPts = 0, exact = 0, direction = 0, wrong = 0, played = 0;
  const matchDetails = [];

  leaderboardMatches.forEach((m) => {
    const pred = preds[m.id];
    if (!pred) return;
    const actual = scores[m.id];
    const pts = actual ? calcPoints(pred, actual) : null;
    if (pts !== null) {
      played++;
      totalPts += pts;
      if (pts >= 3) exact++;
      else if (pts === 2) direction++;
      else wrong++;
    }
    matchDetails.push({ m, pred, actual, pts });
  });

  return { totalPts, exact, direction, wrong, played, matchDetails };
}

function getDefaultTeamAvatar(name) {
  const data = participantBonusData[name];
  if (!data) return null;
  const t1 = data.myTeam1, t2 = data.myTeam2;
  if (t1 && TEAM_TIERS[t1] === "A") return t1;
  if (t2 && TEAM_TIERS[t2] === "A") return t2;
  return t1 || null;
}

const PT_CONFIG = {
  null: { bg: "rgba(255,255,255,.05)", color: "var(--muted-color)", border: "rgba(255,255,255,.08)", label: "—", emoji: "" },
  4:    { bg: "rgba(245,197,66,.18)",   color: "#f5c542",    border: "rgba(245,197,66,.45)",   label: "4",  emoji: "🏆" },
  3:    { bg: "rgba(67,209,122,.15)",   color: "#43d17a",    border: "rgba(67,209,122,.4)",    label: "3",  emoji: "✅" },
  2:    { bg: "rgba(92,200,255,.15)",   color: "#5cc8ff",    border: "rgba(92,200,255,.4)",    label: "2",  emoji: "↗" },
  0:    { bg: "rgba(255,107,94,.1)",    color: "#ff6b5e",    border: "rgba(255,107,94,.3)",    label: "0",  emoji: "❌" },
};

function getPtCfg(pts) {
  if (pts === null) return PT_CONFIG.null;
  if (pts >= 4) return PT_CONFIG[4];
  return PT_CONFIG[pts] || PT_CONFIG[0];
}

// Hexagon shape via clip-path
const HEX_CLIP = "polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)";

function HexStat({ icon, label, value, color }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div
        className="relative flex items-center justify-center"
        style={{ width: 72, height: 80 }}
      >
        {/* Hex glow bg */}
        <div
          className="absolute inset-0"
          style={{
            clipPath: HEX_CLIP,
            background: `${color}18`,
            boxShadow: `0 0 20px ${color}33`,
          }}
        />
        {/* Hex border */}
        <div
          className="absolute inset-[2px]"
          style={{
            clipPath: HEX_CLIP,
            background: `linear-gradient(160deg, ${color}30, ${color}08)`,
            border: `1.5px solid ${color}55`,
          }}
        />
        <div className="relative flex flex-col items-center justify-center z-10">
          <span className="text-[15px] leading-none">{icon}</span>
          <span className="font-mono font-black text-[18px] leading-tight" style={{ color }}>{value}</span>
        </div>
      </div>
      <span className="text-[10px] font-bold" style={{ color: "var(--muted-color)" }}>{label}</span>
    </div>
  );
}

function MatchCard({ m, pred, actual, pts, index }) {
  const cfg = getPtCfg(pts);
  const pending = pts === null;

  return (
    <div
      className="relative rounded-[14px] overflow-hidden flex flex-col gap-0 transition-all duration-200"
      style={{
        background: "rgba(8,8,8,.88)",
        border: `1px solid ${cfg.border}`,
        borderInlineStart: `3px solid ${cfg.color}`,
        backdropFilter: "blur(12px)",
        boxShadow: pending ? "none" : `0 2px 16px ${cfg.bg}, 0 1px 6px rgba(0,0,0,.4)`,
      }}
    >
      {/* Points badge — top corner hexagon accent */}
      <div
        className="absolute top-3 left-3 flex items-center justify-center z-10"
        style={{ width: 38, height: 42 }}
      >
        <div
          className="absolute inset-0"
          style={{ clipPath: HEX_CLIP, background: cfg.bg, border: `1px solid ${cfg.border}` }}
        />
        <div className="relative flex flex-col items-center justify-center z-10">
          {pending ? (
            <span className="text-[9px]" style={{ color: "var(--muted-color)" }}>—</span>
          ) : (
            <>
              <span className="text-[8px] leading-none">{cfg.emoji}</span>
              <span className="font-mono font-black text-[15px] leading-tight" style={{ color: cfg.color }}>{cfg.label}</span>
            </>
          )}
        </div>
      </div>

      {/* Match meta */}
      <div className="px-4 pt-3 pb-2 pr-14">
        <div className="flex items-center gap-2 mb-2">
          <span className="font-mono text-[9px] px-1.5 py-0.5 rounded-[4px]"
                style={{ background: "rgba(255,255,255,.06)", color: "var(--gold-d)" }}>
            #{m.id}
          </span>
          <span className="font-mono text-[9px]" style={{ color: "var(--muted-color)" }}>
            {m.date} · {m.time}
          </span>
        </div>

        {/* Teams row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-1 min-w-0">
            <Flag name={m.home} size={16} />
            <span className="font-bold text-[12px] truncate" style={{ color: "var(--txt)" }}>{m.home}</span>
          </div>

          {/* Score display */}
          <div className="flex flex-col items-center gap-0.5 flex-none px-2">
            {actual ? (
              <span className="font-mono font-black text-[14px]" dir="ltr"
                    style={{ color: "#39ff14", textShadow: "0 0 8px rgba(57,255,20,.5)" }}>
                {actual[0]}–{actual[1]}
              </span>
            ) : (
              <span className="font-mono text-[11px]" style={{ color: "rgba(124,58,237,.8)" }}>vs</span>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-1 min-w-0 justify-end">
            <span className="font-bold text-[12px] truncate text-right" style={{ color: "var(--txt)" }}>{m.away}</span>
            <Flag name={m.away} size={16} />
          </div>
        </div>

        {/* Prediction row */}
        <div className="mt-2.5 flex items-center justify-between">
          <span className="text-[9px] font-semibold" style={{ color: "var(--muted-color)" }}>הניחוש שלי</span>
          <span
            className="font-mono font-bold text-[13px] px-2.5 py-0.5 rounded-[8px]"
            dir="ltr"
            style={{
              background: cfg.bg,
              color: cfg.color,
              border: `1px solid ${cfg.border}`,
            }}
          >
            {pred[0]}–{pred[1]}
          </span>
        </div>
      </div>
    </div>
  );
}

function ProfileAvatar({ name, color }) {
  const saved = localStorage.getItem(`mundial_avatar_${name}`);
  const teamKey = saved || getDefaultTeamAvatar(name);
  const avatarInfo = teamKey ? TEAM_AVATARS[teamKey] : null;

  if (avatarInfo) {
    return (
      <div
        className="relative flex-none"
        style={{ width: 72, height: 80 }}
      >
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: HEX_CLIP, border: `2px solid ${color}88` }}
        >
          <AvatarImg src={avatarInfo.img} flag={avatarInfo.flag} alt={name} className="w-full h-full object-cover object-top" />
        </div>
        <div
          className="absolute inset-0"
          style={{ clipPath: HEX_CLIP, boxShadow: `inset 0 0 16px ${color}44`, background: "transparent" }}
        />
      </div>
    );
  }

  return (
    <div
      className="relative flex-none flex items-center justify-center"
      style={{ width: 72, height: 80 }}
    >
      <div
        className="absolute inset-0"
        style={{ clipPath: HEX_CLIP, background: `${color}22`, border: `2px solid ${color}66` }}
      />
      <span className="relative font-black text-[28px] z-10" style={{ color }}>
        {name.charAt(0)}
      </span>
    </div>
  );
}

const FILTER_OPTS = [
  { id: "all",       label: "הכל",       color: "var(--muted-color)" },
  { id: "exact",     label: "✅ בולים",   color: "#f5c542" },
  { id: "direction", label: "↗ כיוון",   color: "#5cc8ff" },
  { id: "wrong",     label: "❌ טעויות", color: "#ff6b5e" },
  { id: "pending",   label: "⏳ ממתינים", color: "rgba(255,255,255,.4)" },
];

export default function ProfilePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [scores, setScores] = useState({});
  const [bonusContext, setBonusContext] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [teamSearch, setTeamSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const paramName = searchParams.get("name") || "";
  const [selectedName, setSelectedName] = useState(
    () => paramName || localStorage.getItem("mundial_user") || ""
  );

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const state = await loadScoringState();
      setScores(state.scores);
      setBonusContext(state.context);
      setLoading(false);
    };
    load();
    const unsub = db.entities.MatchResult.subscribe(() => load());
    return () => unsub();
  }, []);

  const handleSelect = (name) => {
    setSelectedName(name);
    setSearchParams({ name });
    setFilter("all");
    setSearch("");
    setTeamSearch("");
  };

  const profile = useMemo(() =>
    selectedName ? calcProfileData(selectedName, scores) : null,
  [selectedName, scores]);

  const filteredMatches = useMemo(() => {
    if (!profile) return [];
    return profile.matchDetails.filter(({ m, pts }) => {
      const q = teamSearch.trim().toLowerCase();
      const teamMatch = !q || m.home.toLowerCase().includes(q) || m.away.toLowerCase().includes(q);
      let ptMatch = true;
      if (filter === "exact") ptMatch = pts >= 3;
      else if (filter === "direction") ptMatch = pts === 2;
      else if (filter === "wrong") ptMatch = pts === 0;
      else if (filter === "pending") ptMatch = pts === null;
      return teamMatch && ptMatch;
    });
  }, [profile, teamSearch, filter]);

  const hitRate = profile && profile.played > 0
    ? ((profile.exact + profile.direction) / profile.played * 100).toFixed(0)
    : 0;

  // Full leaderboard with bonuses — same logic as LeaderboardTable
  const leaderboard = useMemo(() => computeLeaderboard(scores, bonusContext),
  [scores, bonusContext]);

  const myRank = leaderboard.findIndex(p => p.name === selectedName);
  const rival = myRank > 0 ? leaderboard[myRank - 1] : null;
  const overtakeOpps = useMemo(
    () => findOvertakeOpportunities(selectedName, rival?.name, scores),
    [selectedName, rival?.name, scores]
  );

  const suggestedNames = !selectedName && search
    ? ALL_NAMES.filter(n => n.includes(search)).slice(0, 8)
    : [];

  const accentColor = "#f5c542";

  return (
    <div className="min-h-screen py-6 px-4" dir="rtl">
      {/* Decorative hexagon background elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none opacity-[0.03] z-0">
        {[...Array(6)].map((_, i) => (
          <div key={i}
               className="absolute"
               style={{
                 width: 180 + i * 60,
                 height: 200 + i * 66,
                 clipPath: HEX_CLIP,
                 border: "2px solid #f5c542",
                 top: `${10 + i * 15}%`,
                 right: i % 2 === 0 ? `${-5 + i * 8}%` : "auto",
                 left: i % 2 !== 0 ? `${-5 + i * 6}%` : "auto",
                 transform: `rotate(${i * 12}deg)`,
               }}
          />
        ))}
      </div>

      <div className="relative z-10 max-w-2xl mx-auto flex flex-col gap-5">

        {/* Header */}
        <div className="flex items-center gap-3">
          <Link to="/"
                className="text-[12px] px-3 py-1.5 rounded-[8px] border flex items-center gap-1"
                style={{ background: "rgba(255,255,255,.05)", borderColor: "var(--border-color)", color: "var(--muted-color)" }}>
            ← חזרה
          </Link>
          <div>
            <h1 className="font-heading font-black text-[22px] tracking-wide"
                style={{ color: "var(--gold)", textShadow: "0 0 20px rgba(245,197,66,.3)" }}>
              👤 פרופיל אישי
            </h1>
            <p className="text-[11px]" style={{ color: "var(--muted-color)" }}>היסטוריית ניחושים ונקודות מצטברות</p>
          </div>
        </div>

        {/* Name picker */}
        <div className="rounded-[18px] p-4"
             style={{ background: "rgba(6,6,6,.92)", border: "1px solid rgba(245,197,66,.2)", backdropFilter: "blur(16px)", boxShadow: "0 4px 24px rgba(0,0,0,.5)" }}>
          <div className="text-[11px] font-bold mb-2.5 flex items-center gap-2" style={{ color: "var(--muted-color)" }}>
            <span>🔍</span> בחר משתתף
          </div>
          <div className="relative">
            <input
              type="text"
              placeholder="חפש שם משתתף..."
              value={selectedName || search}
              onChange={(e) => { setSearch(e.target.value); setSelectedName(""); }}
              onFocus={() => { if (selectedName) setSearch(selectedName); setSelectedName(""); }}
              className="w-full px-4 py-2.5 rounded-[12px] border text-sm focus:outline-none"
              style={{ background: "rgba(255,255,255,.05)", borderColor: "rgba(245,197,66,.3)", color: "var(--txt)" }}
            />
            {suggestedNames.length > 0 && (
              <div className="absolute top-full right-0 left-0 mt-1 rounded-[14px] border overflow-hidden z-20"
                   style={{ background: "rgba(6,6,6,.97)", borderColor: "rgba(245,197,66,.25)", boxShadow: "0 8px 28px rgba(0,0,0,.6)", maxHeight: 260, overflowY: "auto" }}>
                {suggestedNames.map(n => (
                  <button key={n} type="button" onMouseDown={() => handleSelect(n)}
                          className="w-full px-4 py-2.5 text-right text-[13px] hover:bg-white/[.06] transition-colors border-t first:border-t-0 flex items-center gap-2"
                          style={{ borderColor: "rgba(255,255,255,.06)", color: "var(--txt)" }}>
                    <span className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black flex-none"
                          style={{ background: "rgba(245,197,66,.15)", color: "var(--gold)" }}>
                      {n.charAt(0)}
                    </span>
                    {n}
                  </button>
                ))}
              </div>
            )}
          </div>
          {/* Quick pills */}
          <div className="flex flex-wrap gap-1.5 mt-3">
            {ALL_NAMES.slice(0, 12).map(n => (
              <button key={n} onClick={() => handleSelect(n)}
                      className="text-[10px] px-2.5 py-1 rounded-full border transition-all active:scale-95"
                      style={{
                        background: selectedName === n ? "rgba(245,197,66,.18)" : "rgba(255,255,255,.04)",
                        borderColor: selectedName === n ? "var(--gold)" : "rgba(255,255,255,.08)",
                        color: selectedName === n ? "var(--gold)" : "var(--muted-color)",
                        fontWeight: selectedName === n ? 700 : 400,
                      }}>
                {n}
              </button>
            ))}
          </div>
        </div>

        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-2 rounded-full animate-spin"
                 style={{ borderColor: "rgba(245,197,66,.3)", borderTopColor: "var(--gold)" }} />
          </div>
        )}

        {/* Empty state */}
        {!selectedName && !loading && (
          <div className="text-center py-16 flex flex-col items-center gap-3">
            <div style={{ width: 80, height: 88, clipPath: HEX_CLIP, background: "rgba(245,197,66,.08)", border: "1px solid rgba(245,197,66,.2)" }}
                 className="flex items-center justify-center mx-auto" />
            <p className="text-[13px]" style={{ color: "var(--muted-color)" }}>בחר משתתף כדי לראות את הפרופיל 👆</p>
          </div>
        )}

        {/* Profile */}
        {selectedName && !loading && profile && (
          <>
            {/* Hero card */}
            <div className="rounded-[20px] overflow-hidden"
                 style={{ background: "rgba(6,6,6,.95)", border: "1px solid rgba(245,197,66,.25)", backdropFilter: "blur(20px)", boxShadow: "0 0 40px rgba(245,197,66,.08), 0 8px 32px rgba(0,0,0,.6)" }}>
              {/* Gold top strip */}
              <div className="h-1" style={{ background: "linear-gradient(90deg, transparent, var(--gold), transparent)" }} />

              <div className="p-5">
                {/* Name + avatar + total */}
                <div className="flex items-center gap-4 mb-5">
                  <ProfileAvatar name={selectedName} color={accentColor} />
                  <div className="flex-1 min-w-0">
                    <div className="font-black text-[22px] truncate" style={{ color: "var(--txt)", fontFamily: "var(--font-heading)" }}>
                      {selectedName}
                    </div>
                    <div className="text-[11px] mt-0.5" style={{ color: "var(--muted-color)" }}>
                      {profile.played} משחקים הוכרעו · {leaderboardMatches.length - profile.played} ממתינים
                    </div>
                  </div>

                </div>

                {/* Cumulative score hex row */}
                <div className="flex justify-center gap-3 mb-4 mt-1">
                  {/* Match points hex */}
                  <div className="flex flex-col items-center gap-1.5">
                    <div className="relative flex items-center justify-center" style={{ width: 80, height: 90 }}>
                      <div className="absolute inset-0" style={{ clipPath: HEX_CLIP, background: "linear-gradient(160deg, rgba(92,200,255,.22), rgba(92,200,255,.06))" }} />
                      <div className="absolute inset-[2px]" style={{ clipPath: HEX_CLIP, border: "1px solid rgba(92,200,255,.4)", background: "transparent" }} />
                      <div className="relative flex flex-col items-center z-10">
                        <span className="text-[11px] leading-none mb-0.5">⚽</span>
                        <span className="font-mono font-black text-[24px] leading-none" style={{ color: "#5cc8ff", textShadow: "0 0 12px rgba(92,200,255,.5)" }}>{profile.totalPts}</span>
                        <span className="text-[8px] font-semibold mt-0.5" style={{ color: "rgba(92,200,255,.6)" }}>נק' ממשחקים</span>
                      </div>
                    </div>
                  </div>

                  {/* Rank hex — center, largest */}
                  <div className="flex flex-col items-center gap-1.5 -mt-2">
                    <div className="relative flex items-center justify-center" style={{ width: 96, height: 108 }}>
                      <div className="absolute inset-[-3px]" style={{ clipPath: HEX_CLIP, background: "rgba(245,197,66,.06)", filter: "blur(3px)" }} />
                      <div className="absolute inset-0" style={{ clipPath: HEX_CLIP, background: "linear-gradient(160deg, rgba(245,197,66,.3), rgba(245,197,66,.08))" }} />
                      <div className="absolute inset-[3px]" style={{ clipPath: HEX_CLIP, border: "1.5px solid rgba(245,197,66,.55)", background: "rgba(0,0,0,.3)" }} />
                      <div className="relative flex flex-col items-center z-10">
                        <span className="text-[13px] leading-none mb-0.5">🏆</span>
                        <span className="font-mono font-black text-[28px] leading-none" style={{ color: "var(--gold)", textShadow: "0 0 16px rgba(245,197,66,.7)" }}>
                          {myRank + 1 === 1 ? "🥇" : myRank + 1 === 2 ? "🥈" : myRank + 1 === 3 ? "🥉" : `#${myRank + 1}`}
                        </span>
                        <span className="text-[8px] font-bold mt-0.5 tracking-wide" style={{ color: "rgba(245,197,66,.65)" }}>דירוג</span>
                      </div>
                    </div>
                  </div>

                  {/* Points per played hex */}
                  <div className="flex flex-col items-center gap-1.5">
                    <div className="relative flex items-center justify-center" style={{ width: 80, height: 90 }}>
                      <div className="absolute inset-0" style={{ clipPath: HEX_CLIP, background: "linear-gradient(160deg, rgba(67,209,122,.22), rgba(67,209,122,.06))" }} />
                      <div className="absolute inset-[2px]" style={{ clipPath: HEX_CLIP, border: "1px solid rgba(67,209,122,.4)", background: "transparent" }} />
                      <div className="relative flex flex-col items-center z-10">
                        <span className="text-[11px] leading-none mb-0.5">📊</span>
                        <span className="font-mono font-black text-[24px] leading-none" style={{ color: "#43d17a", textShadow: "0 0 12px rgba(67,209,122,.5)" }}>
                          {profile.played > 0 ? (profile.totalPts / profile.played).toFixed(1) : "—"}
                        </span>
                        <span className="text-[8px] font-semibold mt-0.5" style={{ color: "rgba(67,209,122,.6)" }}>נק׳ למשחק</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Hex stats row */}
                <div className="flex justify-around items-end">
                  <HexStat icon="🎯" label="בולים"   value={profile.exact}     color="#f5c542" />
                  <HexStat icon="↗"  label="כיוון"   value={profile.direction} color="#5cc8ff" />
                  <HexStat icon="❌" label="טעויות"  value={profile.wrong}     color="#ff6b5e" />
                  <HexStat icon="📈" label="הצלחה"   value={`${hitRate}%`}     color="#43d17a" />
                </div>

                {/* Progress bar */}
                {profile.played > 0 && (
                  <div className="mt-5">
                    <div className="h-2.5 rounded-full overflow-hidden flex" style={{ background: "rgba(255,255,255,.05)" }}>
                      <div className="h-full transition-all duration-700"
                           style={{ width: `${(profile.exact / profile.played) * 100}%`, background: "linear-gradient(90deg, #f5c542, #e8c46a)" }} />
                      <div className="h-full transition-all duration-700"
                           style={{ width: `${(profile.direction / profile.played) * 100}%`, background: "linear-gradient(90deg, #5cc8ff, #3bb0e8)" }} />
                      <div className="h-full transition-all duration-700"
                           style={{ width: `${(profile.wrong / profile.played) * 100}%`, background: "rgba(255,107,94,.4)" }} />
                    </div>
                    <div className="flex gap-4 mt-2 text-[10px]" style={{ color: "var(--muted-color)" }}>
                      <span className="flex items-center gap-1"><span style={{ color: "#f5c542" }}>▮</span> בולים ({profile.exact})</span>
                      <span className="flex items-center gap-1"><span style={{ color: "#5cc8ff" }}>▮</span> כיוון ({profile.direction})</span>
                      <span className="flex items-center gap-1"><span style={{ color: "#ff6b5e88" }}>▮</span> טעויות ({profile.wrong})</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Overtake opportunities box */}
            {rival && (
              <div className="rounded-[18px] overflow-hidden border"
                   style={{ background: "rgba(6,6,6,.93)", borderColor: "rgba(92,200,255,.25)", backdropFilter: "blur(16px)", boxShadow: "0 0 24px rgba(92,200,255,.06)" }}>
                <div className="h-0.5" style={{ background: "linear-gradient(90deg, transparent, #5cc8ff, transparent)" }} />
                <div className="px-4 pt-3.5 pb-3">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[16px]">⚡</span>
                    <span className="font-black text-[14px]" style={{ color: "#5cc8ff" }}>הזדמנויות לעקוף את {rival.name}</span>
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded-full flex-none"
                          style={{ background: "rgba(92,200,255,.12)", color: "#5cc8ff", border: "1px solid rgba(92,200,255,.25)" }}>
                      {rival.total} נק׳
                    </span>
                  </div>
                  <p className="text-[10px] mb-3" style={{ color: "var(--muted-color)" }}>
                    משחקים עתידיים שבהם ניחשת כיוון שונה — אם תצדק, תרוויח נקודות שהם יפסידו
                  </p>

                  {overtakeOpps.length === 0 ? (
                    <div className="text-center py-3 text-[12px]" style={{ color: "var(--muted-color)" }}>
                      אין משחקים עתידיים עם כיוון שונה 🤝 אתם מסכימים על הכל!
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {overtakeOpps.map(({ m, myPred, rivalPred }) => {
                        const myDir = myPred[0] > myPred[1] ? "home" : myPred[0] < myPred[1] ? "away" : "draw";
                        const rivalDir = rivalPred[0] > rivalPred[1] ? "home" : rivalPred[0] < rivalPred[1] ? "away" : "draw";
                        const dirLabel = { home: `${m.home} ינצחו`, away: `${m.away} ינצחו`, draw: "תיקו" };
                        return (
                          <div key={m.id} className="rounded-[12px] p-3"
                               style={{ background: "rgba(92,200,255,.06)", border: "1px solid rgba(92,200,255,.15)" }}>
                            {/* Teams */}
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold mb-2">
                              <span className="font-mono text-[9px] px-1.5 py-0.5 rounded flex-none"
                                    style={{ background: "rgba(255,255,255,.06)", color: "var(--gold-d)" }}>#{m.id}</span>
                              <Flag name={m.home} size={13} />
                              <span>{m.home}</span>
                              <span style={{ color: "var(--muted-color)" }}>vs</span>
                              <span>{m.away}</span>
                              <Flag name={m.away} size={13} />
                              <span className="font-mono text-[9px] mr-auto flex-none" style={{ color: "var(--muted-color)" }}>{m.date}</span>
                            </div>
                            {/* Predictions comparison */}
                            <div className="grid grid-cols-2 gap-2">
                              <div className="rounded-[8px] px-2.5 py-2 text-center"
                                   style={{ background: "rgba(67,209,122,.1)", border: "1px solid rgba(67,209,122,.25)" }}>
                                <div className="text-[8px] font-bold mb-1" style={{ color: "#43d17a" }}>אני מנחש</div>
                                <div className="font-mono font-black text-[15px]" dir="ltr" style={{ color: "#43d17a" }}>{myPred[0]}–{myPred[1]}</div>
                                <div className="text-[9px] mt-0.5" style={{ color: "#43d17a99" }}>{dirLabel[myDir]}</div>
                              </div>
                              <div className="rounded-[8px] px-2.5 py-2 text-center"
                                   style={{ background: "rgba(255,107,94,.08)", border: "1px solid rgba(255,107,94,.2)" }}>
                                <div className="text-[8px] font-bold mb-1" style={{ color: "#ff6b5e" }}>{rival.name} מנחש</div>
                                <div className="font-mono font-black text-[15px]" dir="ltr" style={{ color: "#ff6b5e" }}>{rivalPred[0]}–{rivalPred[1]}</div>
                                <div className="text-[9px] mt-0.5" style={{ color: "#ff6b5e99" }}>{dirLabel[rivalDir]}</div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Matches section */}
            <div className="rounded-[18px] overflow-hidden"
                 style={{ background: "rgba(6,6,6,.92)", border: "1px solid rgba(92,200,255,.15)", backdropFilter: "blur(16px)" }}>
              {/* Filters header */}
              <div className="px-4 pt-4 pb-3 space-y-3"
                   style={{ borderBottom: "1px solid rgba(255,255,255,.06)" }}>
                <div className="font-bold text-[14px] flex items-center gap-2">
                  <span style={{ color: "var(--gold)" }}>📋</span>
                  <span>כל הניחושים</span>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded-full flex-none"
                        style={{ background: "rgba(92,200,255,.1)", color: "#5cc8ff", border: "1px solid rgba(92,200,255,.25)" }}>
                    {filteredMatches.length}
                  </span>
                </div>

                {/* Filter pills */}
                <div className="flex flex-wrap gap-1.5">
                  {FILTER_OPTS.map(f => (
                    <button key={f.id} onClick={() => setFilter(f.id)}
                            className="text-[10px] px-2.5 py-1 rounded-full border transition-all active:scale-95"
                            style={{
                              background: filter === f.id ? `${f.color}20` : "rgba(255,255,255,.03)",
                              borderColor: filter === f.id ? f.color : "rgba(255,255,255,.08)",
                              color: filter === f.id ? f.color : "var(--muted-color)",
                              fontWeight: filter === f.id ? 700 : 400,
                            }}>
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* Team search */}
                <input
                  type="text"
                  placeholder="🔍 חפש קבוצה..."
                  value={teamSearch}
                  onChange={e => setTeamSearch(e.target.value)}
                  className="w-full px-3 py-2 rounded-[10px] border text-[12px] focus:outline-none"
                  style={{ background: "rgba(255,255,255,.04)", borderColor: "var(--border-color)", color: "var(--txt)" }}
                />
              </div>

              {/* Cards grid */}
              <div className="p-3">
                {filteredMatches.length === 0 && (
                  <div className="py-10 text-center text-[13px]" style={{ color: "var(--muted-color)" }}>
                    לא נמצאו משחקים
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredMatches.map(({ m, pred, actual, pts }, i) => (
                    <MatchCard key={m.id} m={m} pred={pred} actual={actual} pts={pts} index={i} />
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

      </div>
    </div>
  );
}