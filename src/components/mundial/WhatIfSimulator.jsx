import { useState, useEffect, useMemo } from "react";
import { leaderboardMatches, participantPredictions } from "@/data/extraData";
import { buildLeaderboard as buildLeaderboardShared } from "@/lib/scoring";
import { computeLeaderboard, loadScoringState } from "@/lib/scoringContext";
import { calcAllBonusPoints } from "@/components/mundial/BonusCalculator";
import { normalizePlayerName } from "@/data/bonusData";
import Flag from "@/components/mundial/Flag";

const participants = Object.keys(participantPredictions).map((name) => ({ name }));

// ===== 🔮 סימולטור "מה אם" — תחזית טבלה תאורטית, לא נוגע בדאטה האמיתי =====
const SIM_SCORERS = ["אמבפה", "קיין", "האלנד", "מיקל אויארסבאל", "לאמין יאמאל", "קאי האברץ", "אוליסה", "ראפיניה", "חוליאן אלברס", "דרווין נונייס", "דני אולמו", "ברונו פרננדס"];
const SIM_CLOSED_LIST = new Set(["אמבפה", "קיין", "מסי", "האלנד", "לאמין יאמאל", "רונאלדו", "דמבלה", "לאוטרו מרטינס", "ויניסיוס"]);
const SIM_TEAMS = ["צרפת", "נורווגיה", "אנגליה", "ספרד", "בלגיה", "ארגנטינה", "שווייץ"];

