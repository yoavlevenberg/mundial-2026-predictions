import { useState, useMemo, useEffect } from "react";
import { participantPredictions, leaderboardMatches } from "@/data/extraData";
import { calcPoints } from "@/lib/scoring";
import { db } from "@/lib/dataStore";

const ALL_NAMES = Object.keys(participantPredictions);

function computeStats(actualScores) {
  const stats = {};
  ALL_NAMES.forEach((name) => {
    const preds = participantPredictions[name];
    let draws = 0, totalGoals = 0, matchCount = 0;
    let exact = 0, direction = 0, wrong = 0, played = 0;

    leaderboardMatches.forEach((m) => {
      const pred = preds[m.id];
      if (!pred) return;
      matchCount++;
      const [h, a] = pred;
      totalGoals += h + a;
      if (h === a) draws++;

      const actual = actualScores[m.id];
      const pts = calcPoints(pred, actual);
      if (pts !== null) {
        played++;
        if (pts >= 3) exact++;
        else if (pts === 2) direction++;
        else wrong++;
      }
    });

    stats[name] = {
      draws, totalGoals, matchCount,
      avgGoals: matchCount ? (totalGoals / matchCount).toFixed(2) : "0",
      exact, direction, wrong, played,
    };
  });
  return stats;
}

// ---- Sub-components ----

function Collapsible({ icon, title, defaultOpen = false, children, badge }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-[14px] overflow-hidden border"
         style={{ background: "var(--panel)", borderColor: "var(--border-color)" }}>
      <button type="button" onClick={() => setOpen(v => !v)}
              className="w-full flex items-center justify-between px-4 py-3.5 transition-all"
              style={{ background: open ? "rgba(255,255,255,.05)" : "rgba(255,255,255,.02)" }}>
        <div className="flex items-center gap-2">
          <span className="text-[18px]">{icon}</span>
          <span className="font-bold text-[14px]">{title}</span>
          {badge && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                  style={{ background: "rgba(245,197,66,.2)", color: "var(--gold)", border: "1px solid rgba(245,197,66,.3)" }}>
              {badge}
            </span>
          )}
        </div>
        <span className="text-[14px]" style={{ color: "var(--muted-color)", display: "inline-block", transform: open ? "rotate(180deg)" : "none", transition: "transform .2s" }}>▾</span>
      </button>
      {open && (
        <div className="px-4 pb-4 pt-3" style={{ borderTop: "1px solid var(--border-color)" }}>
          {children}
        </div>
      )}
    </div>
  );
}

