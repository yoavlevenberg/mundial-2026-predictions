import { useState, useCallback, useEffect } from "react";
import { leaderboardMatches } from "@/data/extraData";
import { db } from "@/lib/dataStore";
import ResetDemoButton from "@/components/mundial/ResetDemoButton";
import Flag from "@/components/mundial/Flag";
import AdminBonusPanel from "@/components/mundial/AdminBonusPanel";

export default function AdminScores() {
  const [scores, setScores] = useState({});
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const loadScores = useCallback(async () => {
    const results = await db.entities.MatchResult.list(null, 500);
    const map = {};
    leaderboardMatches.forEach((m) => { map[m.id] = ["", ""]; });
    results.forEach((r) => {
      map[r.match_id] = [String(r.home_score), String(r.away_score)];
    });
    setScores(map);

    setLoaded(true);
  }, []);

  useEffect(() => { loadScores(); }, [loadScores]);

  const updateScore = useCallback((id, idx, val) => {
    setScores((prev) => {
      const next = { ...prev, [id]: [...(prev[id] || ["", ""])] };
      next[id][idx] = val === "" ? "" : String(Math.max(0, Math.min(20, Number(val))));
      return next;
    });
  }, []);

  const saveScores = useCallback(async () => {
    setSaving(true);
    try {
      const results = [];
      for (const m of leaderboardMatches) {
        const s = scores[m.id];
        if (!s || s[0] === "" || s[1] === "") continue;
        results.push({ match_id: m.id, home_score: Number(s[0]), away_score: Number(s[1]) });
      }
      const existing = await db.entities.MatchResult.list(null, 500);
      for (const r of results) {
        // update EVERY record of this match (legacy data could hold duplicates)
        const recs = existing.filter((e) => Number(e.match_id) === r.match_id);
        if (recs.length) { for (const rec of recs) await db.entities.MatchResult.update(rec.id, r); }
        else await db.entities.MatchResult.create({ ...r, status: "FINISHED" });
      }
      await loadScores();
      alert("✅ התוצאות נשמרו בהצלחה!");
    } catch (err) {
      alert("❌ השמירה נכשלה: " + (err.message || "שגיאה לא ידועה"));
    } finally {
      setSaving(false);
    }
  }, [scores, loadScores]);

  const clearAll = useCallback(async () => {
    if (!window.confirm("למחוק את כל התוצאות? אפשר לשחזר אותן בכפתור איפוס נתוני הדמו.")) return;
    setSaving(true);
    try {
      const all = await db.entities.MatchResult.list(null, 500);
      for (const r of all) await db.entities.MatchResult.delete(r.id);
      const init = {};
      leaderboardMatches.forEach((m) => { init[m.id] = ["", ""]; });
      setScores(init);
    } catch (err) {
      alert("❌ הניקוי נכשל: " + (err.message || "שגיאה לא ידועה"));
    } finally {
      setSaving(false);
    }
  }, []);

  const filledCount = Object.values(scores).filter((s) => s && s[0] !== "" && s[1] !== "").length;

  const [activeSection, setActiveSection] = useState("matches");
  if (!loaded) {
    return (
      <div className="flex items-center justify-center py-12 text-[var(--muted-color)]">
        <span className="font-mono text-sm">טוען...</span>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-3 rounded-[10px] px-3 py-2 text-[12px] text-center font-semibold" style={{ background: "rgba(245,197,66,.12)", border: "1px solid rgba(245,197,66,.4)", color: "var(--gold)" }}>
        מצב דמו — העריכות נשמרות רק בדפדפן שלך ולא משפיעות על אף אחד אחר
        <ResetDemoButton onDone={loadScores} className="mr-3 px-3 py-1 rounded-[8px] border text-[12px] font-bold cursor-pointer" style={{ borderColor: "var(--gold)", color: "var(--gold)", background: "rgba(0,0,0,.2)" }} />
      </div>
      {/* Section tabs */}
      <div className="flex gap-2 mb-4 flex-wrap">
        {[
          { id: "matches", label: `⚽ ${leaderboardMatches.length} משחקים` },
          { id: "bonus", label: "🏆 שלבים נוספים" },
        ].map(tab => (
          <button key={tab.id} onClick={() => setActiveSection(tab.id)}
            className="px-4 py-2 rounded-[10px] text-[13px] font-semibold border transition-all"
            style={{
              background: activeSection === tab.id ? "rgba(245,197,66,.18)" : "var(--panel)",
              borderColor: activeSection === tab.id ? "var(--gold)" : "var(--border-color)",
              color: activeSection === tab.id ? "var(--gold)" : "var(--muted-color)",
            }}>
            {tab.label}
          </button>
        ))}
      </div>

      {activeSection === "bonus" && <AdminBonusPanel />}

      {activeSection === "matches" && (
    <div className="rounded-[14px] overflow-hidden backdrop-blur-lg border"
         style={{ background: "var(--panel)", borderColor: "var(--border-color)", boxShadow: "0 4px 18px rgba(0,0,0,.16)" }}>
      <div className="flex items-center justify-between px-4 py-3"
           style={{ borderBottom: "1px solid var(--border-color)", background: "rgba(255,255,255,.03)" }}>
        <span className="font-extrabold text-[15px]">
          הזנת תוצאות ·{" "}
          <span className="font-mono text-[var(--gold)] text-[13px]">{filledCount}/{leaderboardMatches.length}</span>
        </span>
        <div className="flex gap-2">
          <button onClick={clearAll} disabled={saving}
                  className="rounded-[9px] px-3 py-1.5 text-[12px] font-medium cursor-pointer border select-none"
                  style={{ background: "rgba(255,107,94,.12)", color: "var(--red)", borderColor: "rgba(255,107,94,.3)" }}>
            נקה הכל
          </button>
          <button onClick={saveScores} disabled={saving}
                  className="rounded-[9px] px-3 py-1.5 text-[12px] font-bold cursor-pointer border select-none"
                  style={{ background: "rgba(67,209,122,.15)", color: "var(--green)", borderColor: "rgba(67,209,122,.4)" }}>
            {saving ? "שומר..." : "💾 שמור"}
          </button>
        </div>
      </div>
      <div className="max-h-[600px] overflow-y-auto custom-scrollbar">
        {leaderboardMatches.map((m, idx) => {
          const isDone = scores[m.id] && scores[m.id][0] !== "" && scores[m.id][1] !== "";
          return (
            <div key={m.id} className="grid items-center gap-2.5 px-3.5 py-2.5"
                 style={{
                   gridTemplateColumns: "34px 1fr auto",
                   borderTop: idx > 0 ? "1px solid var(--line)" : "none",
                   background: isDone ? "rgba(67,209,122,.06)" : "transparent",
                 }}>
              <span className="font-mono text-[10px] text-[var(--muted-color)]">{m.date}</span>
              <span className="text-[12.5px] min-w-0 leading-tight flex items-center gap-1 flex-wrap">
                <Flag name={m.home} size={14} /><span className="font-semibold">{m.home}</span>
                <span className="text-[var(--muted-color)] mx-0.5">vs</span>
                <Flag name={m.away} size={14} /><span className="text-[var(--muted-color)]">{m.away}</span>
              </span>
              <span className="inline-flex items-center gap-1.5" dir="rtl">
                <input type="number" min="0" max="20"
                       value={scores[m.id]?.[0] ?? ""}
                       onChange={(e) => updateScore(m.id, 0, e.target.value)}
                       className="w-[34px] h-[34px] text-center rounded-lg border text-[var(--txt)] font-mono font-bold text-[15px] p-0 focus:outline-none focus:border-[var(--gold)]"
                       style={{ background: "rgba(0,0,0,.25)", borderColor: "var(--border-color)" }} />
                <span className="text-[var(--muted-color)] font-mono">:</span>
                <input type="number" min="0" max="20"
                       value={scores[m.id]?.[1] ?? ""}
                       onChange={(e) => updateScore(m.id, 1, e.target.value)}
                       className="w-[34px] h-[34px] text-center rounded-lg border text-[var(--txt)] font-mono font-bold text-[15px] p-0 focus:outline-none focus:border-[var(--gold)]"
                       style={{ background: "rgba(0,0,0,.25)", borderColor: "var(--border-color)" }} />
              </span>
            </div>
          );
        })}
      </div>
    </div>
      )}
    </div>
  );
}