export default function WhatIfSimulator() {
  const [scores, setScores] = useState({});
  const [bonusContext, setBonusContext] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const open = true;

  useEffect(() => {
    const load = async () => {
      const state = await loadScoringState();
      setScores(state.scores); setBonusContext(state.context); setLoaded(true);
    };
    load();
  }, []);

  const realBoard = useMemo(() => {
    if (!loaded || !bonusContext) return [];
    return computeLeaderboard(scores, bonusContext);
  }, [loaded, scores, bonusContext]);

  const [simScores, setSimScores] = useState({});      // {matchId: ["h","a"]}
  const [simGoals, setSimGoals] = useState({});        // {player: addedGoals}
  const [simSemis, setSimSemis] = useState([]);        // up to 4 teams
  const [simFinalists, setSimFinalists] = useState([]); // up to 2 teams
  const [simChampion, setSimChampion] = useState(null);

  const hasRes = (a) => a && String(a[0]) !== "" && String(a[1]) !== "";
  const upcoming = leaderboardMatches.filter((m) => !hasRes(scores[m.id]));

  const dirty = Object.values(simScores).some((v) => v && v[0] !== "" && v[1] !== "") ||
    Object.values(simGoals).some((g) => g > 0) || simSemis.length > 0 || simFinalists.length > 0 || !!simChampion;

  const simBoard = useMemo(() => {
    if (!open || !dirty) return null;
    // 1) merged scores
    const merged = { ...scores };
    Object.entries(simScores).forEach(([id, v]) => {
      if (v && v[0] !== "" && v[1] !== "") merged[id] = [String(v[0]), String(v[1])];
    });
    // 2) scorers with added goals (clone; create record if missing)
    const list = (bonusContext?.scorersList || []).map((s) => ({ ...s }));
    Object.entries(simGoals).forEach(([player, add]) => {
      if (!add) return;
      const rec = list.find((s) => normalizePlayerName(s.player_name) === normalizePlayerName(player));
      if (rec) rec.goals = (rec.goals || 0) + add;
      else list.push({ player_name: player, goals: add, is_in_list: SIM_CLOSED_LIST.has(player) });
    });
    // 3) ctx overrides
    const ctx = {
      ...bonusContext,
      scorersList: list,
      semisActual: simSemis.length ? simSemis : (bonusContext?.semisActual || []),
      finalsActual: simFinalists.length ? simFinalists : (bonusContext?.finalsActual || []),
      finalPositions: simChampion
        ? { champion: simChampion, runner_up: simFinalists.find((t) => t !== simChampion) || null }
        : (bonusContext?.finalPositions || null),
    };
    const board = buildLeaderboardShared(
      participants.map((p) => p.name),
      participantPredictions, leaderboardMatches, merged, ctx, calcAllBonusPoints
    );
    const realRank = {}; realBoard.forEach((p, i) => { realRank[p.name] = i; });
    return board.map((p, i) => ({ name: p.name, total: p.total, delta: (realRank[p.name] ?? i) - i }));
  }, [open, dirty, scores, simScores, simGoals, simSemis, simFinalists, simChampion, bonusContext, realBoard]);

  const toggleIn = (arr, setArr, team, max) => {
    setArr((prev) => prev.includes(team) ? prev.filter((t) => t !== team) : (prev.length < max ? [...prev, team] : prev));
  };
  const reset = () => { setSimScores({}); setSimGoals({}); setSimSemis([]); setSimFinalists([]); setSimChampion(null); };

  if (!loaded) return <div className="text-center py-10 text-[13px]" style={{ color: "var(--muted-color)" }}>טוען…</div>;

  return (
    <div className="rounded-[14px] mb-3.5 overflow-hidden"
         style={{ background: open ? "rgba(77,216,255,.05)" : "rgba(6,6,6,.9)", border: `1px solid ${open ? "rgba(77,216,255,.35)" : "rgba(90,130,200,.2)"}` }}>
      <div className="w-full flex items-center gap-2 px-4 py-3" style={{ borderBottom: "1px solid rgba(77,216,255,.2)" }}>
        <span className="text-[14px] font-bold" style={{ color: "#4DD8FF" }}>🔮 מה אם? — סימולטור</span>
        <span className="text-[10px]" style={{ color: "var(--muted-color)" }}>תרחיש תוצאות תאורטי — לא משפיע על הטבלה האמיתית</span>
      </div>
      {open && (
        <div className="px-4 pb-4 space-y-3.5">
          {/* 1) תוצאות משחקים */}
          {upcoming.length > 0 && (
            <div>
              <p className="text-[11px] font-bold mb-1.5" style={{ color: "#4DD8FF" }}>⚽ תוצאות תאורטיות למשחקים הקרובים (תוצאת 90 דקות)</p>
              <div className="space-y-1.5">
                {upcoming.map((m) => {
                  const v = simScores[m.id] || ["", ""];
                  const setV = (idx, val) => setSimScores((prev) => {
                    const nv = [...(prev[m.id] || ["", ""])];
                    nv[idx] = val.replace(/[^0-9]/g, "").slice(0, 2);
                    return { ...prev, [m.id]: nv };
                  });
                  return (
                    <div key={m.id} className="flex items-center gap-2 text-[11.5px]">
                      <span className="flex-1 truncate">{m.home} - {m.away}</span>
                      <input inputMode="numeric" value={v[0]} onChange={(e) => setV(0, e.target.value)} placeholder="-"
                             className="w-9 text-center rounded-[6px] py-1 font-mono outline-none"
                             style={{ background: "rgba(255,255,255,.06)", border: "1px solid var(--line)", color: "var(--txt)" }} />
                      <span style={{ color: "var(--muted-color)" }}>:</span>
                      <input inputMode="numeric" value={v[1]} onChange={(e) => setV(1, e.target.value)} placeholder="-"
                             className="w-9 text-center rounded-[6px] py-1 font-mono outline-none"
                             style={{ background: "rgba(255,255,255,.06)", border: "1px solid var(--line)", color: "var(--txt)" }} />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2) שערים תאורטיים למלכי שערים */}
          <div>
            <p className="text-[11px] font-bold mb-1.5" style={{ color: "#4DD8FF" }}>👟 שערים נוספים למלכי השערים (+)</p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              {SIM_SCORERS.map((pl) => (
                <div key={pl} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate">{pl}</span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => setSimGoals((g) => ({ ...g, [pl]: Math.max(0, (g[pl] || 0) - 1) }))}
                            className="w-5 h-5 rounded-[5px] text-[11px] font-bold" style={{ background: "rgba(255,255,255,.07)", color: "var(--muted-color)" }}>−</button>
                    <span className="w-5 text-center font-mono font-bold" style={{ color: (simGoals[pl] || 0) > 0 ? "#4DD8FF" : "var(--muted-color)" }}>{simGoals[pl] || 0}</span>
                    <button type="button" onClick={() => setSimGoals((g) => ({ ...g, [pl]: Math.min(9, (g[pl] || 0) + 1) }))}
                            className="w-5 h-5 rounded-[5px] text-[11px] font-bold" style={{ background: "rgba(77,216,255,.15)", color: "#4DD8FF" }}>+</button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3) עולות לחצי + גמר + אלופה */}
          <div>
            <p className="text-[11px] font-bold mb-1.5" style={{ color: "#4DD8FF" }}>🏆 עולות לחצי הגמר (בחר עד 4)</p>
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {SIM_TEAMS.map((t) => (
                <button key={t} type="button" onClick={() => toggleIn(simSemis, setSimSemis, t, 4)}
                        className="text-[11px] font-bold rounded-full px-2.5 py-1 flex items-center gap-1"
                        style={{ background: simSemis.includes(t) ? "rgba(179,157,219,.2)" : "rgba(255,255,255,.04)",
                                 border: `1px solid ${simSemis.includes(t) ? "#b39ddb" : "rgba(255,255,255,.12)"}`,
                                 color: simSemis.includes(t) ? "#b39ddb" : "var(--muted-color)" }}>
                  {simSemis.includes(t) ? "✓ " : ""}{t} <Flag name={t} size={12} />
                </button>
              ))}
            </div>
            <p className="text-[11px] font-bold mb-1.5" style={{ color: "#4DD8FF" }}>🥇 עולות לגמר (בחר 2) + לחיצה כפולה = אלופה 👑</p>
            <div className="flex flex-wrap gap-1.5">
              {SIM_TEAMS.map((t) => {
                const inF = simFinalists.includes(t);
                const champ = simChampion === t;
                return (
                  <button key={t} type="button"
                          onClick={() => {
                            if (!inF) { toggleIn(simFinalists, setSimFinalists, t, 2); }
                            else if (!champ) { setSimChampion(t); }
                            else { setSimChampion(null); setSimFinalists((prev) => prev.filter((x) => x !== t)); }
                          }}
                          className="text-[11px] font-bold rounded-full px-2.5 py-1 flex items-center gap-1"
                          style={{ background: champ ? "rgba(245,197,66,.25)" : inF ? "rgba(245,197,66,.1)" : "rgba(255,255,255,.04)",
                                   border: `1px solid ${champ ? "var(--gold)" : inF ? "rgba(245,197,66,.5)" : "rgba(255,255,255,.12)"}`,
                                   color: inF ? "var(--gold)" : "var(--muted-color)" }}>
                    {champ ? "👑 " : inF ? "✓ " : ""}{t} <Flag name={t} size={12} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* תוצאת הסימולציה */}
          {simBoard && (
            <div className="rounded-[10px] overflow-hidden" style={{ border: "1px solid rgba(77,216,255,.3)" }}>
              <div className="px-3 py-2 text-[11px] font-bold flex items-center justify-between" style={{ background: "rgba(77,216,255,.08)", color: "#4DD8FF" }}>
                <span>🔮 הטבלה התאורטית</span>
                <button type="button" onClick={reset} className="text-[10px] font-bold" style={{ color: "#ff6b5e" }}>אפס סימולציה</button>
              </div>
              <div style={{ maxHeight: 320, overflowY: "auto" }}>
                {simBoard.map((p, i) => (
                  <div key={p.name} className="flex items-center gap-2 px-3 py-1.5 text-[11.5px]"
                       style={{ borderTop: i > 0 ? "1px solid rgba(255,255,255,.05)" : "none", background: i % 2 ? "rgba(255,255,255,.015)" : "transparent" }}>
                    <span className="font-mono font-bold w-6 text-center flex-none" style={{ color: i < 3 ? "var(--gold)" : "var(--muted-color)" }}>{i + 1}</span>
                    <span className="flex-1 truncate font-semibold">{p.name}</span>
                    {p.delta !== 0 && (
                      <span className="font-mono text-[10px] font-bold flex-none" style={{ color: p.delta > 0 ? "#43d17a" : "#ff6b5e" }}>
                        {p.delta > 0 ? `▲${p.delta}` : `▼${Math.abs(p.delta)}`}
                      </span>
                    )}
                    <span className="font-mono font-black flex-none w-10 text-left" style={{ color: "#4DD8FF" }}>{p.total}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {open && !dirty && (
            <p className="text-[10.5px] text-center" style={{ color: "var(--muted-color)" }}>הזן תוצאה, שערים או עולות — והטבלה התאורטית תופיע כאן</p>
          )}
        </div>
      )}
    </div>
  );
}