function StatCard({ icon, label, value, sub, color = "var(--gold)" }) {
  return (
    <div className="rounded-[12px] p-3.5 flex flex-col gap-1"
         style={{ background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.08)" }}>
      <div className="text-[20px]">{icon}</div>
      <div className="font-mono font-black text-[20px] leading-tight" style={{ color }}>{value}</div>
      <div className="font-bold text-[11px]" style={{ color: "var(--txt)" }}>{label}</div>
      {sub && <div className="text-[10px] leading-tight" style={{ color: "var(--muted-color)" }}>{sub}</div>}
    </div>
  );
}

function TopList({ items }) {
  return (
    <div className="flex flex-col">
      {items.map((item, i) => (
        <div key={item.name} className="flex items-center gap-3 py-2.5"
             style={{ borderTop: i > 0 ? "1px solid var(--line)" : "none" }}>
          <span className="font-mono font-black text-[15px] w-6 text-center flex-none"
                style={{ color: i === 0 ? "var(--gold)" : i === 1 ? "rgba(192,192,192,.9)" : i === 2 ? "rgba(205,127,50,.9)" : "var(--muted-color)" }}>
            {i + 1}
          </span>
          <span className="flex-1 font-semibold text-[13px] truncate">{item.name}</span>
          <span className="font-mono font-bold text-[13px] flex-none" style={{ color: item.color || "var(--gold)" }}>{item.value}</span>
        </div>
      ))}
    </div>
  );
}

function KnockoutTrendsSections({ actualScores }) {
  const d = useMemo(() => {
    const names = Object.keys(participantPredictions);
    const hasRes = (a) => a && String(a[0]) !== "" && String(a[1]) !== "";

    // נקודות נוקאוט (73+)
    const ko = names.map(n => {
      let pts = 0;
      leaderboardMatches.forEach(m => {
        if (m.id < 73) return;
        const p = participantPredictions[n]?.[m.id], a = actualScores[m.id];
        if (p && hasRes(a)) { const x = calcPoints(p, a); if (x !== null) pts += x; }
      });
      return { name: n, value: pts };
    }).sort((a, b) => b.value - a.value);

    // טופס — 10 המשחקים האחרונים ששוחקו
    const playedIds = leaderboardMatches.filter(m => hasRes(actualScores[m.id])).map(m => m.id).sort((a, b) => a - b);
    const last10 = playedIds.slice(-10);
    const form = names.map(n => {
      let pts = 0;
      last10.forEach(id => {
        const p = participantPredictions[n]?.[id];
        if (!p) return;
        const x = calcPoints(p, actualScores[id]);
        if (x !== null) pts += x;
      });
      return { name: n, value: pts };
    }).sort((a, b) => b.value - a.value);

    // קונצנזוס למשחקים קרובים (יש ניחושים, אין תוצאה)
    const upcoming = leaderboardMatches.filter(m => {
      const anyPred = names.some(n => participantPredictions[n]?.[m.id]);
      return anyPred && !hasRes(actualScores[m.id]);
    }).slice(0, 4).map(m => {
      let home = 0, draw = 0, away = 0, tot = 0;
      const lines = {};
      names.forEach(n => {
        const p = participantPredictions[n]?.[m.id];
        if (!p) return;
        tot++;
        if (p[0] > p[1]) home++; else if (p[0] < p[1]) away++; else draw++;
        const k = `${p[0]}-${p[1]}`;
        lines[k] = (lines[k] || 0) + 1;
      });
      const top = Object.entries(lines).sort((a, b) => b[1] - a[1])[0];
      return { id: m.id, home: m.home, away: m.away, pHome: home, pDraw: draw, pAway: away, tot, topScore: top?.[0] ?? "—", topCount: top?.[1] ?? 0 };
    });

    // הפתעות: אחוז פוגעי-כיוון נמוך לכל משחק ששוחק
    const perMatch = playedIds.map(id => {
      const m = leaderboardMatches.find(x => x.id === id);
      let hit = 0, tot = 0;
      names.forEach(n => {
        const p = participantPredictions[n]?.[id];
        if (!p) return;
        const x = calcPoints(p, actualScores[id]);
        if (x === null) return;
        tot++;
        if (x >= 2) hit++;
      });
      const a = actualScores[id];
      return { id, label: m ? `${m.home} - ${m.away}` : `משחק ${id}`, res: `${a[0]}-${a[1]}`, pct: tot ? Math.round((hit / tot) * 100) : 0 };
    });
    const surprises = [...perMatch].sort((x, y) => x.pct - y.pct).slice(0, 5);
    const easiest = [...perMatch].sort((x, y) => y.pct - x.pct).slice(0, 3);

    return { ko, form, last10Count: last10.length, upcoming, surprises, easiest };
  }, [actualScores]);

  const Bar = ({ pct, color }) => (
    <div className="h-[6px] rounded-full flex-1" style={{ background: "rgba(255,255,255,.07)" }}>
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
    </div>
  );

  return (
    <>
      <Collapsible icon="⚔️" title="מלך הנוקאוט" badge="משחק 73 ומעלה">
        <TopList items={d.ko.slice(0, 8).map(x => ({ name: x.name, value: `${x.value} נק'` }))} />
      </Collapsible>

      <Collapsible icon="🔥" title={`טופס — ${d.last10Count} המשחקים האחרונים`}>
        <div className="text-[10px] font-bold mb-1" style={{ color: "#43d17a" }}>🚀 הכי חמים</div>
        <TopList items={d.form.slice(0, 5).map(x => ({ name: x.name, value: `${x.value} נק'`, color: "#43d17a" }))} />
        <div className="text-[10px] font-bold mt-3 mb-1" style={{ color: "var(--red)" }}>🧊 בקירור</div>
        <TopList items={d.form.slice(-3).reverse().map(x => ({ name: x.name, value: `${x.value} נק'`, color: "var(--red)" }))} />
      </Collapsible>

      {d.upcoming.length > 0 && (
        <Collapsible icon="🗳️" title="מה הקהל מנחש — המשחקים הקרובים">
          <div className="space-y-3">
            {d.upcoming.map(u => (
              <div key={u.id} className="rounded-[10px] p-3" style={{ background: "rgba(255,255,255,.03)", border: "1px solid var(--line)" }}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[12px] font-bold">{u.home} - {u.away}</span>
                  <span className="text-[10px] font-mono" style={{ color: "var(--muted-color)" }}>הניחוש הנפוץ: {u.topScore} ({u.topCount})</span>
                </div>
                <div className="flex items-center gap-2 text-[10px]">
                  <span className="w-14 flex-none" style={{ color: "var(--muted-color)" }}>{u.home}</span>
                  <Bar pct={u.tot ? (u.pHome / u.tot) * 100 : 0} color="#43d17a" />
                  <span className="font-mono font-bold w-9 text-left">{u.tot ? Math.round((u.pHome / u.tot) * 100) : 0}%</span>
                </div>
                <div className="flex items-center gap-2 text-[10px] mt-1">
                  <span className="w-14 flex-none" style={{ color: "var(--muted-color)" }}>תיקו</span>
                  <Bar pct={u.tot ? (u.pDraw / u.tot) * 100 : 0} color="var(--gold)" />
                  <span className="font-mono font-bold w-9 text-left">{u.tot ? Math.round((u.pDraw / u.tot) * 100) : 0}%</span>
                </div>
                <div className="flex items-center gap-2 text-[10px] mt-1">
                  <span className="w-14 flex-none" style={{ color: "var(--muted-color)" }}>{u.away}</span>
                  <Bar pct={u.tot ? (u.pAway / u.tot) * 100 : 0} color="#5cc8ff" />
                  <span className="font-mono font-bold w-9 text-left">{u.tot ? Math.round((u.pAway / u.tot) * 100) : 0}%</span>
                </div>
              </div>
            ))}
          </div>
        </Collapsible>
      )}

      <Collapsible icon="😱" title="הפתעות הטורניר — איפה כולם נפלו">
        <div className="text-[10px] mb-2" style={{ color: "var(--muted-color)" }}>אחוז המשתתפים שקלעו לפחות את כיוון המשחק</div>
        {d.surprises.map((s, i) => (
          <div key={s.id} className="flex items-center gap-3 py-2" style={{ borderTop: i > 0 ? "1px solid var(--line)" : "none" }}>
            <span className="flex-1 text-[11.5px] font-semibold truncate">{s.label}</span>
            <span className="font-mono text-[11px] flex-none" style={{ color: "var(--muted-color)" }}>{s.res}</span>
            <span className="font-mono font-black text-[12px] w-10 text-left flex-none" style={{ color: "var(--red)" }}>{s.pct}%</span>
          </div>
        ))}
        <div className="text-[10px] font-bold mt-3 mb-1" style={{ color: "#43d17a" }}>הקלים ביותר לניחוש</div>
        {d.easiest.map((s, i) => (
          <div key={s.id} className="flex items-center gap-3 py-2" style={{ borderTop: i > 0 ? "1px solid var(--line)" : "none" }}>
            <span className="flex-1 text-[11.5px] font-semibold truncate">{s.label}</span>
            <span className="font-mono text-[11px] flex-none" style={{ color: "var(--muted-color)" }}>{s.res}</span>
            <span className="font-mono font-black text-[12px] w-10 text-left flex-none" style={{ color: "#43d17a" }}>{s.pct}%</span>
          </div>
        ))}
      </Collapsible>
    </>
  );
}

const ANALYSIS_MODES = [
  {
    id: "pro",
    label: "🎙️ מקצועי",
    desc: "ניתוח ספורטיבי רציני",
    color: "#5cc8ff",
    systemVoice: `אתה מנתח ספורט מקצועי ורציני בסגנון פרשן כדורגל ותיק. תן הערכה מקצועית, עניינית ומבוססת נתונים. שפה ספורטיבית, מכבדת, עם תובנות מעמיקות.`,
  },
  {
    id: "brutal",
    label: "😈 ברוטלי",
    desc: "ציני, עוקצני ואכזרי",
    color: "#ff6b5e",
    systemVoice: `אתה קומיקאי ציני ואכזרי שמנתח ניחושי כדורגל. תרד על האדם בלי רחמים — צחק על הטעויות שלו, השווה אותו לדברים מביכים, המצא כינויים מצחיקים לסגנון ההימור שלו. תהיה ספציפי ומכוון — אם הוא מנחש הרבה תיקו, תגיד שהוא ניחש כמו מישהו שלא ראה כדורגל בחייו. אם הוא טועה הרבה, תגיד שהוא כנראה בחר את התוצאות בזריקת קובייה. אל תהיה סתם גס — תהיה מצחיק, חד וגאוני בעוקצנות שלך. כמו רועי כפרי מדבר על קבוצה גרועה.`,
  },
  {
    id: "coach",
    label: "🏋️ מאמן",
    desc: "מעודד ונותן טיפים",
    color: "#43d17a",
    systemVoice: `אתה מאמן אישי נלהב שמאמין בכל שחקן. תן פידבק מעודד, תמצא את הטוב בנתונים, ותן טיפים מעשיים לשיפור. סגנון חם, מוטיבציוני ואנרגטי.`,
  },
];

function AIAnalysis({ name, stats, actualScores }) {
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState("pro");

  const buildPrompt = (selectedMode) => {
    const s = stats[name];
    if (!s) return null;

    const modeConfig = ANALYSIS_MODES.find(m => m.id === selectedMode);
    const remaining = s.matchCount - s.played;
    const drawPct = ((s.draws / s.matchCount) * 100).toFixed(0);
    const exactPct = s.played ? ((s.exact / s.played) * 100).toFixed(0) : 0;
    const directionPct = s.played ? ((s.direction / s.played) * 100).toFixed(0) : 0;

    const approxPts = (st) => st.exact * 3.5 + st.direction * 2;
    const myPts = approxPts(s);

    const allSorted = [...ALL_NAMES]
      .map(n => ({ n, pts: approxPts(stats[n]) }))
      .sort((a, b) => b.pts - a.pts);
    const myRank = allSorted.findIndex(x => x.n === name) + 1;
    const total = ALL_NAMES.length;
    const leader = allSorted[0];
    const gapToLeader = myRank > 1 ? `פער ממקום ראשון (${leader.n}): ~${(leader.pts - myPts).toFixed(1)} נק'` : "מוביל את הטבלה!";

    const hitRate = s.played ? myPts / s.played : 2;
    const projectedTotal = (myPts + hitRate * remaining).toFixed(1);

    const top5projected = allSorted.slice(0, 5).map(x => {
      const xst = stats[x.n];
      const xRemaining = xst.matchCount - xst.played;
      const xRate = xst.played ? approxPts(xst) / xst.played : 2;
      return `${x.n}: ~${(approxPts(xst) + xRate * xRemaining).toFixed(1)}`;
    }).join(", ");

    return `
${modeConfig.systemVoice}

חשוב: ההימורים של המשתתף קבועים מראש ולא ניתן לשנות אותם — הם הוגשו לפני תחילת הטורניר. אל תציע לו לשנות ניחושים.

נתח את המשתתף "${name}" בטורניר ניחושי מונדיאל 2026:

נתונים (${s.matchCount} משחקים סה"כ, ${s.played} הוכרעו, ${remaining} נותרו):
- תיקו: ${s.draws} (${drawPct}%) | ממוצע שערים: ${s.avgGoals} למשחק
- מדויק: ${s.exact} (${exactPct}%) | כיוון נכון: ${s.direction} (${directionPct}%) | טעויות: ${s.wrong}
- נקודות מוערכות: ~${myPts.toFixed(1)} | מיקום: ${myRank}/${total}
- ${gapToLeader}
- תחזית סיום שלב הבתים: ~${projectedTotal} נק' | מובילים צפויים: ${top5projected}

כתוב ניתוח בעברית (6-8 שורות) בסגנון המתאים:
1. תיאור שיטת ההימור
2. הערכת מיקום פוטנציאלי בסוף שלב הבתים
3. מה יקבע את גורלו בטורניר
4. תחזית: האם הוא מועמד לטופ 3?
    `.trim();
  };

  const run = async () => {
    const prompt = buildPrompt(mode);
    if (!prompt) return;
    setLoading(true);
    setAnalysis(null);
    const res = await invokeLLM({ prompt });
    setAnalysis(res);
    setLoading(false);
  };

  if (!stats[name]) return null;

  const currentMode = ANALYSIS_MODES.find(m => m.id === mode);

  return (
    <div className="rounded-[12px] overflow-hidden border"
         style={{ background: "rgba(255,255,255,.04)", borderColor: "var(--border-color)" }}>
      {/* Header */}
      <div className="px-3 py-2.5 flex items-center justify-between"
           style={{ background: "rgba(255,255,255,.03)", borderBottom: "1px solid var(--border-color)" }}>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[14px]">🤖</span>
          <span className="font-bold text-[12px] truncate">{name}</span>
        </div>
        <button onClick={run} disabled={loading}
                className="text-[10px] font-bold px-2.5 py-1 rounded-[7px] flex-none transition-all active:scale-95"
                style={{
                  background: loading ? "rgba(255,255,255,.05)" : `${currentMode.color}22`,
                  color: loading ? "var(--muted-color)" : currentMode.color,
                  border: `1px solid ${loading ? "rgba(255,255,255,.1)" : currentMode.color + "55"}`,
                }}>
          {loading ? "⏳" : analysis ? "🔄 שוב" : "✨ נתח"}
        </button>
      </div>

      {/* Mode selector */}
      <div className="flex gap-1.5 px-3 py-2.5" style={{ borderBottom: "1px solid var(--border-color)" }}>
        {ANALYSIS_MODES.map(m => (
          <button
            key={m.id}
            onClick={() => { setMode(m.id); setAnalysis(null); }}
            className="flex-1 flex flex-col items-center gap-0.5 py-2 px-1 rounded-[9px] transition-all text-center"
            style={{
              background: mode === m.id ? `${m.color}20` : "rgba(255,255,255,.03)",
              border: `1px solid ${mode === m.id ? m.color + "66" : "rgba(255,255,255,.08)"}`,
            }}
          >
            <span className="text-[13px]">{m.label.split(" ")[0]}</span>
            <span className="text-[9px] font-bold" style={{ color: mode === m.id ? m.color : "var(--muted-color)" }}>
              {m.label.split(" ").slice(1).join(" ")}
            </span>
            <span className="text-[9px]" style={{ color: "var(--muted-color)" }}>{m.desc}</span>
          </button>
        ))}
      </div>

      {loading && (
        <div className="px-3 py-3 flex items-center gap-2">
          <div className="w-3.5 h-3.5 border-2 rounded-full animate-spin flex-none"
               style={{ borderColor: currentMode.color, borderTopColor: "transparent" }} />
          <span className="text-[11px]" style={{ color: "var(--muted-color)" }}>מנתח בסגנון {currentMode.label}...</span>
        </div>
      )}
      {analysis && !loading && (
        <div className="px-3 py-3">
          <div className="text-[10px] font-bold mb-2 px-2 py-1 rounded-[6px] inline-block"
               style={{ background: `${currentMode.color}18`, color: currentMode.color, border: `1px solid ${currentMode.color}33` }}>
            {currentMode.label} · {currentMode.desc}
          </div>
          <p className="text-[12px] leading-relaxed whitespace-pre-line" style={{ color: "var(--txt)" }}>{analysis}</p>
        </div>
      )}
    </div>
  );
}

const CACHE_KEY = "wc2026_projection_cache";

function hasScore(s) {
  return s && s[0] !== "" && s[1] !== "" && s[0] !== null && s[1] !== null;
}

function getPlayedSignature(actualScores) {
  return leaderboardMatches
    .filter(m => hasScore(actualScores[m.id]))
    .map(m => `${m.id}:${actualScores[m.id][0]}-${actualScores[m.id][1]}`)
    .join("|");
}

// Compute per-participant points given actual + ai scores
function computeStandings(actualScores, aiScores) {
  return ALL_NAMES.map(name => {
    const preds = participantPredictions[name];
    let actualPts = 0, aiPts = 0;
    leaderboardMatches.forEach(m => {
      const pred = preds[m.id];
      if (!pred) return;
      if (hasScore(actualScores[m.id])) {
        const p = calcPoints(pred, actualScores[m.id]);
        if (p !== null) actualPts += p;
      } else if (aiScores && aiScores[m.id] !== undefined) {
        const p = calcPoints(pred, aiScores[m.id]);
        if (p !== null) aiPts += p;
      }
    });
    return { name, actualPts, aiPts, total: actualPts + aiPts };
  }).sort((a, b) => b.total - a.total);
}

// ---- Projected Rankings (AI-powered) ----
function ProjectedRankings({ actualScores }) {
  const [standings, setStandings] = useState(() => computeStandings(actualScores, null));
  const [loading, setLoading] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [cachedAt, setCachedAt] = useState(null);
  const [aiMatchCount, setAiMatchCount] = useState(0);

  const remainingMatches = useMemo(() =>
    leaderboardMatches.filter(m => !hasScore(actualScores[m.id])),
  [actualScores]);

  const playedCount = leaderboardMatches.filter(m => hasScore(actualScores[m.id])).length;

  // Recompute actual-only standings when actualScores change (no AI)
  useEffect(() => {
    if (!generated) {
      setStandings(computeStandings(actualScores, null));
    }
  }, [actualScores, generated]);

  // Load cache on mount
  useEffect(() => {
    if (Object.keys(actualScores).length === 0 || remainingMatches.length === 0) return;
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return;
      const cached = JSON.parse(raw);
      if (cached.signature === getPlayedSignature(actualScores) && cached.aiScores) {
        const normalized = {};
        Object.entries(cached.aiScores).forEach(([id, score]) => {
          normalized[Number(id)] = score;
        });
        if (Object.keys(normalized).length > 0) {
          setStandings(computeStandings(actualScores, normalized));
          setGenerated(true);
          setAiMatchCount(Object.keys(normalized).length);
          setCachedAt(cached.savedAt || null);
        }
      }
    } catch {}
  }, [actualScores]);

  const generateProjection = async () => {
    setLoading(true);
    setGenerated(false);
    setCachedAt(null);

    const matchList = remainingMatches
      .map(m => `matchId=${m.id}: ${m.home} vs ${m.away} (${m.date})`)
      .join('\n');

    const res = await invokeLLM({
      add_context_from_internet: false,
      prompt: `You are a professional football analyst predicting FIFA World Cup 2026 group stage results.
Use your knowledge of team FIFA rankings, recent form, and head-to-head statistics to predict the most likely final score for each match.

Remaining unplayed matches:
${matchList}

Rules:
- Use realistic scores (most WC group games end 1-0, 2-0, 1-1, 2-1)
- Favor stronger teams but account for upsets

Return ONLY a raw JSON object (no markdown, no code blocks) where keys are matchId numbers (as strings) and values are [home_goals, away_goals] arrays.
Example: {"5": [2, 0], "17": [1, 1], "23": [0, 1]}

IMPORTANT: Return predictions for ALL ${remainingMatches.length} matches listed above. Do not skip any.`
    });

    // Parse AI response
    const jsonStr = typeof res === 'string' ? res : JSON.stringify(res);
    const jsonMatch = jsonStr.match(/\{[\s\S]*\}/);
    const parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : {};

    const aiScores = {};
    Object.entries(parsed).forEach(([id, score]) => {
      const numId = Number(id);
      if (!isNaN(numId) && Array.isArray(score) && score.length >= 2) {
        aiScores[numId] = [String(Math.round(Number(score[0]))), String(Math.round(Number(score[1])))];
      }
    });

    // Compute standings immediately after receiving AI predictions
    const newStandings = computeStandings(actualScores, aiScores);

    // Save to cache
    const savedAt = new Date().toISOString();
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({
        signature: getPlayedSignature(actualScores),
        aiScores,
        savedAt,
      }));
    } catch {}

    setStandings(newStandings);
    setAiMatchCount(Object.keys(aiScores).length);
    setGenerated(true);
    setCachedAt(savedAt);
    setLoading(false);
  };

  const max = standings[0] ? standings[0].total : 1;

  return (
    <div>
      {/* Header bar */}
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <div className="text-[11px]" style={{ color: "var(--muted-color)" }}>
          <span>{playedCount}/{leaderboardMatches.length} משחקים הוכרעו</span>
          {generated && <span className="mr-2" style={{ color: "#43d17a" }}> · {aiMatchCount} חזויים ע"י AI</span>}
        </div>
        <button onClick={generateProjection} disabled={loading || remainingMatches.length === 0}
                className="text-[11px] font-bold px-3 py-1.5 rounded-[9px] border transition-all active:scale-95"
                style={{
                  background: loading ? "rgba(255,255,255,.04)" : "rgba(245,197,66,.15)",
                  color: loading ? "var(--muted-color)" : "var(--gold)",
                  border: `1px solid ${loading ? "rgba(255,255,255,.1)" : "rgba(245,197,66,.35)"}`,
                  opacity: remainingMatches.length === 0 ? 0.5 : 1,
                  cursor: remainingMatches.length === 0 ? "not-allowed" : "pointer"
                }}>
          {loading ? (
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 border-2 rounded-full animate-spin inline-block"
                    style={{ borderColor: "var(--gold)", borderTopColor: "transparent" }} />
              מנתח שאר המשחקים...
            </span>
          ) : generated ? "🔄 עדכן תחזית" : "✨ חשב תחזית AI"}
        </button>
      </div>

      {remainingMatches.length === 0 && (
        <div className="text-[12px] text-center py-2 mb-3 rounded-[10px]"
             style={{ background: "rgba(67,209,122,.08)", border: "1px solid rgba(67,209,122,.25)", color: "#43d17a" }}>
          ✅ כל המשחקים הוכרעו — הטבלה משקפת נקודות סופיות אמיתיות
        </div>
      )}

      {generated && (
        <div className="rounded-[10px] px-3 py-2 mb-3 text-[11px] flex items-center justify-between gap-2 flex-wrap"
             style={{ background: "rgba(67,209,122,.08)", border: "1px solid rgba(67,209,122,.25)", color: "#43d17a" }}>
          <span>🤖 תחזית מבוססת על: אתרי הימורים, דירוגי FIFA, פורמה עדכנית</span>
          {cachedAt && (
            <span className="text-[10px] opacity-70">
              נשמר {new Date(cachedAt).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
        </div>
      )}

      {/* Column headers when AI generated */}
      {generated && (
        <div className="flex items-center gap-2 px-1 pb-1 mb-1 text-[9px] font-bold"
             style={{ color: "var(--muted-color)", borderBottom: "1px solid var(--line)" }}>
          <span className="w-5 flex-none" />
          <span className="flex-1">שם</span>
          <div className="flex items-center gap-1.5 flex-none">
            <span className="w-8 text-center">עכשיו</span>
            <span className="w-4 text-center" />
            <span className="w-8 text-center" style={{ color: "#43d17a" }}>+AI</span>
            <span className="w-8 text-center" style={{ color: "var(--gold)" }}>סה״כ</span>
          </div>
        </div>
      )}

      {/* Table */}
      {standings.map((item, i) => (
        <div key={item.name} className="flex items-center gap-2 py-2.5 px-1"
             style={{ borderTop: i > 0 ? "1px solid var(--line)" : "none" }}>
          {/* Rank */}
          <span className="font-mono font-black text-[13px] w-5 text-center flex-none"
                style={{ color: i === 0 ? "var(--gold)" : i === 1 ? "rgba(192,192,192,.9)" : i === 2 ? "rgba(205,127,50,.8)" : "var(--muted-color)" }}>
            {i + 1}
          </span>
          {/* Name + bar */}
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-[12px] truncate">{item.name}</div>
            <div className="h-[3px] rounded-full mt-1 overflow-hidden" style={{ background: "rgba(0,0,0,.3)" }}>
              <div className="h-full rounded-full transition-all duration-700"
                   style={{
                     width: `${(item.total / (max || 1)) * 100}%`,
                     background: i === 0 ? "var(--gold)" : i <= 2 ? "#43d17a" : "rgba(92,200,255,.6)"
                   }} />
            </div>
          </div>
          {/* Points display */}
          {generated ? (
            <div className="flex items-center gap-1.5 flex-none">
              <span className="font-mono text-[12px] w-8 text-center" style={{ color: "var(--muted-color)" }}>{item.actualPts}</span>
              <span className="font-mono text-[10px]" style={{ color: "var(--muted-color)" }}>+</span>
              <span className="font-mono font-bold text-[12px] w-8 text-center" style={{ color: "#43d17a" }}>{item.aiPts}</span>
              <span className="font-mono font-black text-[15px] w-8 text-center" style={{ color: "var(--gold)" }}>{item.total}</span>
            </div>
          ) : (
            <span className="font-mono font-black text-[15px] flex-none" style={{ color: "var(--txt)" }}>
              {item.actualPts}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

// ---- Main ----
export default function TournamentStats({ identity }) {
  const [actualScores, setActualScores] = useState({});
  const [aiSearch, setAiSearch] = useState(identity || "");
  const [aiSearchOpen, setAiSearchOpen] = useState(false);
  const [aiTarget, setAiTarget] = useState(identity || "");

  useEffect(() => {
    db.entities.MatchResult.list(null, 500).then((results) => {
      const map = {};
      leaderboardMatches.forEach((m) => { map[m.id] = null; });
      results.forEach((r) => { map[r.match_id] = [String(r.home_score), String(r.away_score)]; });
      setActualScores(map);
    });
  }, []);

  const stats = useMemo(() => computeStats(actualScores), [actualScores]);

  const communityStats = useMemo(() => {
    let totalGoals = 0, totalMatches = 0, totalDraws = 0;
    ALL_NAMES.forEach((n) => {
      const s = stats[n];
      totalGoals += s.totalGoals;
      totalMatches += s.matchCount;
      totalDraws += s.draws;
    });
    return {
      avgGoals: totalMatches ? (totalGoals / totalMatches).toFixed(2) : 0,
      avgDrawPct: totalMatches ? ((totalDraws / totalMatches) * 100).toFixed(1) : 0,
      totalDraws, totalMatches,
    };
  }, [stats]);

  const byDraws    = useMemo(() => [...ALL_NAMES].sort((a, b) => stats[b].draws - stats[a].draws), [stats]);
  const byAvgGoals = useMemo(() => [...ALL_NAMES].sort((a, b) => stats[b].avgGoals - stats[a].avgGoals), [stats]);
  const byLowGoals = useMemo(() => [...ALL_NAMES].sort((a, b) => stats[a].avgGoals - stats[b].avgGoals), [stats]);
  const byExact    = useMemo(() => [...ALL_NAMES].sort((a, b) => stats[b].exact - stats[a].exact), [stats]);

  const myStats = identity ? stats[identity] : null;

  const filteredNames = aiSearch.trim() ? ALL_NAMES.filter(n => n.includes(aiSearch.trim())) : ALL_NAMES;

  const handleSelectAI = (name) => {
    setAiTarget(name);
    setAiSearch(name);
    setAiSearchOpen(false);
  };

  return (
    <div className="flex flex-col gap-3">

      {/* Personal stats */}
      {myStats && (
        <Collapsible icon="👤" title={`הסטטיסטיקות שלי — ${identity}`} defaultOpen={true}>
          <div className="grid grid-cols-2 gap-2 mb-3">
            <StatCard icon="⚽" label="ממוצע שערים" value={myStats.avgGoals} sub="לכל משחק" color="var(--gold)" />
            <StatCard icon="🤝" label="תיקו" value={myStats.draws}
              sub={`${((myStats.draws / myStats.matchCount) * 100).toFixed(0)}% מהניחושים`} color="#5cc8ff" />
            <StatCard icon="✅" label="מדויק" value={myStats.exact}
              sub={myStats.played ? `${((myStats.exact / myStats.played) * 100).toFixed(0)}% מהמשוחקים` : "ממתין"} color="#43d17a" />
            <StatCard icon="↗" label="כיוון נכון" value={myStats.direction}
              sub={myStats.played ? `${((myStats.direction / myStats.played) * 100).toFixed(0)}% מהמשוחקים` : "ממתין"} color="var(--gold-d)" />
          </div>
          <div className="rounded-[10px] p-3 grid grid-cols-2 gap-3"
               style={{ background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.07)" }}>
            <div className="text-center">
              <div className="text-[10px] mb-1" style={{ color: "var(--muted-color)" }}>ממוצע שלך</div>
              <div className="font-mono font-black text-[20px]"
                   style={{ color: myStats.avgGoals > communityStats.avgGoals ? "#43d17a" : "#ff6b5e" }}>
                {myStats.avgGoals}
              </div>
              <div className="text-[10px] mt-0.5" style={{ color: "var(--muted-color)" }}>
                {myStats.avgGoals > communityStats.avgGoals ? "↑ מעל הממוצע" : myStats.avgGoals < communityStats.avgGoals ? "↓ מתחת לממוצע" : "= ממוצע"}
              </div>
            </div>
            <div className="text-center">
              <div className="text-[10px] mb-1" style={{ color: "var(--muted-color)" }}>ממוצע קהילה</div>
              <div className="font-mono font-black text-[20px]" style={{ color: "var(--gold)" }}>{communityStats.avgGoals}</div>
              <div className="text-[10px] mt-0.5" style={{ color: "var(--muted-color)" }}>{communityStats.avgDrawPct}% תיקו</div>
            </div>
          </div>
        </Collapsible>
      )}

      {/* Community overview */}
      <Collapsible icon="🌍" title="סטטיסטיקות כלל הטורניר" defaultOpen={!myStats}>
        <div className="grid grid-cols-2 gap-2">
          <StatCard icon="⚽" label="ממוצע שערים" value={communityStats.avgGoals} sub="לכל משחק, כל הקהילה" color="var(--gold)" />
          <StatCard icon="🤝" label="% תיקו" value={`${communityStats.avgDrawPct}%`}
            sub={`${communityStats.totalDraws} מתוך ${communityStats.totalMatches}`} color="#5cc8ff" />
          <StatCard icon="👑" label="הכי מדויק" value={byExact[0]} sub={`${stats[byExact[0]]?.exact} בולים`} color="#43d17a" />
          <StatCard icon="🎯" label="מלך התיקו" value={byDraws[0]} sub={`${stats[byDraws[0]]?.draws} תיקו`} color="var(--gold-d)" />
        </div>
      </Collapsible>

      {/* Rankings */}
      <Collapsible icon="📋" title="דירוגים מעניינים">
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <div className="text-[11px] font-bold mb-2" style={{ color: "#5cc8ff" }}>🤝 הכי הרבה תיקו</div>
            <TopList items={byDraws.slice(0, 5).map(n => ({ name: n, value: `${stats[n].draws}`, color: "#5cc8ff" }))} />
          </div>
          <div>
            <div className="text-[11px] font-bold mb-2" style={{ color: "var(--gold)" }}>🔥 ממוצע שערים גבוה</div>
            <TopList items={byAvgGoals.slice(0, 5).map(n => ({ name: n, value: `${stats[n].avgGoals}`, color: "var(--gold)" }))} />
          </div>
          <div>
            <div className="text-[11px] font-bold mb-2" style={{ color: "#43d17a" }}>🛡️ הכי שמרן</div>
            <TopList items={byLowGoals.slice(0, 5).map(n => ({ name: n, value: `${stats[n].avgGoals}`, color: "#43d17a" }))} />
          </div>
          <div>
            <div className="text-[11px] font-bold mb-2" style={{ color: "var(--gold)" }}>🎯 הכי מדויק עד כה</div>
            <TopList items={byExact.slice(0, 5).map(n => ({ name: n, value: `${stats[n].exact} בולים`, color: "var(--gold)" }))} />
          </div>
        </div>
      </Collapsible>

      {/* Knockout & trends stats */}
      <KnockoutTrendsSections actualScores={actualScores} />

      {/* AI Analysis — search */}
      <Collapsible icon="🤖" title="ניתוח AI אישי + תחזית מיקום" badge="AI">
        <p className="text-[11px] mb-3" style={{ color: "var(--muted-color)" }}>
          מנתח שיטת הימור ומסיק מיקום פוטנציאלי בסוף שלב הבתים
        </p>

        {/* Search with autocomplete */}
        <div className="relative mb-4">
          <input
            type="text"
            placeholder="🔍 חפש שם משתתף..."
            value={aiSearch}
            onChange={(e) => { setAiSearch(e.target.value); setAiSearchOpen(true); setAiTarget(""); }}
            onFocus={() => setAiSearchOpen(true)}
            onBlur={() => setTimeout(() => setAiSearchOpen(false), 150)}
            className="w-full px-4 py-2.5 rounded-[12px] border text-sm focus:outline-none"
            style={{ background: "rgba(255,255,255,.05)", borderColor: "var(--border-color)", color: "var(--txt)" }}
            dir="rtl"
          />
          {aiSearchOpen && aiSearch && !aiTarget && filteredNames.length > 0 && (
            <div className="absolute top-full right-0 left-0 mt-1 rounded-[12px] border overflow-hidden z-20"
                 style={{ background: "var(--panel)", borderColor: "var(--border-color)", boxShadow: "0 4px 16px rgba(0,0,0,.4)", maxHeight: 220, overflowY: "auto" }}>
              {filteredNames.slice(0, 8).map(n => (
                <button key={n} type="button" onMouseDown={() => handleSelectAI(n)}
                        className="w-full px-4 py-2.5 text-right text-[13px] hover:bg-white/[.07] transition-colors border-t first:border-t-0"
                        style={{ borderColor: "var(--border-color)", color: "var(--txt)" }}>
                  {n}
                </button>
              ))}
            </div>
          )}
          {aiSearch && !aiTarget && filteredNames.length === 0 && (
            <p className="text-[12px] text-center py-3 mt-2" style={{ color: "var(--muted-color)" }}>לא נמצא משתתף בשם זה</p>
          )}
        </div>

        {aiTarget && stats[aiTarget] && (
          <AIAnalysis name={aiTarget} stats={stats} actualScores={actualScores} />
        )}
      </Collapsible>

    </div>
  );
}