import { useState, useEffect, useCallback, useMemo } from "react";
import { leaderboardMatches, participantPredictions, myTeamsRaw } from "@/data/extraData";
import { participantScorers } from "@/data/extraData";
import { calcPoints } from "@/lib/scoring";
import { buildScoresMap, buildBonusContext, computeLeaderboard } from "@/lib/scoringContext";
import { db } from "@/lib/dataStore";
import { matchesData } from "@/data/matchesData";
import Flag from "@/components/mundial/Flag";
import { ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";
import { TEAM_AVATARS } from "@/components/mundial/AvatarScorerPicker";
import { AvatarImg } from "@/components/mundial/SafeImg";
import { participantBonusData, TEAM_TIERS } from "@/data/bonusData";

// Get the best team avatar for a participant (Tier A preferred, fallback to myTeam1)
function getDefaultTeamAvatar(name) {
  const data = participantBonusData[name];
  if (!data) return null;
  const t1 = data.myTeam1, t2 = data.myTeam2;
  if (t1 && TEAM_TIERS[t1] === "A") return t1;
  if (t2 && TEAM_TIERS[t2] === "A") return t2;
  return t1 || null;
}
import ProgressChart from "@/components/mundial/ProgressChart";



const participants = Object.entries(participantPredictions).map(([name, predictions]) => ({ name, predictions }));

const GRID_COLS = "28px 1fr 44px 56px 56px 48px 64px 90px";

function Avatar({ name }) {
  const idx = participants.findIndex((x) => x.name === name);
  const color = BAR_COLORS[(idx >= 0 ? idx : 0) % BAR_COLORS.length];
  const [savedAvatar, setSavedAvatar] = useState(() => localStorage.getItem(`mundial_avatar_${name}`));

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === `mundial_avatar_${name}`) {
        setSavedAvatar(e.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    // Also poll on focus (same-tab changes don't fire storage event)
    const onFocus = () => setSavedAvatar(localStorage.getItem(`mundial_avatar_${name}`));
    window.addEventListener("focus", onFocus);
    return () => { window.removeEventListener("storage", onStorage); window.removeEventListener("focus", onFocus); };
  }, [name]);

  const teamKey = savedAvatar || getDefaultTeamAvatar(name);
  const avatarInfo = teamKey ? TEAM_AVATARS[teamKey] : null;

  if (avatarInfo) {
    return (
      <span className="w-6 h-6 rounded-full overflow-hidden flex-none"
            style={{ border: `1px solid ${color}55` }}>
        <AvatarImg src={avatarInfo.img} flag={avatarInfo.flag} alt={name} className="w-full h-full object-cover object-top" />
      </span>
    );
  }

  return (
    <span className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black flex-none"
          style={{ background: `${color}22`, color, border: `1px solid ${color}55` }}>
      {name.charAt(0)}
    </span>
  );
}

function BonusBreakdown({ bonus, bonusTotal }) {
  const [open, setOpen] = useState(false);
  const lines = [
    bonus.groupPts   > 0 && `בתים: ${bonus.groupPts}נק׳`,
    bonus.third32Pts > 0 && `מקום 3: ${bonus.third32Pts}נק׳`,
    bonus.semiPts    > 0 && `חצי גמר: ${bonus.semiPts}נק׳`,
    bonus.finalPts   > 0 && `גמר: ${bonus.finalPts}נק׳`,
    bonus.myTeamPts  > 0 && `הנבחרת שלי: ${bonus.myTeamPts}נק׳`,
    bonus.scorerPts  > 0 && `מלך שערים: ${bonus.scorerPts}נק׳`,
  ].filter(Boolean);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="text-[9px] font-mono px-1.5 py-0.5 rounded cursor-pointer select-none"
        style={{ background: "rgba(245,197,66,.12)", color: "var(--gold)", border: "none" }}
      >+{bonusTotal} בונוס ▾</button>
      {open && (
        <div className="absolute z-50 rounded-[8px] p-2 text-[10px] shadow-xl"
             style={{ background: "#0e2b1c", border: "1px solid rgba(245,197,66,.3)", color: "var(--txt)", right: 0, top: 22, whiteSpace: "nowrap" }}
             onMouseLeave={() => setOpen(false)}>
          {lines.map(l => <div key={l} className="py-0.5">{l}</div>)}
        </div>
      )}
    </div>
  );
}

// Live match detection - a match is "live" for ~2 hours after kickoff
const LIVE_DURATION_MS = 2 * 60 * 60 * 1000;
function getLiveMatchId() {
  const now = new Date();
  for (const match of matchesData) {
    if (!match.time) continue; // skip knockout matches without time
    const [day, month] = match.date.split("/").map(Number);
    const [hours, minutes] = match.time.split(":").map(Number);
    const d = new Date(2026, month - 1, day, hours, minutes, 0);
    if (d <= now && now - d < LIVE_DURATION_MS) return parseInt(match.num, 10);
  }
  return null;
}

// --- Tiebreaker helpers ---

// 1. Success rate: correct direction (pts>=2) / played matches
function successRate(p) {
  const played = p._played;
  if (!played) return 0;
  return p._directionHits / played;
}

// 2. Group+R32 bonus (בתים + עולות)
function groupAndR32Pts(p) {
  return (p.bonus.groupPts || 0) + (p.bonus.third32Pts || 0);
}

