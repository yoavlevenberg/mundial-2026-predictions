import { IMAGES } from "@/config/images";
import { SafeImg, AvatarImg } from "@/components/mundial/SafeImg";
const TROPHY_URL = IMAGES.trophy;
const BADGE_URL = IMAGES.badge;
const STADIUM_URL = IMAGES.stadium;

import { useState, useEffect } from "react";
import { participantPredictions, leaderboardMatches, myTeamsRaw, participantScorers } from "@/data/extraData";
import { matchesData } from "@/data/matchesData";
import { db } from "@/lib/dataStore";
import AvatarScorerPicker, { TEAM_AVATARS } from "@/components/mundial/AvatarScorerPicker";
import { calcPoints } from "@/lib/scoring";

const HEX_CLIP = "polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)";
const SCORER_FLAGS = {
  "אמבפה": "🇫🇷", "קיין": "🏴󠁧󠁢󠁥󠁮󠁧󠁿", "האלנד": "🇳🇴", "מיקל אויארסבאל": "🇪🇸", "אויארסבאל": "🇪🇸",
  "אוליסה": "🇫🇷", "ראפיניה": "🇧🇷", "חוליאן אלברז": "🇦🇷", "חוליאן אלברס": "🇦🇷", "דרווין נונייס": "🇺🇾",
  "דני אולמו": "🇪🇸", "ברונו פרננדס": "🇵🇹", "קאי האברץ": "🇩🇪", "לאמין יאמאל": "🇪🇸",
};
const dateKeyNum = (d) => { if (!d) return 0; const [dd, mm] = String(d).split("/").map(Number); return (mm || 0) * 100 + (dd || 0); };

function calcStreak(name, scoresMap) {
  if (!name || !participantPredictions[name]) return 0;
  const preds = participantPredictions[name];
  const seq = [];
  leaderboardMatches.forEach((m) => {
    const actual = scoresMap[m.id];
    const pred = preds[m.id];
    if (!pred || !actual || actual[0] === "" || actual[1] === "") return;
    const pH = Number(pred[0]), pA = Number(pred[1]);
    const aH = Number(actual[0]), aA = Number(actual[1]);
    let pts;
    if (pH === aH && pA === aA) pts = (aH + aA) >= 4 ? 4 : 3;
    else { const pDir = pH > pA ? 1 : pH < pA ? -1 : 0; const aDir = aH > aA ? 1 : aH < aA ? -1 : 0; pts = pDir === aDir ? 2 : 0; }
    seq.push(pts);
  });
  let streak = 0;
  for (let k = seq.length - 1; k >= 0; k--) { if (seq[k] >= 2) streak++; else break; }
  return streak;
}

