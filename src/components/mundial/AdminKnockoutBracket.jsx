import { useState, useEffect, useCallback } from "react";
import { db } from "@/lib/dataStore";
import Flag from "@/components/mundial/Flag";
import { participantPredictions } from "@/data/extraData";

const PARTICIPANTS = Object.keys(participantPredictions);

// R32 match IDs (73-88) and their bracket slot index
// Winners feed into R16 slots: slot 0 = winner(73) vs winner(74), etc.
const R32_BRACKET = [
  { slot: 0, m1: 73, m2: 74 },
  { slot: 1, m1: 75, m2: 76 },
  { slot: 2, m1: 77, m2: 78 },
  { slot: 3, m1: 79, m2: 80 },
  { slot: 4, m1: 81, m2: 82 },
  { slot: 5, m1: 83, m2: 84 },
  { slot: 6, m1: 85, m2: 86 },
  { slot: 7, m1: 87, m2: 88 },
];

// R16 bracket feeds into QF
const R16_TO_QF = [
  { slot: 0, m1_slot: 0, m2_slot: 1 },
  { slot: 1, m1_slot: 2, m2_slot: 3 },
  { slot: 2, m1_slot: 4, m2_slot: 5 },
  { slot: 3, m1_slot: 6, m2_slot: 7 },
];

// QF feeds into SF
const QF_TO_SF = [
  { slot: 0, m1_slot: 0, m2_slot: 1 },
  { slot: 1, m1_slot: 2, m2_slot: 3 },
];

// SF feeds into F
const SF_TO_F = [{ slot: 0, m1_slot: 0, m2_slot: 1 }];

const ROUND_LABELS = { R16: "שמינית גמר", QF: "רבע גמר", SF: "חצי גמר", F: "גמר" };
const ROUND_START_ID = { R16: 89, QF: 97, SF: 101, SF3: 103, F: 104 };

const panelStyle = { background: "var(--panel)", borderColor: "var(--border-color)", boxShadow: "0 4px 18px rgba(0,0,0,.16)" };

function getMatchId(round, slotIndex) {
  if (round === "R16") return 89 + slotIndex;
  if (round === "QF") return 97 + slotIndex;
  if (round === "SF") return 101 + slotIndex;
  if (round === "F") return 104;
  return null;
}