// 3. My-teams pts
function myTeamPts(p) { return p.bonus.myTeamPts || 0; }

// 4. Scorer pts
function scorerPts(p) { return p.bonus.scorerPts || 0; }

// 5. Exact count (בולים)
function exactCount(p) { return p.exact; }

function buildLeaderboard(scores, bonusContext, liveMatchId) {
  // Full recomputation from scratch: match points for ALL matches (1-88) + all bonuses
  // (group standings, third-32, scorers, semis, finals, my-team) — identical to the Excel formula.
  // The previous FIXED_SCORES hybrid double-counted match 75 and knockout scorer goals
  // (wrong group-stage baselines for קאי האברץ/לאמין יאמאל) — removed.
  const base = computeLeaderboard(scores, bonusContext);
  // base is already sorted (incl. tiebreakers) and total = matchPts + all bonuses
  return base.map((p) => {
    let livePts = null;
    if (liveMatchId != null) {
      const pred = participantPredictions[p.name]?.[liveMatchId];
      const actual = scores[liveMatchId];
      if (pred && actual) livePts = calcPoints(pred, actual) ?? null;
    }
    const origP = participants.find(x => x.name === p.name);
    return { ...p, predictions: origP?.predictions, livePts };
  });
}

const BAR_COLORS = [
  "#f5c542","#43d17a","#5cc8ff","#ff6b5e","#b39ddb","#80cbc4","#ffb74d","#f48fb1",
  "#a5d6a7","#90caf9","#ffe082","#ce93d8","#80deea","#ef9a9a","#bcaaa4","#fff176",
  "#c5e1a5","#b0bec5","#ff8a65","#e6ee9c",
];

