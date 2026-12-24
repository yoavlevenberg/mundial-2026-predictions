import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { participantPredictions, leaderboardMatches } from "@/data/extraData";

const HEX_CLIP = "polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)";
import { calcPoints } from "@/lib/scoring";
import { db } from "@/lib/dataStore";
import Flag from "@/components/mundial/Flag";
import CompareSearch from "@/components/mundial/CompareSearch";
import CommunityComparisonTable from "@/components/mundial/CommunityComparisonTable";

const MATCH_LIST = leaderboardMatches; // { id, date, home, away }

const pointsStyle = {
  4: { bg: "rgba(245,197,66,.2)", color: "var(--gold)", label: "מדויק" },
  3: { bg: "rgba(92,200,255,.2)", color: "#5cc8ff", label: "מדויק" },
  2: { bg: "rgba(67,209,122,.2)", color: "#43d17a", label: "כיוון" },
  0: { bg: "rgba(255,107,94,.15)", color: "var(--red)", label: "טעות" }
};

export default function MyPredictions({ currentUser }) {
  const [name, setName] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [actualScores, setActualScores] = useState({});
  const [openSuggestions, setOpenSuggestions] = useState(false);
  const [compareWith, setCompareWith] = useState("");
  const [viewMode, setViewMode] = useState("personal"); // "personal" | "community"

  useEffect(() => {
    if (currentUser && participantPredictions[currentUser]) {
      setName(currentUser);
      setSubmitted(currentUser);
    }
  }, [currentUser]);

  useEffect(() => {
    const load = async () => {
      const results = await db.entities.MatchResult.list(null, 500);
      const map = {};
      leaderboardMatches.forEach((m) => {map[m.id] = ["", ""];});
      results.forEach((r) => {map[r.match_id] = [String(r.home_score), String(r.away_score)];});
      setActualScores(map);
    };
    load();
    const unsub = db.entities.MatchResult.subscribe(() => load());
    return () => unsub();
  }, []);

  const allNames = Object.keys(participantPredictions);
  const predictions = submitted ? participantPredictions[submitted] : null;
  const comparePreds = compareWith ? participantPredictions[compareWith] : null;
  const notFound = submitted && !predictions;
  const suggestions = name.trim() ? allNames.filter((n) => n.includes(name.trim())) : [];

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(name.trim());
    setOpenSuggestions(false);
    setViewMode("personal");
  };

  const handleSelectSuggestion = (selectedName) => {
    setName(selectedName);
    setSubmitted(selectedName);
    setOpenSuggestions(false);
    setViewMode("personal");
  };

  // Compute summary stats
  const computeStats = (preds) => {
    let total = 0,exact = 0,direction = 0,wrong = 0,pending = 0;
    MATCH_LIST.forEach((m) => {
      const pred = preds[m.id];
      const actual = actualScores[m.id];
      if (!pred) return;
      const pts = calcPoints(pred, actual);
      if (pts === null) {pending++;return;}
      total += pts;
      if (pts >= 3) exact++;else
      if (pts === 2) direction++;else
      wrong++;
    });
    return { total, exact, direction, wrong, pending };
  };
  const stats = predictions ? computeStats(predictions) : null;
  const compareStats = comparePreds ? computeStats(comparePreds) : null;

  return (
    <div>
      {/* Search form */}
      <form onSubmit={handleSubmit} className="flex gap-2 mb-4 relative">
        <div className="flex-1 relative">
          <input
            type="text"
            placeholder="הכנס את שמך כפי שהופיע בטופס..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            onFocus={() => setOpenSuggestions(true)}
            onBlur={() => setTimeout(() => setOpenSuggestions(false), 150)}
            className="w-full px-4 py-2.5 rounded-[12px] border text-sm text-[var(--txt)] placeholder-[var(--muted-color)] focus:outline-none focus:border-[var(--gold)]"
            style={{ background: "var(--panel)", borderColor: "var(--border-color)" }}
            dir="rtl" />
          
          {/* Autocomplete dropdown */}
          {openSuggestions && suggestions.length > 0 &&
          <div className="absolute top-full right-0 left-0 mt-1 rounded-[12px] border overflow-hidden z-10"
          style={{ background: "var(--panel)", borderColor: "var(--border-color)", boxShadow: "0 4px 12px rgba(0,0,0,.3)" }}>
              {suggestions.slice(0, 8).map((suggestion) =>
            <button
              key={suggestion}
              type="button"
              onMouseDown={() => handleSelectSuggestion(suggestion)}
              className="w-full px-4 py-2.5 text-right text-sm hover:bg-white/[.08] transition-colors border-t first:border-t-0"
              style={{ borderColor: "var(--border-color)", color: "var(--txt)" }}>
              
                  {suggestion}
                </button>
            )}
            </div>
          }
        </div>
        <button
          type="submit"
          className="px-5 py-2.5 rounded-[12px] font-bold text-sm transition-all active:scale-95"
          style={{ background: "rgba(245,197,66,.2)", borderColor: "var(--gold)", border: "1px solid var(--gold)", color: "var(--gold)" }}>
          
          חיפוש
        </button>
      </form>

      {/* Not found */}
      {notFound &&
      <div className="rounded-[14px] p-6 text-center backdrop-blur-lg border"
      style={{ background: "var(--panel)", borderColor: "var(--border-color)" }}>
          <div className="text-3xl mb-2">🔍</div>
          <p className="font-bold text-base mb-1">המשתתף לא קיים</p>
          <p className="text-[var(--muted-color)] text-sm">לא נמצא משתתף בשם "<b className="text-[var(--txt)]">{submitted}</b>" ברשימה.</p>
          <p className="text-[var(--muted-color)] text-xs mt-2">ודא שהשם כפי שהוזן בטופס המקורי.</p>
        </div>
      }

      {/* Results */}
      {predictions &&
      <div>
          {/* View mode toggle */}
          <div className="flex gap-2 mb-3.5 rounded-[12px] p-1"
               style={{ background: "rgba(255,255,255,.05)", border: "1px solid var(--border-color)" }}>
            {[
              { key: "personal", label: "📋 הניחושים שלי" },
              { key: "community", label: "🌍 השוואה לקהילה" },
            ].map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setViewMode(key)}
                className="flex-1 py-2 rounded-[9px] text-[12px] font-bold transition-all"
                style={{
                  background: viewMode === key ? "rgba(255,255,255,.12)" : "transparent",
                  color: viewMode === key ? "var(--txt)" : "var(--muted-color)",
                  border: viewMode === key ? "1px solid var(--border-color)" : "1px solid transparent",
                }}>
                {label}
              </button>
            ))}
          </div>
          {viewMode === "community" && (
            <CommunityComparisonTable userName={submitted} actualScores={actualScores} />
          )}

          {viewMode === "personal" && (
          <div>

          {/* Summary bar */}
          <div className="rounded-[18px] overflow-hidden mb-3.5 backdrop-blur-lg border"
               style={{ background: "rgba(6,6,6,.92)", borderColor: "rgba(245,197,66,.25)", boxShadow: "0 0 30px rgba(245,197,66,.06), 0 4px 20px rgba(0,0,0,.5)" }}>
            {/* Gold top accent */}
            <div className="h-0.5" style={{ background: "linear-gradient(90deg, transparent, var(--gold), transparent)" }} />
            <div className="p-4">
              {/* Name row + profile link */}
              <div className="flex items-center gap-3 mb-4">
                <div className="relative flex-none" style={{ width: 48, height: 52 }}>
                  <div className="absolute inset-0" style={{ clipPath: HEX_CLIP, background: "rgba(245,197,66,.15)" }} />
                  <div className="absolute inset-0 flex items-center justify-center" style={{ clipPath: HEX_CLIP }}>
                    <span className="font-black text-[20px]" style={{ color: "var(--gold)" }}>{submitted.charAt(0)}</span>
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-black text-[18px] truncate" style={{ color: "var(--txt)" }}>{submitted}</div>
                  <Link
                    to={`/profile?name=${encodeURIComponent(submitted)}`}
                    className="text-[10px] font-bold"
                    style={{ color: "var(--gold)", textDecoration: "none" }}
                  >
                    פרופיל מלא ←
                  </Link>
                </div>
                {/* Total pts hex */}
                <div className="relative flex-none flex items-center justify-center" style={{ width: 54, height: 60 }}>
                  <div className="absolute inset-0" style={{ clipPath: HEX_CLIP, background: "rgba(245,197,66,.18)" }} />
                  <div className="relative flex flex-col items-center z-10">
                    <span className="font-mono font-black text-[22px] leading-tight" style={{ color: "var(--gold)", textShadow: "0 0 10px rgba(245,197,66,.4)" }}>{stats.total}</span>
                    <span className="text-[8px] font-bold" style={{ color: "rgba(245,197,66,.7)" }}>נק׳</span>
                  </div>
                </div>
              </div>

              {/* Hex stats row */}
              <div className="flex justify-around">
                {[
                  { value: stats.exact,     label: "בולים",  icon: "🎯", color: "#f5c542" },
                  { value: stats.direction, label: "כיוון",  icon: "↗",  color: "#5cc8ff" },
                  { value: stats.wrong,     label: "טעויות", icon: "❌", color: "#ff6b5e" },
                  { value: stats.pending,   label: "ממתינים",icon: "⏳", color: "rgba(255,255,255,.4)" },
                ].map(({ value, label, icon, color }) => (
                  <div key={label} className="flex flex-col items-center gap-1.5">
                    <div className="relative flex items-center justify-center" style={{ width: 54, height: 60 }}>
                      <div className="absolute inset-0" style={{ clipPath: HEX_CLIP, background: `${color}15`, border: `1px solid ${color}33` }} />
                      <div className="relative flex flex-col items-center z-10">
                        <span className="text-[11px] leading-none">{icon}</span>
                        <span className="font-mono font-black text-[16px] leading-tight" style={{ color }}>{value}</span>
                      </div>
                    </div>
                    <span className="text-[9px] font-bold" style={{ color: "var(--muted-color)" }}>{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Compare with another participant */}
          <div className="mb-3.5">
            <CompareSearch
            exclude={submitted}
            selected={compareWith}
            onSelect={setCompareWith}
            onClear={() => setCompareWith("")} />
          
            {compareStats &&
          <div className="mt-2 grid grid-cols-2 gap-2">
                {[
            { who: submitted, s: stats, color: "var(--gold)" },
            { who: compareWith, s: compareStats, color: "var(--blue)" }].
            map(({ who, s, color }) =>
            <div key={who} className="rounded-[10px] px-3 py-2.5 border text-center"
            style={{ background: "rgba(255,255,255,.04)", borderColor: color + "55" }}>
                    <p className="text-[11px] font-bold truncate mb-1" style={{ color }}>{who}</p>
                    <p className="font-mono font-black text-[20px]" style={{ color }}>{s.total}</p>
                    <p className="text-[9px] font-mono text-[var(--muted-color)]">{s.exact} מדויקות · {s.direction} כיוון</p>
                  </div>
            )}
              </div>
          }
          </div>

          {/* Match list */}
          <div className="rounded-[14px] overflow-hidden backdrop-blur-lg border"
        style={{ background: "var(--panel)", borderColor: "var(--border-color)", boxShadow: "0 4px 18px rgba(0,0,0,.16)" }}>
            <div className="px-4 py-3 font-bold text-[14px]"
          style={{ borderBottom: "1px solid var(--border-color)", background: "rgba(255,255,255,.03)" }}>
              ניחושים · {MATCH_LIST.length} משחקים
            </div>

            {MATCH_LIST.map((m, i) => {
            const pred = predictions[m.id];
            if (!pred) return null;
            const actual = actualScores[m.id];
            const pts = calcPoints(pred, actual);
            const hasResult = pts !== null;
            const pStyle = hasResult ? pointsStyle[pts] : null;

            return (
              <div key={m.id}
              className="flex items-center gap-2 px-4 py-3"
              style={{
                borderTop: i > 0 ? "1px solid var(--line)" : "none",
                background: hasResult && pts === 4 ? "rgba(245,197,66,.04)" :
                hasResult && pts >= 3 ? "rgba(67,209,122,.04)" :
                "transparent"
              }}>

                  {/* Points badge — leftmost in RTL */}
                  <div className="flex-none w-[44px] flex flex-col items-center justify-center py-1 rounded-[8px]"
                style={{
                  background: hasResult ? pStyle.bg : "rgba(255,255,255,.05)",
                  border: `1px solid ${hasResult ? pStyle.color + "55" : "rgba(255,255,255,.08)"}`
                }}>
                    {hasResult ?
                  <>
                        <span className="font-mono font-black text-[15px]" style={{ color: pStyle.color }}>{pts}</span>
                        <span className="font-mono text-[8px]" style={{ color: pStyle.color }}>{pStyle.label}</span>
                      </> :

                  <span className="font-mono text-[10px]" style={{ color: "var(--muted-color)" }}>–</span>
                  }
                  </div>

                  {/* Main content */}
                  <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                    {/* Date */}
                    <span className="font-mono text-[9px] text-[var(--muted-color)]">{m.date} · מ׳ {m.id}</span>

                    {/* Score row: Home — Score — Away */}
                    <div className="flex items-center gap-1.5">
                      {/* Home team */}
                      <div className="flex items-center gap-1 flex-1 justify-end min-w-0">
                        <span className="font-semibold text-[16px] truncate">{m.home}</span>
                        <Flag name={m.home} size={18} />
                      </div>

                      {/* Scores column */}
                      <div className="flex flex-col items-center flex-none px-1.5">
                        {/* Prediction */}
                        <div className="flex items-center gap-0.5 font-mono font-bold text-[20px]"
                      style={{ color: hasResult ? pStyle.color : "var(--txt)" }}>
                          <span>{pred[0]}</span>
                          <span style={{ color: "var(--muted-color)" }}>:</span>
                          <span>{pred[1]}</span>
                        </div>
                        {/* Actual result */}
                        {hasResult &&
                      <div className="flex items-center gap-0.5 font-mono text-[12px] mt-0.5"
                      style={{ color: "var(--muted-color)" }}>
                            <span>{actual[0]}</span>
                            <span>:</span>
                            <span>{actual[1]}</span>
                          </div>
                      }
                        {hasResult &&
                      <span className="font-mono text-[9px] mt-0.5" style={{ color: "var(--muted-color)" }}>תוצאת אמת</span>
                      }
                        {!hasResult &&
                      <span className="font-mono text-[9px]" style={{ color: "var(--muted-color)" }}>ממתין</span>
                      }
                      </div>

                      {/* Away team */}
                      <div className="flex items-center gap-1 flex-1 justify-start min-w-0">
                        <Flag name={m.away} size={18} />
                        <span className="font-semibold text-[16px] truncate">{m.away}</span>
                      </div>
                    </div>

                    {/* Compare prediction */}
                    {comparePreds && comparePreds[m.id] && (() => {
                    const cPred = comparePreds[m.id];
                    const cPts = calcPoints(cPred, actual);
                    const cStyle = cPts !== null ? pointsStyle[cPts] : null;
                    return (
                      <div className="flex items-center justify-center gap-1.5 text-[11px] font-mono pt-1"
                      style={{ borderTop: "1px dashed var(--line)", color: "var(--muted-color)" }}>
                          <span>🆚 {compareWith}:</span>
                          <span dir="ltr" className="font-bold" style={{ color: cStyle ? cStyle.color : "var(--txt)" }}>
                            {cPred[1]} : {cPred[0]}
                          </span>
                          {cPts !== null &&
                        <span className="px-1.5 rounded-full" style={{ background: cStyle.bg, color: cStyle.color }}>+{cPts}</span>
                        }
                        </div>);

                  })()}
                  </div>
                </div>);

          })}
          </div>
        </div>
          )}
        </div>
      }
    </div>);

}