export default function AdminKnockoutBracket() {
  const [r32Results, setR32Results] = useState({});       // matchId -> winner_team
  const [knockoutMatches, setKnockoutMatches] = useState([]); // KnockoutMatch entities
  const [predictions, setPredictions] = useState({});     // `${matchId}_${participantName}` -> { home, away }
  const [selectedRound, setSelectedRound] = useState("R16");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    // Load R32 results (match IDs 73-88 from MatchResult)
    const results = await db.entities.MatchResult.list(null, 500);
    const r32Map = {};
    results.forEach(r => {
      if (r.match_id >= 73 && r.match_id <= 88 && r.winner_team) {
        r32Map[r.match_id] = r.winner_team;
      }
    });
    setR32Results(r32Map);

    // Load knockout matches
    const km = await db.entities.KnockoutMatch.list(null, 100);
    setKnockoutMatches(km);

    // Load predictions
    const preds = await db.entities.KnockoutPrediction.list(null, 2000);
    const predMap = {};
    preds.forEach(p => {
      predMap[`${p.match_id}_${p.participant_name}`] = { id: p.id, home: p.home_score, away: p.away_score };
    });
    setPredictions(predMap);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  // Compute which R16 matches can be auto-created
  const pendingR16 = R32_BRACKET.filter(({ slot, m1, m2 }) => {
    const home = r32Results[m1];
    const away = r32Results[m2];
    const matchId = getMatchId("R16", slot);
    const exists = knockoutMatches.find(k => k.match_id === matchId);
    return home && away && !exists;
  });

  // Compute pending R16→QF
  const r16Matches = knockoutMatches.filter(k => k.round === "R16");
  const r16Winners = {};
  r16Matches.forEach(k => { if (k.winner_team) r16Winners[k.slot_index] = k.winner_team; });

  const pendingQF = R16_TO_QF.filter(({ slot, m1_slot, m2_slot }) => {
    const home = r16Winners[m1_slot];
    const away = r16Winners[m2_slot];
    const matchId = getMatchId("QF", slot);
    const exists = knockoutMatches.find(k => k.match_id === matchId);
    return home && away && !exists;
  });

  // QF → SF
  const qfMatches = knockoutMatches.filter(k => k.round === "QF");
  const qfWinners = {};
  qfMatches.forEach(k => { if (k.winner_team) qfWinners[k.slot_index] = k.winner_team; });

  const pendingSF = QF_TO_SF.filter(({ slot, m1_slot, m2_slot }) => {
    const home = qfWinners[m1_slot];
    const away = qfWinners[m2_slot];
    const matchId = getMatchId("SF", slot);
    const exists = knockoutMatches.find(k => k.match_id === matchId);
    return home && away && !exists;
  });

  // SF → F
  const sfMatches = knockoutMatches.filter(k => k.round === "SF");
  const sfWinners = {};
  sfMatches.forEach(k => { if (k.winner_team) sfWinners[k.slot_index] = k.winner_team; });

  const pendingF = SF_TO_F.filter(({ slot, m1_slot, m2_slot }) => {
    const home = sfWinners[m1_slot];
    const away = sfWinners[m2_slot];
    const matchId = getMatchId("F", slot);
    const exists = knockoutMatches.find(k => k.match_id === matchId);
    return home && away && !exists;
  });

  const totalPending = pendingR16.length + pendingQF.length + pendingSF.length + pendingF.length;

  const autoCreateMatches = async () => {
    setSaving(true);
    const toCreate = [];

    pendingR16.forEach(({ slot, m1, m2 }) => {
      toCreate.push({ match_id: getMatchId("R16", slot), round: "R16", slot_index: slot, home_team: r32Results[m1], away_team: r32Results[m2], source_match1_id: m1, source_match2_id: m2, status: "SCHEDULED" });
    });
    pendingQF.forEach(({ slot, m1_slot, m2_slot }) => {
      toCreate.push({ match_id: getMatchId("QF", slot), round: "QF", slot_index: slot, home_team: r16Winners[m1_slot], away_team: r16Winners[m2_slot], status: "SCHEDULED" });
    });
    pendingSF.forEach(({ slot, m1_slot, m2_slot }) => {
      toCreate.push({ match_id: getMatchId("SF", slot), round: "SF", slot_index: slot, home_team: qfWinners[m1_slot], away_team: qfWinners[m2_slot], status: "SCHEDULED" });
    });
    pendingF.forEach(({ slot, m1_slot, m2_slot }) => {
      toCreate.push({ match_id: getMatchId("F", slot), round: "F", slot_index: slot, home_team: sfWinners[m1_slot], away_team: sfWinners[m2_slot], status: "SCHEDULED" });
    });

    for (const m of toCreate) {
      await db.entities.KnockoutMatch.create(m);
    }

    setSaved("auto"); setSaving(false);
    setTimeout(() => setSaved(""), 2000);
    await load();
  };

  const roundMatches = knockoutMatches.filter(k => k.round === selectedRound)
    .sort((a, b) => a.slot_index - b.slot_index);

  const setPred = (matchId, participantName, field, value) => {
    const key = `${matchId}_${participantName}`;
    setPredictions(prev => ({
      ...prev,
      [key]: { ...prev[key], [field]: value }
    }));
  };

  const saveRoundPredictions = async () => {
    setSaving(true);
    for (const match of roundMatches) {
      for (const name of PARTICIPANTS) {
        const key = `${match.match_id}_${name}`;
        const pred = predictions[key];
        if (!pred || pred.home === undefined || pred.home === "" || pred.away === undefined || pred.away === "") continue;
        const payload = {
          match_id: match.match_id,
          participant_name: name,
          home_score: Number(pred.home),
          away_score: Number(pred.away),
        };
        if (pred.id) {
          await db.entities.KnockoutPrediction.update(pred.id, payload);
        } else {
          const created = await db.entities.KnockoutPrediction.create(payload);
          setPredictions(prev => ({ ...prev, [key]: { ...prev[key], id: created.id } }));
        }
      }
    }
    setSaved("preds"); setSaving(false);
    setTimeout(() => setSaved(""), 2000);
  };

  const saveMatchResult = async (match) => {
    setSaving(true);
    const homeScore = Number(match._editHome ?? match.home_score ?? 0);
    const awayScore = Number(match._editAway ?? match.away_score ?? 0);
    const duration = match._editDuration ?? match.match_duration ?? "REGULAR";
    const winner = match._editWinner ?? match.winner_team ?? (homeScore > awayScore ? match.home_team : awayScore > homeScore ? match.away_team : null);
    await db.entities.KnockoutMatch.update(match.id, {
      home_score: homeScore, away_score: awayScore,
      match_duration: duration, winner_team: winner, status: "FINISHED",
    });
    setSaved(`result_${match.match_id}`); setSaving(false);
    setTimeout(() => setSaved(""), 2000);
    await load();
  };

  if (loading) return <div className="py-8 text-center text-[var(--muted-color)] text-sm">טוען...</div>;

  return (
    <div className="flex flex-col gap-4">
      {/* Auto-create banner */}
      {totalPending > 0 && (
        <div className="rounded-[14px] p-4 flex items-center justify-between gap-3"
             style={{ background: "rgba(67,209,122,.08)", border: "1px solid rgba(67,209,122,.3)" }}>
          <div>
            <p className="font-bold text-[14px] text-[var(--green)]">🎯 {totalPending} משחקים חדשים מוכנים לייצור</p>
            <p className="text-[11px] text-[var(--muted-color)] mt-0.5">
              הניצחות מהשלב הקודם כבר ידועות — לחץ כדי לצור את כרטיסיות המשחק אוטומטית
            </p>
          </div>
          <button onClick={autoCreateMatches} disabled={saving}
            className="px-4 py-2 rounded-[10px] font-bold text-[13px] border cursor-pointer flex-none"
            style={{ background: "rgba(67,209,122,.2)", color: "var(--green)", borderColor: "rgba(67,209,122,.4)" }}>
            {saving ? "יוצר..." : saved === "auto" ? "✓ נוצר!" : "⚡ צור משחקים"}
          </button>
        </div>
      )}

      {/* Round selector */}
      <div className="rounded-[14px] overflow-hidden backdrop-blur-lg border" style={panelStyle}>
        <div className="flex items-center justify-between px-4 py-3"
             style={{ borderBottom: "1px solid var(--border-color)", background: "rgba(255,255,255,.03)" }}>
          <span className="font-extrabold text-[15px]">🏆 ניחושים שלב נוקאאוט</span>
          <div className="flex gap-1">
            {["R16", "QF", "SF", "F"].map(r => {
              const count = knockoutMatches.filter(k => k.round === r).length;
              return (
                <button key={r} onClick={() => setSelectedRound(r)}
                  className="px-3 py-1 rounded-lg text-[12px] font-bold border cursor-pointer"
                  style={{
                    background: selectedRound === r ? "rgba(245,197,66,.2)" : "rgba(0,0,0,.2)",
                    color: selectedRound === r ? "var(--gold)" : "var(--muted-color)",
                    borderColor: selectedRound === r ? "rgba(245,197,66,.4)" : "var(--border-color)",
                  }}>
                  {r} {count > 0 && <span className="opacity-60 text-[10px]">({count})</span>}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-4">
          {roundMatches.length === 0 ? (
            <div className="py-6 text-center text-[var(--muted-color)] text-[13px]">
              {totalPending > 0 ? "לחץ על 'צור משחקים' למעלה כדי לצור את משחקי השלב הזה" : "⏳ ממתין לסיום שלב הקודם"}
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {roundMatches.map(match => (
                <div key={match.match_id} className="rounded-[12px] overflow-hidden"
                     style={{ border: "1px solid var(--border-color)", background: "rgba(255,255,255,.03)" }}>
                  {/* Match header */}
                  <div className="px-4 py-3 flex items-center gap-3"
                       style={{ background: "rgba(255,255,255,.04)", borderBottom: "1px solid var(--border-color)" }}>
                    <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded"
                          style={{ background: "rgba(245,197,66,.15)", color: "var(--gold)" }}>
                      {ROUND_LABELS[match.round]} #{match.slot_index + 1}
                    </span>
                    <Flag name={match.home_team} size={16} />
                    <span className="font-bold text-[14px]">{match.home_team}</span>
                    <span className="text-[12px]" style={{ color: "var(--muted-color)" }}>נגד</span>
                    <span className="font-bold text-[14px]">{match.away_team}</span>
                    <Flag name={match.away_team} size={16} />
                    {match.status === "FINISHED" && (
                      <span className="mr-auto font-mono font-black text-[13px]" style={{ color: "var(--green)" }}>
                        {match.home_score}:{match.away_score} ✓
                      </span>
                    )}
                  </div>

                  {/* Result entry */}
                  <div className="px-4 py-3" style={{ borderBottom: "1px solid var(--border-color)", background: "rgba(0,0,0,.1)" }}>
                    <p className="text-[11px] font-semibold mb-2" style={{ color: "var(--gold)" }}>📋 הזן תוצאה סופית:</p>
                    <div className="flex items-center gap-2 flex-wrap">
                      <input type="number" min="0" max="20" placeholder="בית"
                        defaultValue={match.home_score ?? ""}
                        onChange={e => { match._editHome = e.target.value; }}
                        className="w-14 px-2 py-1 rounded-lg text-[13px] text-center font-mono text-[var(--txt)] focus:outline-none"
                        style={{ background: "rgba(0,0,0,.3)", border: "1px solid var(--border-color)" }} />
                      <span className="font-mono font-bold">:</span>
                      <input type="number" min="0" max="20" placeholder="חוץ"
                        defaultValue={match.away_score ?? ""}
                        onChange={e => { match._editAway = e.target.value; }}
                        className="w-14 px-2 py-1 rounded-lg text-[13px] text-center font-mono text-[var(--txt)] focus:outline-none"
                        style={{ background: "rgba(0,0,0,.3)", border: "1px solid var(--border-color)" }} />
                      {[["REGULAR","רגיל"],["EXTRA_TIME","הארכה"],["PENALTY_SHOOTOUT","פנדלים"]].map(([val, label]) => (
                        <button key={val} type="button"
                          onClick={() => { match._editDuration = val; }}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer"
                          style={{ background: "rgba(0,0,0,.3)", color: "var(--muted-color)", borderColor: "var(--border-color)" }}>
                          {label}
                        </button>
                      ))}
                      <span className="text-[10px]" style={{ color: "var(--muted-color)" }}>מי עלתה:</span>
                      {[match.home_team, match.away_team].filter(Boolean).map(team => (
                        <button key={team} type="button"
                          onClick={() => { match._editWinner = team; }}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer"
                          style={{ background: match.winner_team === team ? "rgba(67,209,122,.2)" : "rgba(0,0,0,.2)", color: match.winner_team === team ? "var(--green)" : "var(--muted-color)", borderColor: "var(--border-color)" }}>
                          <Flag name={team} size={12} /> {team}
                        </button>
                      ))}
                      <button onClick={() => saveMatchResult(match)} disabled={saving}
                        className="px-3 py-1 rounded-[8px] text-[12px] font-bold border cursor-pointer"
                        style={{
                          background: saved === `result_${match.match_id}` ? "rgba(67,209,122,.2)" : "rgba(245,197,66,.15)",
                          color: saved === `result_${match.match_id}` ? "var(--green)" : "var(--gold)",
                          borderColor: saved === `result_${match.match_id}` ? "rgba(67,209,122,.4)" : "rgba(245,197,66,.4)"
                        }}>
                        {saved === `result_${match.match_id}` ? "✓ נשמר!" : "💾 שמור תוצאה"}
                      </button>
                    </div>
                  </div>

                  {/* Predictions grid */}
                  <div className="px-4 py-3">
                    <p className="text-[11px] font-semibold mb-2" style={{ color: "var(--muted-color)" }}>
                      ניחושים משתתפים ({PARTICIPANTS.length}):
                    </p>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      {PARTICIPANTS.map(name => {
                        const key = `${match.match_id}_${name}`;
                        const pred = predictions[key] || {};
                        return (
                          <div key={name} className="flex items-center gap-1.5 rounded-[8px] px-2 py-1.5"
                               style={{ background: "rgba(0,0,0,.2)", border: "1px solid var(--border-color)" }}>
                            <span className="text-[10px] flex-1 truncate" style={{ color: "var(--txt)" }}>{name}</span>
                            <input type="number" min="0" max="20" placeholder="-"
                              value={pred.home ?? ""}
                              onChange={e => setPred(match.match_id, name, "home", e.target.value)}
                              className="w-8 text-center font-mono text-[12px] text-[var(--txt)] focus:outline-none rounded"
                              style={{ background: "rgba(0,0,0,.3)", border: "1px solid var(--border-color)" }} />
                            <span className="font-mono text-[10px]">:</span>
                            <input type="number" min="0" max="20" placeholder="-"
                              value={pred.away ?? ""}
                              onChange={e => setPred(match.match_id, name, "away", e.target.value)}
                              className="w-8 text-center font-mono text-[12px] text-[var(--txt)] focus:outline-none rounded"
                              style={{ background: "rgba(0,0,0,.3)", border: "1px solid var(--border-color)" }} />
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex justify-end mt-3">
                      <button onClick={saveRoundPredictions} disabled={saving}
                        className="px-4 py-1.5 rounded-[9px] text-[12px] font-bold border cursor-pointer"
                        style={{
                          background: saved === "preds" ? "rgba(67,209,122,.2)" : "rgba(92,200,255,.15)",
                          color: saved === "preds" ? "var(--green)" : "var(--blue)",
                          borderColor: saved === "preds" ? "rgba(67,209,122,.4)" : "rgba(92,200,255,.4)"
                        }}>
                        {saving ? "שומר..." : saved === "preds" ? "✓ ניחושים נשמרו!" : "💾 שמור כל הניחושים"}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}