function PointsChart({ leaderboard }) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? leaderboard : leaderboard.slice(0, 10);
  const maxPts = Math.max(...leaderboard.map((p) => p.total), 1);

  return (
    <div className="rounded-[14px] p-4 mb-3.5 backdrop-blur-lg border"
         style={{ background: "var(--panel)", borderColor: "var(--border-color)", boxShadow: "0 4px 18px rgba(0,0,0,.16)" }}>
      <div className="flex items-center justify-between mb-3">
        <span className="font-bold text-[13.5px]">📊 גרף נקודות</span>
        <button
          onClick={() => setShowAll((v) => !v)}
          className="text-[11px] font-mono px-2 py-0.5 rounded border"
          style={{ color: "var(--gold)", borderColor: "rgba(245,197,66,.4)", background: "rgba(245,197,66,.08)" }}
        >
          {showAll ? "הצג פחות" : "הצג הכל"}
        </button>
      </div>
      <div className="flex flex-col gap-1.5">
        {shown.map((p, i) => {
          const pct = maxPts > 0 ? (p.total / maxPts) * 100 : 0;
          const color = BAR_COLORS[i % BAR_COLORS.length];
          return (
            <div key={p.name} className="flex items-center gap-2">
              <span className="font-mono text-[10px] w-[18px] text-right flex-none" style={{ color: "var(--muted-color)" }}>
                {i + 1}
              </span>
              <span className="text-[12px] w-[72px] flex-none truncate text-right">{p.name}</span>
              <div className="flex-1 h-[18px] rounded-md overflow-hidden" style={{ background: "rgba(0,0,0,.25)" }}>
                <div
                  className="h-full rounded-md transition-all duration-700 flex items-center justify-end pr-1.5"
                  style={{ width: `${pct}%`, background: color, minWidth: p.total > 0 ? 24 : 0 }}
                >
                  {p.total > 0 && (
                    <span className="font-mono font-bold text-[10px] text-black/80">{p.total}</span>
                  )}
                </div>
              </div>
              {p.total === 0 && (
                <span className="font-mono text-[10px]" style={{ color: "var(--muted-color)" }}>0</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// --- Rank Change Badge ---
function RankChange({ change }) {
  if (change === null || change === undefined) return null;
  if (change === 0) return (
    <span className="inline-flex items-center font-mono text-[10px] opacity-40" style={{ color: "var(--muted-color)" }}>—</span>
  );
  const up = change > 0;
  return (
    <span className="inline-flex items-center gap-0.5 font-mono font-bold text-[11px]"
          style={{ color: up ? "#43d17a" : "#ff6b5e" }}>
      {up ? "▲" : "▼"}{Math.abs(change)}
    </span>
  );
}

function getNextMatch(name, scores, matchStatuses) {
  const now = new Date();
  const preds = participantPredictions[name] || {};

  // First: check for a live match by DB status (IN_PLAY or PAUSED)
  for (const m of matchesData) {
    const id = parseInt(m.num, 10);
    const status = matchStatuses[id];
    if (status === "IN_PLAY" || status === "PAUSED") {
      const actual = scores[id];
      const liveScore = actual && String(actual[0]) !== "" && String(actual[1]) !== "" ? actual : null;
      return { match: m, pred: preds[id], liveScore, isLive: true };
    }
  }

  // Then: next upcoming match without a FINISHED result
  for (const m of matchesData) {
    const id = parseInt(m.num, 10);
    const status = matchStatuses[id];
    if (status === "FINISHED") continue;
    const actual = scores[id];
    const hasResult = actual && String(actual[0]) !== "" && String(actual[1]) !== "";
    if (hasResult) continue;
    const [day, month] = m.date.split("/").map(Number);
    const [h, min] = m.time.split(":").map(Number);
    const kickoff = new Date(2026, month - 1, day, h, min, 0);
    if (kickoff >= now) {
      return { match: m, pred: preds[id], liveScore: null, isLive: false };
    }
  }
  return null;
}

function stagePts(name, scores, fromId, toId) {
  const preds = participantPredictions[name];
  let s = 0;
  for (let id = fromId; id <= toId; id++) {
    const actual = scores[id];
    const pred = preds?.[id];
    if (pred && actual) {
      const pts = calcPoints(pred, actual);
      if (pts !== null) s += pts;
    }
  }
  return s;
}

function PointsBreakdown({ participant, scores }) {
  const groupStage = stagePts(participant.name, scores, 1, 72);
  const r32 = stagePts(participant.name, scores, 73, 88);
  const r16 = stagePts(participant.name, scores, 89, 96);
  const qf = stagePts(participant.name, scores, 97, 100);
  const sf = stagePts(participant.name, scores, 101, 102);
  const b = participant.bonus || {};
  const gt = (b.groupPts || 0) + (b.third32Pts || 0);
  const rows = [
    { label: "משחקי שלב הבתים", val: groupStage, color: "var(--txt)" },
    { label: "נקודות בבתים + עולות ל-32", val: gt, color: "var(--gold)" },
    { label: "מלכי שערים", val: b.scorerPts || 0, color: "var(--blue)" },
    { label: "שלב ה-32", val: r32, color: "var(--green)" },
    { label: "שמינית גמר", val: r16, color: "#b39ddb" },
    { label: "רבע גמר", val: qf, color: "#ffa94d" },
    { label: "חצי גמר", val: sf, color: "#ff8fab" },
  ];
  if (b.myTeamPts) rows.push({ label: "הנבחרות שלי", val: b.myTeamPts, color: "var(--green)" });
  if (b.semiPts) rows.push({ label: "עולות לחצי הגמר", val: b.semiPts, color: "var(--gold)" });
  if (b.finalPts) rows.push({ label: "גמר", val: b.finalPts, color: "var(--gold)" });
  return (
    <div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-1.5">
        {rows.map(r => (
          <div key={r.label} className="flex items-center justify-between gap-2">
            <span className="text-[10.5px]" style={{ color: "var(--muted-color)" }}>{r.label}</span>
            <span className="font-mono font-black text-[12px]" style={{ color: r.val > 0 ? r.color : "var(--muted-color)" }}>{r.val}</span>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between mt-2 pt-2" style={{ borderTop: "1px solid var(--line)" }}>
        <span className="text-[11px] font-bold">סה"כ</span>
        <span className="font-mono font-black text-[14px] text-[var(--gold)]">{participant.total}</span>
      </div>
    </div>
  );
}

function ExpSection({ title, color, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-[10px] overflow-hidden" style={{ border: "1px solid var(--line)", background: "rgba(255,255,255,.02)" }}>
      <button type="button" onClick={() => setOpen((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-2.5 active:opacity-80">
        <span className="text-[12.5px] font-bold" style={{ color: color || "#E8F4FF" }}>{title}</span>
        <ChevronDown size={16} className={`transition-transform ${open ? "rotate-180" : ""}`} style={{ color: "var(--muted-color)" }} />
      </button>
      {open && <div className="px-3 pb-3 pt-0.5">{children}</div>}
    </div>
  );
}

function ParticipantExpansion({ participant, scores, matchStatuses, onNavigateToMatch, semisActual = [], finalsActual = [] }) {
  const getTeamsInfo = () => {
    const idx = Object.keys(participantPredictions).findIndex(name => name === participant.name);
    if (idx < 0 || idx >= myTeamsRaw.first.length) return { first: null, second: null };
    return { first: myTeamsRaw.first[idx], second: myTeamsRaw.second[idx] };
  };
  
  const getScorersInfo = () => {
    const participantData = participantScorers[participant.name];
    if (!participantData) return { first: null, second: null };
    return { first: participantData.first, second: participantData.second };
  };
  
  const teams = getTeamsInfo();
  const scorers = getScorersInfo();
  const next = getNextMatch(participant.name, scores, matchStatuses);
  
  return (
    <div className="px-3 md:px-4 py-3 space-y-3" style={{ background: "rgba(255,255,255,.02)", borderTop: "1px solid var(--line)" }}>

      {/* 1) Next / Live match prediction */}
      {next && (
        <div
          className="rounded-[10px] px-3 py-2.5 flex items-center gap-3 cursor-pointer hover:opacity-80 transition-opacity"
          onClick={() => onNavigateToMatch && onNavigateToMatch(next.match.num)}
          style={{
            background: next.isLive ? "rgba(255,94,87,.08)" : "rgba(245,197,66,.07)",
            border: `1px solid ${next.isLive ? "rgba(255,94,87,.35)" : "rgba(245,197,66,.2)"}`,
          }}>
          <span className="text-[13px]">{next.isLive ? "⚡" : "⏭"}</span>
          <div className="flex-1 min-w-0">
            <div className="text-[10px] font-semibold mb-0.5"
                 style={{ color: next.isLive ? "var(--red)" : "var(--gold)" }}>
              {next.isLive ? "🔴 לייב עכשיו" : `משחק הבא · ${next.match.date} ${next.match.time}`}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] truncate">
              <Flag name={next.match.home} size={13} />
              <span>{next.match.home}</span>
              <span style={{ color: "var(--muted-color)" }}>vs</span>
              <span>{next.match.away}</span>
              <Flag name={next.match.away} size={13} />
            </div>
          </div>
          {next.isLive && next.liveScore && (
            <div className="flex-none text-center">
              <div className="text-[9px] mb-0.5" style={{ color: "var(--muted-color)" }}>תוצאה</div>
              <div className="font-mono font-black text-[15px] animate-pulse" dir="ltr" style={{ color: "var(--red)" }}>
                {next.liveScore[0]}–{next.liveScore[1]}
              </div>
            </div>
          )}
          {next.pred && (
            <div className="flex-none text-center">
              <div className="text-[9px] mb-0.5" style={{ color: "var(--muted-color)" }}>ניחוש</div>
              <div className="font-mono font-black text-[14px]" dir="ltr" style={{ color: "var(--gold)" }}>
                {next.pred[0]}–{next.pred[1]}
              </div>
            </div>
          )}
          {!next.pred && !next.isLive && (
            <div className="flex-none text-center">
              <div className="text-[9px]" style={{ color: "var(--muted-color)" }}>אין ניחוש</div>
            </div>
          )}
        </div>
      )}

      {/* 2) Points breakdown by stage (collapsible) */}
      <ExpSection title="📊 פירוט נקודות" color="var(--gold)">
        <PointsBreakdown participant={participant} scores={scores} />
      </ExpSection>

      {/* 3) ניחושי עולות לחצי הגמר / לגמר (collapsible) */}
      {(() => {
        const bd = participantBonusData[participant.name];
        const semis = (bd?.semis || []).filter(Boolean);
        const finals = (bd?.finals || []).filter(Boolean);
        if (!semis.length && !finals.length) return null;
        const semiSet = new Set((semisActual || []).filter(Boolean));
        const finalSet = new Set((finalsActual || []).filter(Boolean));
        const Chip = ({ t, resolved, hit }) => (
          <span className="text-[12px] font-bold rounded-full pl-2.5 pr-1.5 py-1 flex items-center gap-1.5"
                style={{
                  background: !resolved ? "rgba(255,255,255,.05)" : hit ? "rgba(67,209,122,.14)" : "rgba(255,94,87,.10)",
                  border: `1px solid ${!resolved ? "rgba(160,195,230,.25)" : hit ? "rgba(67,209,122,.5)" : "rgba(255,94,87,.4)"}`,
                  color: !resolved ? "#E8F4FF" : hit ? "#43d17a" : "rgba(255,140,135,.9)",
                }}>
            {resolved && <span className="text-[10px]">{hit ? "✓" : "✕"}</span>}
            {t}
            <Flag name={t} size={14} />
          </span>
        );
        return (
          <ExpSection title="🏆 עולות לחצי הגמר ולגמר" color="#b39ddb">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-[10px] px-3 py-2.5" style={{ background: "rgba(179,157,219,.06)", border: "1px solid rgba(179,157,219,.25)" }}>
                <p className="text-[10.5px] font-bold mb-1.5" style={{ color: "#b39ddb" }}>🏆 עולות לחצי הגמר</p>
                <div className="flex flex-wrap gap-1.5">
                  {semis.length ? semis.map((t) => <Chip key={t} t={t} resolved={semiSet.size > 0} hit={semiSet.has(t)} />) : <span className="text-[11px]" style={{ color: "var(--muted-color)" }}>—</span>}
                </div>
              </div>
              <div className="rounded-[10px] px-3 py-2.5" style={{ background: "rgba(245,197,66,.06)", border: "1px solid rgba(245,197,66,.28)" }}>
                <p className="text-[10.5px] font-bold mb-1.5" style={{ color: "var(--gold)" }}>🥇 עולות לגמר</p>
                <div className="flex flex-wrap gap-1.5">
                  {finals.length ? finals.map((t) => <Chip key={t} t={t} resolved={finalSet.size > 0} hit={finalSet.has(t)} />) : <span className="text-[11px]" style={{ color: "var(--muted-color)" }}>—</span>}
                </div>
              </div>
            </div>
          </ExpSection>
        );
      })()}

      {/* 4) הנבחרות שלי + מלכי שערים (collapsible) */}
      <ExpSection title="⭐ הנבחרות ומלכי השערים שלי" color="var(--gold)">
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <p className="font-semibold text-[12px] mb-2" style={{ color: "var(--gold)" }}>⭐ הנבחרות שלי</p>
            <div className="flex flex-col gap-1.5">
              {teams.first && (
                <div className="flex items-center gap-2">
                  <Flag name={teams.first} size={18} />
                  <span className="text-[11px]">{teams.first}</span>
                </div>
              )}
              {teams.second && (
                <div className="flex items-center gap-2">
                  <Flag name={teams.second} size={18} />
                  <span className="text-[11px]">{teams.second}</span>
                </div>
              )}
            </div>
          </div>
          <div>
            <p className="font-semibold text-[12px] mb-2" style={{ color: "var(--blue)" }}>👟 מלכי השערים</p>
            <div className="space-y-1 text-[11px]">
              {scorers.first && <p>בחירה ראשונה: <b>{scorers.first}</b></p>}
              {scorers.second && <p>בחירה שנייה: <b>{scorers.second}</b></p>}
            </div>
          </div>
        </div>
      </ExpSection>

    </div>
  );
}

export default function LeaderboardTable({ currentUser, onNavigateToMatch }) {
  const [scores, setScores] = useState({});
  const [matchStatuses, setMatchStatuses] = useState({});
  const [bonusContext, setBonusContext] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expandedParticipant, setExpandedParticipant] = useState(null);
  const [legendOpen, setLegendOpen] = useState(false);
  const [interactive, setInteractive] = useState(false);
  const [interactiveInfo, setInteractiveInfo] = useState(false);
  const [activeCats, setActiveCats] = useState([]);
  const [liveMatchId, setLiveMatchId] = useState(getLiveMatchId);
  const [prevRanks, setPrevRanks] = useState(() => {
    try { return JSON.parse(localStorage.getItem("mundial_prev_ranks") || "{}"); } catch { return {}; }
  });

  useEffect(() => {
    const t = setInterval(() => setLiveMatchId(getLiveMatchId()), 60000);
    return () => clearInterval(t);
  }, []);

  const loadScores = useCallback(async () => {
    const results = await db.entities.MatchResult.list(null, 500);
    const map = buildScoresMap(results);
    const statusMap = {};
    results.forEach((r) => { if (r.status) statusMap[r.match_id] = r.status; });

    // Check if any match is currently live
    const hasLive = results.some(r => r.status === "IN_PLAY" || r.status === "PAUSED");

    // Signature of FINISHED results only (detect when a game truly ended)
    const finishedSig = results
      .filter(r => r.status === "FINISHED")
      .map(r => `${r.match_id}:${r.home_score}-${r.away_score}`)
      .sort().join("|");
    const prevFinishedSig = sessionStorage.getItem("mundial_finished_sig") || "";

    // Load bonus data FIRST so the snapshot uses the SAME context as the displayed board
    const [bonusRecords, scorers] = await Promise.all([
      db.entities.BonusData.list(null, 200),
      db.entities.GoalScorer.list(null, 300),
    ]);
    const ctx = buildBonusContext(bonusRecords, results, scorers);

    // Snapshot the PREVIOUS ranking exactly once, when the finished-signature changes.
    // Built from the OLD scores (before this update) using the SAME bonus context as the
    // board — so "before" and "after" rankings are computed identically and comparable.
    if (!hasLive && prevFinishedSig !== "" && finishedSig !== prevFinishedSig) {
      setScores(prevScores => {
        const hasPrev = prevScores && Object.keys(prevScores).length > 0;
        if (hasPrev) {
          const prevBoard = buildLeaderboard(prevScores, ctx, null);
          const snap = {};
          prevBoard.forEach((p, i) => { snap[p.name] = i; });
          localStorage.setItem("mundial_prev_ranks", JSON.stringify(snap));
          setPrevRanks(snap);
        }
        return prevScores;
      });
    }

    // Only advance the stored signature in a stable (no-live) state
    if (!hasLive) {
      sessionStorage.setItem("mundial_finished_sig", finishedSig);
    }

    setMatchStatuses(statusMap);
    setScores(map);
    setBonusContext(ctx);
  }, []);

  useEffect(() => {
    setLoading(true);
    loadScores().finally(() => setLoading(false));
    const unsubMatch = db.entities.MatchResult.subscribe(() => loadScores());
    const unsubBonus = db.entities.BonusData.subscribe(() => loadScores());
    return () => { unsubMatch(); unsubBonus(); };
  }, [loadScores]);

  const filledCount = useMemo(() =>
    Object.values(scores).filter((s) => s && String(s[0]) !== "" && String(s[1]) !== "").length,
    [scores]
  );

  const leaderboard = useMemo(() => {
    const board = buildLeaderboard(scores, bonusContext, liveMatchId);
    return board.map((p, i) => {
      const prevRank = prevRanks[p.name];
      const change = prevRank !== undefined ? prevRank - i : null;
      return { ...p, rankChange: change };
    });
  }, [scores, bonusContext, liveMatchId, prevRanks]);

  // ===== טבלה אינטראקטיבית: סינון נקודות לפי קטגוריות =====
  const CATEGORIES = useMemo(() => [
    { id: "groupMatches", label: "🏟️ משחקי בתים", color: "#8ea9c7", fn: (p) => stagePts(p.name, scores, 1, 72) },
    { id: "groupBonus", label: "🥇 בתים + עולות ל-32", color: "var(--gold)", fn: (p) => (p.bonus?.groupPts || 0) + (p.bonus?.third32Pts || 0) },
    { id: "scorers", label: "👟 מלכי שערים", color: "#4DD8FF", fn: (p) => p.bonus?.scorerPts || 0 },
    { id: "r32", label: "⚔️ שלב ה-32", color: "#43d17a", fn: (p) => stagePts(p.name, scores, 73, 88) },
    { id: "r16", label: "🏆 שמינית גמר", color: "#b39ddb", fn: (p) => stagePts(p.name, scores, 89, 96) },
    { id: "qf", label: "🎯 רבע גמר", color: "#ffa94d", fn: (p) => stagePts(p.name, scores, 97, 100) },
    { id: "sf", label: "🥈 חצי גמר", color: "#ff8fab", fn: (p) => stagePts(p.name, scores, 101, 102) },
  ], [scores]);

  const displayBoard = useMemo(() => {
    if (!interactive || activeCats.length === 0) return leaderboard;
    const active = CATEGORIES.filter((c) => activeCats.includes(c.id));
    const rescored = leaderboard.map((p) => {
      const dt = active.reduce((s, c) => s + (c.fn(p) || 0), 0);
      return { ...p, displayTotal: dt };
    });
    rescored.sort((a, b) => b.displayTotal - a.displayTotal);
    return rescored;
  }, [interactive, activeCats, leaderboard, CATEGORIES]);

  // Save current ranks as "previous" snapshot — updated only after a full load completes
  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-[var(--muted-color)]">
        <span className="font-mono text-sm">טוען תוצאות...</span>
      </div>
    );
  }

  return (
    <div>
      {/* Scoring legend */}
      <div className="rounded-[14px] mb-3.5 overflow-hidden"
           style={{ background: "rgba(6,6,6,.9)", border: "1px solid rgba(57,255,20,.15)", backdropFilter: "blur(12px)" }}>
        <button onClick={() => setLegendOpen((v) => !v)}
                className="w-full flex items-center justify-between px-4 py-3 hover:opacity-90 transition-opacity">
          <div className="flex items-center gap-3">
            <span className="text-[13.5px] font-semibold">מערכת הניקוד</span>
            <Link to="/scoring-guide" onClick={e => e.stopPropagation()}
                  className="text-[10px] font-bold px-2 py-0.5 rounded-[6px]"
                  style={{ background: "rgba(245,197,66,.15)", color: "var(--gold)", border: "1px solid rgba(245,197,66,.3)" }}>
              מדריך מלא ←
            </Link>
          </div>
          <ChevronDown size={16} className={`transition-transform ${legendOpen ? "rotate-180" : ""}`}
                       style={{ color: legendOpen ? "var(--gold)" : "var(--muted-color)" }} />
        </button>
        {legendOpen && (
          <div className="px-4 pb-4">
            <div className="flex flex-wrap gap-2">
              {[
                { pts: "4", color: "var(--gold)", label: "ניחוש מדויק — סה״כ 4 שערים ומעלה" },
                { pts: "3", color: "var(--green)", label: "ניחוש מדויק — סה״כ פחות מ-4 שערים" },
                { pts: "2", color: "var(--blue)", label: "כיוון נכון (מנצח נכון, לא תוצאה מדויקת)" },
                { pts: "0", color: "var(--red)", label: "כיוון שגוי" },
              ].map(({ pts, color, label }) => (
                <span key={pts} className="text-xs text-[var(--muted-color)] rounded-full px-3 py-1.5 border"
                      style={{ background: "rgba(255,255,255,.05)", borderColor: "var(--border-color)" }}>
                  <b className="font-mono text-[13px] ml-1" style={{ color }}>{pts}</b>{label}
                </span>
              ))}
            </div>
            <div className="mt-2.5 pt-2.5 font-mono text-xs text-[var(--muted-color)]"
                 style={{ borderTop: "1px solid var(--border-color)" }}>
              משחקים שהוזנו: <span className="text-[var(--gold)] font-bold">{filledCount}</span>/{leaderboardMatches.length}
            </div>
          </div>
        )}
      </div>

      {/* טבלה אינטראקטיבית — סינון נקודות לפי קטגוריה */}
      <div className="flex items-center justify-between gap-2 mb-1.5 px-1">
        <p className="text-[11.5px] font-semibold" style={{ color: "#b39ddb" }}>
          ✨ עכשיו אפשר לראות מי מוביל בכל שלב בטורניר
        </p>
        <button type="button" onClick={() => setInteractiveInfo((v) => !v)}
                className="flex-none w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold"
                style={{ background: "rgba(179,157,219,.15)", border: "1px solid rgba(179,157,219,.4)", color: "#b39ddb" }}
                title="איך משתמשים?">ⓘ</button>
      </div>
      {interactiveInfo && (
        <div className="rounded-[12px] mb-2 px-3.5 py-3 text-[11.5px] leading-relaxed"
             style={{ background: "rgba(179,157,219,.08)", border: "1px solid rgba(179,157,219,.3)", color: "rgba(232,244,255,.9)" }}>
          <p className="font-bold mb-1" style={{ color: "#b39ddb" }}>איך משתמשים בטבלה האינטראקטיבית?</p>
          <p className="mb-1">1. לחץ על <b>“הפעל”</b> כדי לפתוח את הקטגוריות.</p>
          <p className="mb-1">2. בחר קטגוריה אחת או כמה יחד — הטבלה תדרג מחדש לפי סכום הנקודות שלהן בלבד.</p>
          <p className="mb-1">למשל: בחירת <b>שלב ה-32</b> + <b>שמינית גמר</b> תראה מי הכי חזק בשלב הנוקאוט; <b>מלכי שערים</b> לבד — מי ניחש הכי טוב את הכובשים.</p>
          <p style={{ color: "var(--muted-color)" }}>3. “נקה הכל” או “כבה” מחזירים לדירוג הרגיל.</p>
        </div>
      )}
      <div className="rounded-[14px] mb-3.5 overflow-hidden"
           style={{ background: interactive ? "rgba(124,58,237,.08)" : "rgba(6,6,6,.9)", border: `1px solid ${interactive ? "rgba(179,157,219,.4)" : "rgba(90,130,200,.2)"}` }}>
        <button onClick={() => { setInteractive((v) => !v); if (interactive) setActiveCats([]); }}
                className="w-full flex items-center justify-between px-4 py-3 hover:opacity-90 transition-opacity">
          <div className="flex items-center gap-2">
            <span className="text-[13.5px] font-bold" style={{ color: interactive ? "#b39ddb" : "#E8F4FF" }}>🎛️ טבלה אינטראקטיבית</span>
            <span className="text-[10px]" style={{ color: "var(--muted-color)" }}>דירוג לפי קטגוריות שתבחר</span>
          </div>
          <span className="text-[10px] font-bold px-2.5 py-1 rounded-full"
                style={{ background: interactive ? "rgba(179,157,219,.2)" : "rgba(255,255,255,.06)", color: interactive ? "#b39ddb" : "var(--muted-color)", border: `1px solid ${interactive ? "rgba(179,157,219,.5)" : "var(--line)"}` }}>
            {interactive ? "מופעל · כבה" : "כבוי · הפעל"}
          </span>
        </button>
        {interactive && (
          <div className="px-4 pb-3.5">
            <div className="flex flex-wrap gap-2 mb-2">
              {CATEGORIES.map((c) => {
                const on = activeCats.includes(c.id);
                return (
                  <button key={c.id} type="button"
                          onClick={() => setActiveCats((prev) => on ? prev.filter((x) => x !== c.id) : [...prev, c.id])}
                          className="text-[12px] font-bold rounded-[10px] px-3 py-2 transition-all active:scale-95"
                          style={{
                            background: on ? `${c.color}22` : "rgba(255,255,255,.04)",
                            border: `1.5px solid ${on ? c.color : "rgba(255,255,255,.1)"}`,
                            color: on ? c.color : "var(--muted-color)",
                          }}>
                    {on ? "✓ " : ""}{c.label}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[10.5px]" style={{ color: "var(--muted-color)" }}>
                {activeCats.length === 0 ? "לא נבחרו קטגוריות — מוצג הדירוג הרגיל" : `מדורג לפי ${activeCats.length} קטגוריות`}
              </span>
              {activeCats.length > 0 && (
                <button type="button" onClick={() => setActiveCats([])}
                        className="text-[10.5px] font-bold" style={{ color: "#ff6b5e" }}>נקה הכל</button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Leaderboard table */}
      <div className="rounded-[14px] overflow-hidden"
           style={{ background: "rgba(6,6,6,.92)", border: "1px solid rgba(57,255,20,.2)", boxShadow: "0 0 30px rgba(57,255,20,.08), 0 4px 24px rgba(0,0,0,.6)", backdropFilter: "blur(16px)" }}>
        <div className="font-extrabold text-[15px] px-4 py-3"
             style={{ borderBottom: "1px solid rgba(57,255,20,.15)", background: "rgba(57,255,20,.04)" }}>
          🏅 טבלת מובילים · <span className="font-mono text-[13px]" style={{ color: "#39ff14", textShadow: "0 0 10px rgba(57,255,20,.6)" }}>{participants.length} משתתפים</span>

        </div>
        {filledCount === 0 ? (
          <div className="px-4 py-8 text-center text-[var(--muted-color)] text-[13px]">
            ממתין להזנת תוצאות...
          </div>
        ) : (
          <div className="flex flex-col overflow-x-auto">
            <div className="hidden md:grid items-center px-4 py-2 text-[10px] font-semibold"
                 style={{ gridTemplateColumns: GRID_COLS, color: "var(--muted-color)", background: "rgba(0,0,0,.15)" }}>
              <span>#</span>
              <span className="text-right">משתתף</span>
              <span className="text-center">👟</span>
              <span className="text-center">נבחרות</span>
              <span className="text-center">בתים</span>
              <span className="text-center">רצף</span>
              <span className="text-center">%</span>
              <span className="text-center">סה"כ</span>
            </div>
            {displayBoard.map((p, i) => {
              const isExpanded = expandedParticipant === p.name;
              const shownTotal = (interactive && activeCats.length > 0) ? p.displayTotal : p.total;
              return (
                <div key={p.name}>
                  <button
                    onClick={() => setExpandedParticipant(isExpanded ? null : p.name)}
                    className="w-full flex items-center justify-between gap-2 px-3 md:px-4 py-2 md:py-2.5 md:grid hover:opacity-80 transition-opacity"
                    style={{
                      gridTemplateColumns: GRID_COLS,
                      borderTop: i > 0 ? "1px solid var(--line)" : "none",
                      background: p.name === currentUser ? "rgba(92,200,255,.12)" : i === 0 ? "rgba(245,197,66,.08)" : i === 1 ? "rgba(200,200,200,.04)" : i === 2 ? "rgba(180,120,60,.04)" : "transparent",
                      boxShadow: p.name === currentUser ? "inset 3px 0 0 var(--blue)" : "none",
                    }}>
                    <span className={`font-mono font-black text-sm md:text-base ${
                      i === 0 ? "text-[var(--gold)]" : i === 1 ? "text-[#cfd8dc]" : i === 2 ? "text-[#e0a878]" : "text-[var(--muted-color)]"
                    }`}>
                      {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}
                    </span>
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <Avatar name={p.name} />
                      <span className={`text-[11px] md:text-[14px] truncate ${i < 3 ? "font-bold" : "font-medium"}`}
                            style={p.name === currentUser ? { color: "var(--blue)", fontWeight: 800 } : undefined}>
                        {p.name}
                      </span>
                      {p.name === currentUser && (
                        <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex-none"
                              style={{ background: "rgba(92,200,255,.18)", color: "var(--blue)" }}>אני</span>
                      )}
                      {!(interactive && activeCats.length > 0) && <RankChange change={p.rankChange} />}
                    </div>
                    
                    {/* תצוגת מובייל */}
                    <div className="md:hidden flex items-center gap-3">
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="text-[8px] text-[var(--muted-color)] font-semibold">בולים</span>
                        <span className="text-[11px] font-mono font-black text-[var(--green)]">{p.exact}</span>
                      </div>
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="text-[8px] text-[var(--muted-color)] font-semibold">%כיוון</span>
                        <span className="text-[11px] font-mono font-black"
                              style={{ color: p._played > 0 ? (p._directionHits / p._played >= 0.6 ? "#43d17a" : p._directionHits / p._played >= 0.4 ? "var(--gold)" : "var(--red)") : "var(--muted-color)" }}>
                          {p._played > 0 ? `${Math.round((p._directionHits / p._played) * 100)}%` : "—"}
                        </span>
                      </div>
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="text-[8px] text-[var(--muted-color)] font-semibold">רצף</span>
                        <span className="text-[11px] font-mono font-black"
                              style={{ color: p.streak >= 3 ? "var(--red)" : "var(--muted-color)" }}>
                          {p.streak >= 3 ? `🔥${p.streak}` : p.streak}
                        </span>
                      </div>
                    </div>
                    
                    <div className="hidden md:flex items-center justify-center text-[11px]">
                      <span className="font-mono font-black text-[12px]"
                            style={{ color: p.bonus.scorerPts > 0 ? "var(--blue)" : "var(--muted-color)" }}>
                        {p.bonus.scorerPts}
                      </span>
                    </div>
                    <div className="hidden md:flex items-center justify-center">
                      <span className="font-mono font-black text-[12px]"
                            style={{ color: p.bonus.myTeamPts > 0 ? "var(--green)" : "var(--muted-color)" }}>
                        {p.bonus.myTeamPts}
                      </span>
                    </div>
                    <div className="hidden md:flex items-center justify-center">
                      <span className="font-mono font-black text-[12px]"
                            style={{ color: p.bonus.groupPts > 0 ? "var(--gold)" : "var(--muted-color)" }}>
                        {p.bonus.groupPts}
                      </span>
                    </div>
                    <div className="hidden md:flex items-center justify-center">
                      <span className="font-mono font-black text-[12px]"
                            style={{ color: p.streak >= 3 ? "var(--red)" : "var(--muted-color)" }}>
                        {p.streak >= 3 ? `🔥${p.streak}` : p.streak}
                      </span>
                    </div>
                    <div className="hidden md:flex items-center justify-center">
                      {p._played > 0 ? (
                        <span className="font-mono font-bold text-[11px]"
                              style={{ color: p._directionHits / p._played >= 0.6 ? "#43d17a" : p._directionHits / p._played >= 0.4 ? "var(--gold)" : "var(--red)" }}>
                          {Math.round((p._directionHits / p._played) * 100)}%
                        </span>
                      ) : (
                        <span className="font-mono text-[11px]" style={{ color: "var(--muted-color)" }}>—</span>
                      )}
                    </div>
                    <div className="flex items-center justify-end md:justify-center gap-2">
                      {p.livePts !== null && (
                        <span className="font-mono font-bold text-[10px] px-1.5 py-0.5 rounded-full animate-pulse flex-none"
                              title="נקודות מהמשחק החי כרגע"
                              style={{ background: "rgba(255,94,87,.15)", color: "var(--red)", border: "1px solid rgba(255,94,87,.4)" }}>
                          ⚡{p.livePts > 0 ? `+${p.livePts}` : "0"}
                        </span>
                      )}
                      <span className={`font-mono font-black text-[13px] md:text-[17px] flex-shrink-0 ${
                        i === 0 ? "text-[var(--gold)]" : i === 1 ? "text-[#cfd8dc]" : i === 2 ? "text-[#e0a878]" : "text-[var(--txt)]"
                      }`}>
                        {shownTotal}
                      </span>
                      <ChevronDown size={16} className={`flex-shrink-0 transition-transform md:hidden ${isExpanded ? "rotate-180" : ""}`} style={{ color: "var(--muted-color)" }} />
                    </div>
                  </button>
                  {isExpanded && <ParticipantExpansion participant={p} scores={scores} matchStatuses={matchStatuses} onNavigateToMatch={onNavigateToMatch} semisActual={bonusContext?.semisActual || []} finalsActual={bonusContext?.finalsActual || []} />}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Progress chart — below the table */}
      {filledCount > 0 && (
        <ProgressChart scores={scores} currentUser={currentUser} />
      )}

    </div>
  );
}