function ParticipantsList({ isOpen, onClose }) {
  const participants = Object.keys(participantPredictions).sort((a, b) => a.localeCompare(b, "he"));
  
  if (!isOpen) return null;
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
         style={{ background: "rgba(0,0,0,.7)", backdropFilter: "blur(8px)" }}>
      <div className="rounded-[16px] max-w-[320px] max-h-[70vh] overflow-hidden"
           style={{ background: "var(--panel-solid)", border: "1px solid var(--border-color)" }}>
        <div className="flex items-center justify-between px-4 py-3"
             style={{ borderBottom: "1px solid var(--border-color)", background: "rgba(255,255,255,.03)" }}>
          <span className="font-bold">👥 כל המשתתפים</span>
          <button onClick={onClose} className="text-2xl leading-none cursor-pointer">✕</button>
        </div>
        <div className="overflow-y-auto custom-scrollbar" style={{ maxHeight: "calc(70vh - 50px)" }}>
          {participants.map((name, i) => (
            <div key={name} className="px-4 py-2 text-[13px] flex items-center gap-2"
                 style={{ borderTop: i > 0 ? "1px solid var(--line)" : "none" }}>
              <span className="font-mono text-[var(--muted-color)] w-6 text-right">{i + 1}</span>
              <span>{name}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function getNextMatch() {
  const today = new Date("2026-06-09");
  const upcoming = matchesData.find((m) => {
    const [day, month, year] = m.date.split("/").map(Number);
    const matchDate = new Date(year, month - 1, day);
    return matchDate >= today;
  });
  return upcoming;
}

export default function Header({ onTabChange, identity, rank, totalPts, bulls }) {
  const [profileAvatar, setProfileAvatar] = useState(() => identity ? (localStorage.getItem(`mundial_avatar_${identity}`) || null) : null);
  const [showPicker, setShowPicker] = useState(false);
  useEffect(() => {
    setProfileAvatar(identity ? (localStorage.getItem(`mundial_avatar_${identity}`) || null) : null);
  }, [identity]);
  const handleSelectAvatar = (scorerKey) => {
    setProfileAvatar(scorerKey);
    const key = `mundial_avatar_${identity}`;
    if (scorerKey) localStorage.setItem(key, scorerKey);
    else localStorage.removeItem(key);
    window.dispatchEvent(new StorageEvent("storage", { key, newValue: scorerKey || null }));
  };
  const [showParticipants, setShowParticipants] = useState(false);
  const [scores, setScores] = useState({});
  const nextMatch = getNextMatch();

  // derived: current round, personal success% + last-round gain + rank change
  const hasVal = (s) => s && String(s[0]) !== "" && String(s[1]) !== "";
  const finishedCount = Object.values(scores).filter(hasVal).length;
  let pct = null, lastGain = null, rankArrow = null;
  if (identity && participantPredictions[identity]) {
    let dir = 0, played = 0;
    leaderboardMatches.forEach((m) => {
      const a = scores[m.id], p = participantPredictions[identity][m.id];
      if (!p || !hasVal(a)) return;
      const x = calcPoints(p, [Number(a[0]), Number(a[1])]);
      if (x === null) return;
      played++; if (x >= 2) dir++;
    });
    if (played > 0) pct = Math.round((dir / played) * 100);
    const fin = leaderboardMatches.filter((m) => hasVal(scores[m.id]));
    if (fin.length) {
      const lastD = fin.reduce((mx, m) => Math.max(mx, dateKeyNum(m.date)), 0);
      let g = 0, c = 0;
      fin.filter((m) => dateKeyNum(m.date) === lastD).forEach((m) => {
        const p = participantPredictions[identity][m.id];
        if (!p) return;
        const x = calcPoints(p, [Number(scores[m.id][0]), Number(scores[m.id][1])]);
        if (x !== null) { g += x; c++; }
      });
      if (c > 0) lastGain = g;
    }
    if (rank) {
      try {
        const prev = JSON.parse(localStorage.getItem("mundial_prev_ranks") || "{}");
        if (prev[identity] !== undefined) {
          const ch = prev[identity] - (rank - 1);
          rankArrow = ch > 0 ? { t: `▲${ch}`, c: "#43d17a" } : ch < 0 ? { t: `▼${Math.abs(ch)}`, c: "#ff6b5e" } : null;
        }
      } catch { /* ignore */ }
    }
  }

  useEffect(() => {
    const load = async () => {
      const results = await db.entities.MatchResult.list(null, 500);
      const map = {};
      leaderboardMatches.forEach((m) => { map[m.id] = ["", ""]; });
      results.forEach((r) => { map[r.match_id] = [String(r.home_score), String(r.away_score)]; });
      setScores(map);
    };
    load();
    const unsub = db.entities.MatchResult.subscribe(() => load());
    return () => unsub();
  }, []);

  const streak = calcStreak(identity, scores);
  
  return (
    <header className="text-center mb-6 pt-0 relative overflow-hidden rounded-[20px]"
            style={{ background: "rgba(0,0,0,.0)" }}>

      {/* Stadium panoramic banner */}
      <div className="relative w-full overflow-hidden rounded-[18px] mb-4"
           style={{ height: "clamp(120px, 28vw, 200px)" }}>
        <SafeImg
          src={STADIUM_URL}
          alt="Stadium"
          className="w-full h-full object-cover object-center"
          style={{ filter: "brightness(.5) saturate(0.6)" }}
        />
        {/* Gradient overlay */}
        <div className="absolute inset-0"
             style={{ background: "linear-gradient(to bottom, rgba(0,0,0,.3) 0%, rgba(5,20,10,.7) 60%, rgba(3,3,3,.98) 100%)" }} />
        {/* WC2026 top accent line */}
        <div className="absolute top-0 left-0 right-0 h-[2px]"
             style={{ background: "linear-gradient(90deg, transparent, #C8102E, #003DA5, #C8102E, transparent)", opacity: 0.9 }} />

        {/* Floating badge top-right */}
        <SafeImg
          src={BADGE_URL}
          alt="WC2026 badge"
          className="absolute top-3 left-3 object-contain opacity-80"
          style={{ width: "clamp(36px,7vw,54px)", height: "clamp(36px,7vw,54px)",
                   filter: "drop-shadow(0 2px 8px rgba(245,197,66,.5))" }}
        />
        <SafeImg
          src={BADGE_URL}
          alt="WC2026 badge"
          className="absolute top-3 right-3 object-contain opacity-80"
          style={{ width: "clamp(36px,7vw,54px)", height: "clamp(36px,7vw,54px)",
                   filter: "drop-shadow(0 2px 8px rgba(245,197,66,.5))" }}
        />

        {/* Subtitle on stadium */}
        <div className="absolute bottom-3 left-0 right-0 text-center">
          <span className="font-mono tracking-[3px] uppercase"
                 style={{ fontSize: "clamp(8px,2vw,11px)", color: "#E8C46A", textShadow: "0 0 12px rgba(201,168,76,.7)" }}>
            FIFA World Cup 2026 · טופס ניחושים
          </span>
        </div>
      </div>

      {/* Personal card (365-style) OR trophy+title */}
      {identity ? (
        <div className="relative mb-4 px-1" style={{ paddingTop: 44 }}>
          {showPicker && (
            <AvatarScorerPicker
              currentAvatar={profileAvatar}
              avatarColor="#E8C46A"
              onSelect={handleSelectAvatar}
              onClose={() => setShowPicker(false)}
            />
          )}
          {/* Profile avatar — overlapping circle, top center */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 z-10" style={{ width: 88, height: 88 }}>
            <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center"
                 style={{ border: "3px solid rgba(232,196,106,.75)", boxShadow: "0 6px 24px rgba(0,0,0,.5), 0 0 20px rgba(232,196,106,.25)", background: "rgba(232,196,106,.14)" }}>
              {profileAvatar && TEAM_AVATARS[profileAvatar] ? (
                <AvatarImg src={TEAM_AVATARS[profileAvatar].img} flag={TEAM_AVATARS[profileAvatar].flag} alt={profileAvatar} className="w-full h-full object-cover object-top" />
              ) : (
                <span className="text-[34px] font-black" style={{ color: "#E8C46A" }}>{identity.charAt(0)}</span>
              )}
            </div>
            <button type="button" onClick={() => setShowPicker(true)}
                    className="absolute bottom-0 -left-1 text-[12px] w-7 h-7 rounded-full flex items-center justify-center z-20"
                    style={{ background: "rgba(2,6,20,.95)", border: "1px solid rgba(232,196,106,.45)" }}
                    title="בחר תמונת פרופיל">✏️</button>
          </div>

          {/* Card */}
          <div className="rounded-[20px] pt-[52px] pb-3 px-3"
               style={{ background: "linear-gradient(180deg, rgba(16,26,52,.92), rgba(8,14,32,.95))", border: "1px solid rgba(90,130,200,.25)", boxShadow: "0 10px 40px rgba(0,0,0,.45)" }}>

            {/* Name */}
            <h1 className="text-center font-heading font-black mb-3 truncate"
                style={{ fontSize: "clamp(20px,5.6vw,30px)", color: "#E8F4FF", textShadow: "0 2px 16px rgba(0,0,0,.7)" }}>
              {identity}
            </h1>

            {/* Teams (right) + Scorers (left) */}
            {(() => {
              const pIdx = Object.keys(participantPredictions).indexOf(identity);
              const teams = pIdx >= 0 ? [myTeamsRaw.first[pIdx], myTeamsRaw.second[pIdx]].filter(Boolean) : [];
              const sc = participantScorers[identity];
              const scorers = sc ? [sc.first, sc.second].filter(Boolean) : [];
              const Circle = ({ children }) => (
                <div className="w-11 h-11 rounded-full flex items-center justify-center text-[24px]"
                     style={{ background: "rgba(255,255,255,.07)", border: "1.5px solid rgba(160,195,230,.3)" }}>
                  {children}
                </div>
              );
              return (
                <div className="flex items-start justify-between gap-2">
                  {/* right side (RTL first) — my teams */}
                  <div className="flex flex-col items-center gap-1 flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      {teams.map((tm) => <Circle key={tm}>{TEAM_AVATARS[tm]?.flag || tm.charAt(0)}</Circle>)}
                    </div>
                    <span className="text-[12px] font-bold truncate max-w-full" style={{ color: "#E8F4FF" }}>{teams.join(" · ")}</span>
                    <span className="text-[10.5px]" style={{ color: "var(--muted-color)" }}>הנבחרות שלי</span>
                  </div>
                  {/* left side — my scorers */}
                  <div className="flex flex-col items-center gap-1 flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      {scorers.map((s) => <Circle key={s}>{SCORER_FLAGS[s] || "⚽"}</Circle>)}
                    </div>
                    <span className="text-[12px] font-bold truncate max-w-full" style={{ color: "#E8F4FF" }}>{scorers.join(" · ")}</span>
                    <span className="text-[10.5px]" style={{ color: "var(--muted-color)" }}>מלכי השערים</span>
                  </div>
                </div>
              );
            })()}

            {/* Divider */}
            <div className="h-px my-3" style={{ background: "rgba(160,195,230,.18)" }} />

            {/* Bottom stats: מיקום · נקודות · בולים · נק' במחזור האחרון */}
            <div className="grid grid-cols-4 gap-1">
              {[
                { v: rank != null ? String(rank) : "—", extra: rankArrow, l: "מיקום" },
                { v: totalPts != null ? String(totalPts) : "—", l: "נקודות" },
                { v: bulls != null ? String(bulls) : "—", l: "בולים" },
                { v: lastGain != null ? (lastGain > 0 ? `+${lastGain}` : String(lastGain)) : "—", l: "במחזור האחרון", c: lastGain > 0 ? "#43d17a" : undefined },
              ].map((s) => (
                <div key={s.l} className="flex flex-col items-center gap-0.5">
                  <span className="font-mono font-black flex items-center gap-1" style={{ fontSize: "clamp(17px,4.6vw,24px)", color: s.c || "#E8F4FF" }}>
                    {s.v}
                    {s.extra && <span style={{ color: s.extra.c, fontSize: "0.6em" }}>{s.extra.t}</span>}
                  </span>
                  <span className="text-[10.5px] text-center leading-tight" style={{ color: "var(--muted-color)" }}>{s.l}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
      <div className="flex items-center justify-center gap-2 md:gap-6 mb-4 px-2">
        {/* Trophy */}
        <div className="flex-none relative hidden sm:block"
             style={{ width: "clamp(60px,12vw,110px)", height: "clamp(60px,12vw,110px)" }}>
          <div className="absolute inset-0 rounded-full"
               style={{ background: "radial-gradient(circle, rgba(57,255,20,.25) 0%, rgba(124,58,237,.15) 50%, transparent 70%)",
                        filter: "blur(12px)", transform: "scale(1.2)" }} />
          <SafeImg src={TROPHY_URL} alt="World Cup Trophy" className="relative w-full h-full object-contain"
               style={{ filter: "drop-shadow(0 4px 24px rgba(201,168,76,.6)) drop-shadow(0 2px 8px rgba(0,0,0,.8))" }} />
        </div>
        <div className="flex flex-col items-start gap-0.5 md:gap-1">
          <h1 className="font-heading font-black leading-[1.05] tracking-tight text-right"
              style={{ fontSize: "clamp(18px, 5vw, 42px)", color: "#E8F4FF", textShadow: "0 0 30px rgba(0,100,220,.5), 0 2px 20px rgba(0,0,0,.8)" }}>
            סטטיסטיקות <span style={{ color: "#E8C46A", textShadow: "0 0 24px rgba(201,168,76,.8), 0 0 8px rgba(201,168,76,.4)" }}>הטופס</span>
          </h1>
          <p className="font-mono text-right" style={{ fontSize: "clamp(9px,2.2vw,12px)", color: "rgba(140,180,220,.6)" }}>
            מונדיאל 2026 · ניחושים וסטטיסטיקות
          </p>
        </div>
      </div>
      )}

      {/* Divider */}
      <div className="flex items-center gap-2 px-1 mb-4">
      <div className="flex-1 h-px" style={{ background: "linear-gradient(to right, transparent, rgba(200,16,46,.6))" }} />
      <span className="text-[16px]" style={{ filter: "drop-shadow(0 0 8px rgba(201,168,76,.8))" }}>⚽</span>
      <div className="flex-1 h-px" style={{ background: "linear-gradient(to left, transparent, rgba(0,61,165,.6))" }} />
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-2 px-2">
        {[
          identity
            ? { value: streak >= 3 ? `🔥${streak}` : String(streak), label: "רצף נוכחי", color: streak >= 3 ? "#ff6b5e" : streak > 0 ? "#E8C46A" : "rgba(255,255,255,.4)", icon: streak >= 3 ? "🔥" : "📈", action: () => onTabChange("home"), subtext: streak >= 3 ? "רצף חם!" : streak > 0 ? "ניחושים נכונים" : finishedCount > 0 ? "הניחוש האחרון לא פגע" : "טרם הוזנו תוצאות", neon: streak >= 3 ? "rgba(255,80,50,.3)" : "rgba(201,168,76,.2)" }
            : { value: "40", label: "משתתפים", color: "#F5D060", icon: "👥", action: () => setShowParticipants(true), subtext: "לחץ לרשימה", neon: "rgba(245,208,96,.28)" },
          { value: `${finishedCount}/104`, label: "מחזור", color: "#4DD8FF", icon: "⚽", action: () => onTabChange("matches"), subtext: nextMatch ? `${nextMatch.home} vs ${nextMatch.away}` : null, neon: "rgba(0,160,255,.28)" },
          { value: "טבלה", label: "מובילים", color: "#F5D060", icon: "🥇", action: () => onTabChange("board"), subtext: "לחץ לצפייה", neon: "rgba(245,208,96,.28)" },
        ].map(({ value, label, color, icon, action, subtext, neon }) => (
          <button key={label} onClick={action}
               className="flex flex-col items-center py-3 md:py-4 px-1 rounded-[14px] relative overflow-hidden transition-all cursor-pointer hover:brightness-110 active:scale-95"
               style={{
                  background: "rgba(255,255,255,.06)",
                  border: `1.5px solid ${neon.replace(".28)", ".55)")}`,
                  boxShadow: `0 0 20px ${neon}, 0 4px 12px rgba(0,0,0,.3)`,
                  backdropFilter: "blur(12px)",
                }}>
            <span className="text-[22px] md:text-[26px] mb-0.5" style={{ filter: `drop-shadow(0 0 8px ${color})` }}>{icon}</span>
            <span className="font-mono font-black" style={{ fontSize: "clamp(15px,4vw,26px)", color, textShadow: `0 0 14px ${color}` }}>{value}</span>
            <span className="font-bold" style={{ fontSize: "clamp(10px,2.2vw,13px)", color: "rgba(255,255,255,.65)" }}>{label}</span>
            {subtext && <span className="mt-0.5 leading-tight text-center line-clamp-1" style={{ fontSize: "clamp(8px,1.8vw,10px)", color: "rgba(255,255,255,.4)" }}>{subtext}</span>}
          </button>
        ))}
      </div>

      <ParticipantsList isOpen={showParticipants} onClose={() => setShowParticipants(false)} />
    </header>
  );
}