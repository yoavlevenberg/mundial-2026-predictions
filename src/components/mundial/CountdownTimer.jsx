import { useState, useEffect } from "react";
import { matchesData } from "@/data/matchesData";
import { db } from "@/lib/dataStore";

const LIVE_DURATION_MS = 3.5 * 60 * 60 * 1000;

export default function CountdownTimer() {
  const [countdown, setCountdown] = useState(null);
  const [nextMatch, setNextMatch] = useState(null);
  const [liveMatches, setLiveMatches] = useState([]);
  const [results, setResults] = useState({});

  useEffect(() => {
    const load = async () => {
      const list = await db.entities.MatchResult.list(null, 500);
      const map = {};
      list.forEach((r) => { map[r.match_id] = r; });
      setResults(map);
    };
    load();
    const unsub = db.entities.MatchResult.subscribe(() => load());
    return unsub;
  }, []);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const live = [];
      let upcomingMatch = null;

      for (const match of matchesData) {
        if (!match.time) continue; // skip knockout matches without time
        const [day, month] = match.date.split("/").map(Number);
        const [hours, minutes] = match.time.split(":").map(Number);
        const matchDate = new Date(2026, month - 1, day, hours, minutes, 0);
        const id = parseInt(match.num, 10);
        const dbStatus = results[id]?.status;

        const isDbLive = dbStatus === "IN_PLAY" || dbStatus === "PAUSED";
        const isDbFinished = dbStatus === "FINISHED";
        const isFallbackLive = !dbStatus && matchDate <= now && now - matchDate < LIVE_DURATION_MS;

        if (!isDbFinished && (isDbLive || isFallbackLive)) {
          live.push(match);
        } else if (!upcomingMatch && matchDate > now && !isDbLive) {
          upcomingMatch = match;
        }
      }

      setLiveMatches(live);
      setNextMatch(upcomingMatch);

      if (upcomingMatch && live.length === 0) {
        const [day, month] = upcomingMatch.date.split("/").map(Number);
        const [hours, minutes] = upcomingMatch.time.split(":").map(Number);
        const matchDate = new Date(2026, month - 1, day, hours, minutes, 0);
        const diff = matchDate - now;
        if (diff > 0) {
          setCountdown({
            d: Math.floor(diff / 86400000),
            h: Math.floor((diff % 86400000) / 3600000),
            m: Math.floor((diff % 3600000) / 60000),
            s: Math.floor((diff % 60000) / 1000),
          });
        } else {
          setCountdown(null);
        }
      } else {
        setCountdown(null);
      }
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [results]);

  const pad = (n) => String(n).padStart(2, "0");

  const scrollToMatch = (match) => {
    document.getElementById(`match-${match.num}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  // משחקים לייב
  if (liveMatches.length > 0) {
    return (
      <div className="flex flex-col gap-3 mb-5">
        {liveMatches.map((liveMatch) => {
          const result = results[parseInt(liveMatch.num, 10)];
          return (
            <div key={liveMatch.num}
                 className="rounded-[16px] p-5 border backdrop-blur-lg overflow-hidden cursor-pointer"
                 onClick={() => scrollToMatch(liveMatch)}
                 style={{
                   background: "linear-gradient(135deg, rgba(255,94,87,.14) 0%, rgba(67,209,122,.08) 100%)",
                   borderColor: "var(--red)",
                   boxShadow: "0 8px 24px rgba(255,94,87,.12), inset 0 1px 0 rgba(255,255,255,.05)"
                 }}>
              <div className="text-center">
                <p className="text-[11px] mb-3 font-mono tracking-wider uppercase inline-flex items-center gap-2"
                   style={{ color: "var(--red)" }}>
                  <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: "var(--red)", boxShadow: "0 0 8px var(--red)" }} />
                  LIVE · משחק חי עכשיו · #{liveMatch.num}
                </p>
                <div className="flex items-center justify-center gap-1.5 md:gap-3 px-2 md:px-3 py-4 md:py-5 rounded-xl flex-nowrap" style={{ background: "rgba(0,0,0,.25)" }}>
                  <img src={`https://flagcdn.com/w40/${getCountryCode(liveMatch.home)}.png`} alt={liveMatch.home} className="h-6 md:h-8 rounded-md shadow-lg flex-none" />
                  <div className="flex flex-col items-center gap-0.5 flex-1 min-w-0">
                    <span className="text-[12px] md:text-[16px] font-bold truncate w-full text-center">{liveMatch.home}</span>
                  </div>
                  <span dir="ltr" className="font-mono font-black text-[20px] md:text-[32px] px-2 md:px-3 py-1 rounded-xl border-2 flex-none whitespace-nowrap"
                        style={{ color: "var(--green)", background: "rgba(0,0,0,.3)", borderColor: "rgba(67,209,122,.4)" }}>
                    {result ? `${result.away_score} : ${result.home_score}` : "0 : 0"}
                  </span>
                  <div className="flex flex-col items-center gap-0.5 flex-1 min-w-0">
                    <span className="text-[12px] md:text-[16px] font-bold truncate w-full text-center">{liveMatch.away}</span>
                  </div>
                  <img src={`https://flagcdn.com/w40/${getCountryCode(liveMatch.away)}.png`} alt={liveMatch.away} className="h-6 md:h-8 rounded-md shadow-lg flex-none" />
                </div>
                <p className="text-[10px] text-[var(--muted-color)] mt-2 font-mono">{liveMatch.date} {liveMatch.time}</p>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  if (nextMatch && countdown) {
    return (
      <div className="rounded-[16px] p-6 mb-5 border backdrop-blur-lg overflow-hidden cursor-pointer"
           onClick={() => scrollToMatch(nextMatch)}
           style={{
             background: "linear-gradient(135deg, rgba(245,197,66,.12) 0%, rgba(67,209,122,.08) 100%)",
             borderColor: "var(--gold)",
             boxShadow: "0 8px 24px rgba(245,197,66,.1), inset 0 1px 0 rgba(255,255,255,.05)"
           }}>
         <div className="text-center">
           <p className="text-[11px] text-[var(--muted-color)] mb-4 font-mono tracking-wider uppercase">⏱️ הספירה לאחור</p>

           <div className="flex items-center justify-center gap-1.5 md:gap-3 mb-3 px-2 md:px-3 py-2.5 rounded-xl flex-nowrap" style={{ background: "rgba(0,0,0,.2)" }}>
             <img src={`https://flagcdn.com/w40/${getCountryCode(nextMatch.home)}.png`} alt={nextMatch.home} className="h-6 md:h-8 rounded-md shadow-lg flex-none" />
             <div className="flex flex-col items-center gap-0.5 flex-1 min-w-0">
               <span className="text-[12px] md:text-[16px] font-bold truncate w-full text-center">{nextMatch.home}</span>
               <span className="text-[10px] text-[var(--muted-color)] whitespace-nowrap">{nextMatch.date} {nextMatch.time}</span>
             </div>
             <span className="text-[var(--gold)] font-black text-sm flex-none">⚽</span>
             <div className="flex flex-col items-center gap-0.5 flex-1 min-w-0">
               <span className="text-[12px] md:text-[16px] font-bold truncate w-full text-center">{nextMatch.away}</span>
               <span className="text-[10px] text-[var(--muted-color)] whitespace-nowrap">משחק #{nextMatch.num}</span>
             </div>
             <img src={`https://flagcdn.com/w40/${getCountryCode(nextMatch.away)}.png`} alt={nextMatch.away} className="h-6 md:h-8 rounded-md shadow-lg flex-none" />
           </div>

           <div className="grid grid-cols-4 gap-2 md:gap-4">
             {[
               { val: countdown.s, label: "שנייה", color: "var(--red)", bg: "rgba(255,107,94,.15)" },
               { val: countdown.m, label: "דקה",   color: "var(--blue)", bg: "rgba(92,200,255,.15)" },
               { val: countdown.h, label: "שעה",   color: "var(--green)", bg: "rgba(67,209,122,.15)" },
               { val: countdown.d, label: "יום",   color: "var(--gold)", bg: "rgba(245,197,66,.15)" },
             ].map(({ val, label, color, bg }) => (
               <div key={label} className="rounded-[12px] px-2 py-3 md:px-4 md:py-4 border"
                    style={{ background: bg, borderColor: color }}>
                 <span className="text-[24px] md:text-[32px] font-black leading-none" style={{ color }}>{pad(val)}</span>
                 <div className="text-[10px] md:text-[11px] text-[var(--muted-color)] mt-1 font-semibold">{label}</div>
               </div>
             ))}
           </div>
         </div>
       </div>
     );
  }

  return (
    <div className="rounded-[16px] p-6 mb-5 border backdrop-blur-lg overflow-hidden"
         style={{
           background: "linear-gradient(135deg, rgba(92,200,255,.12) 0%, rgba(67,209,122,.08) 100%)",
           borderColor: "var(--blue)",
           boxShadow: "0 8px 24px rgba(92,200,255,.1), inset 0 1px 0 rgba(255,255,255,.05)"
         }}>
       <div className="text-center">
         <p className="text-[11px] text-[var(--muted-color)] mb-4 font-mono tracking-wider uppercase">⏱️ סטטוס המשחקים</p>
         <p className="text-[14px] font-bold text-[var(--blue)] mb-2">אין משחקים קרובים כרגע</p>
         <p className="text-[12px] text-[var(--muted-color)]">השעון יופיע כאשר יהיה משחק קרוב 🏟️</p>
       </div>
     </div>
  );
}

const countryCodes = {
  "מקסיקו": "mx", "דרום אפריקה": "za", "דרום קוריאה": "kr", "צ'כיה": "cz", "קנדה": "ca", "בוסניה": "ba",
  'ארה"ב': "us", "פרגוואי": "py", "קטאר": "qa", "שווייץ": "ch", "ברזיל": "br", "מרוקו": "ma", "האיטי": "ht",
  "סקוטלנד": "gb-sct", "אוסטרליה": "au", "טורקיה": "tr", "גרמניה": "de", "קוראסאו": "cw", "הולנד": "nl",
  "יפן": "jp", "חוף השנהב": "ci", "אקוודור": "ec", "שוודיה": "se", "תוניסיה": "tn", "ספרד": "es",
  "קאבו ורדה": "cv", "בלגיה": "be", "מצרים": "eg", "ערב הסעודית": "sa", "אורוגוואי": "uy", "איראן": "ir",
  "ניו זילנד": "nz", "צרפת": "fr", "סנגל": "sn", "עיראק": "iq", "נורווגיה": "no", "ארגנטינה": "ar",
  "אלג'יריה": "dz", "אוסטריה": "at", "ירדן": "jo", "פורטוגל": "pt", "קונגו": "cd", "אנגליה": "gb-eng",
  "קרואטיה": "hr", "גאנה": "gh", "פנמה": "pa", "אוזבקיסטן": "uz", "קולומביה": "co",
};

function getCountryCode(name) {
  return countryCodes[name] || "un";
}