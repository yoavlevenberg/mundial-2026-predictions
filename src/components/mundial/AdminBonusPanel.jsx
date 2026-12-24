import { useState, useEffect, useCallback, useRef } from "react";
import AdminKnockoutBracket from "@/components/mundial/AdminKnockoutBracket";
import { autoUpdateGroupStandings } from "@/lib/autoStandings";
import { db } from "@/lib/dataStore";
import Flag from "@/components/mundial/Flag";
import { normalizePlayerName, isInClosedList, CLOSED_LIST_PLAYERS } from "@/data/bonusData";
import { scorersData, leaderboardMatches } from "@/data/extraData";
import { GROUP_TEAMS, ALL_TEAMS, calcGroupStandings } from "@/lib/groupsLogic";

// Info tooltip component
function InfoTip({ text }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);
  return (
    <div className="relative inline-block" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="w-[20px] h-[20px] rounded-full font-bold text-[11px] flex items-center justify-center cursor-pointer select-none"
        style={{ background: "rgba(245,197,66,.18)", color: "var(--gold)", border: "1px solid rgba(245,197,66,.4)" }}
      >?</button>
      {open && (
        <div className="fixed z-[999] rounded-[12px] p-4 text-[12px] leading-relaxed shadow-2xl"
             style={{ background: "var(--panel-solid)", border: "2px solid var(--gold)", color: "var(--txt)", width: 320, top: "50%", left: "50%", transform: "translate(-50%, -50%)", whiteSpace: "pre-line", boxShadow: "0 12px 48px rgba(245,197,66,.3), 0 0 32px rgba(245,197,66,.2)" }}>
          {text}
        </div>
      )}
    </div>
  );
}

// All unique scorer names from the scorers display
const ALL_SCORER_OPTIONS = [
  ...new Set([
    ...scorersData.first.items.map(i => i.name),
    ...scorersData.second.items.map(i => i.name),
  ])
].sort((a, b) => a.localeCompare(b, "he"));

const GROUPS = Object.keys(GROUP_TEAMS);

// All teams sorted (he) for dropdowns
const ALL_TEAMS_FLAT = [...ALL_TEAMS].sort((a, b) => a.localeCompare(b, "he"));

const panelStyle = { background: "var(--panel)", borderColor: "var(--border-color)", boxShadow: "0 4px 18px rgba(0,0,0,.16)" };

const SECTION_TIPS = {
  groups: `מיקומים סופיים בבתים:\n• +2 נק׳ לכל נבחרת שניחשת שתעלה (מקום 1-2) ואכן עלתה\n• +1 נק׳ נוספת לכל מיקום מדויק (גם 3-4)`,
  third32: `עולות ממקום שלישי:\n• +2 נק׳ לכל נבחרת שניחשת שתעלה ממקום 3 ואכן עלתה\n• 8 עולות מתוך 12 נבחרות שלישיות`,
  semis: `חצאי גמר:\n• +1 נק׳ לכל נבחרת שניחשת לחצי גמר ואכן הגיעה\n• מקסימום 4 נקודות`,
  finals: `גמר ומיקומים:\n• +2 נק׳ לכל נבחרת שניחשת לגמר ואכן הגיעה\n• מיקומים סופיים משמשים לחישוב "הנבחרת שלי"`,
  scorers: `מלכי שערים:\n• שחקן ברשימה הסגורה: 1 נק׳ לכל גול\n• שחקן מחוץ לרשימה: 2 נק׳ לכל גול\n• בונוס אם מלך השערים הרשמי: +3 (ברשימה) / +5 (מחוץ)\n\nרשימה סגורה: אמבפה, קיין, מסי, האלנד, לאמין יאמאל, רונאלדו, דמבלה, לאוטרו, ויניסיוס`,
};

function SectionHeader({ icon, title, badge, tipKey }) {
  return (
    <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: "1px solid var(--border-color)", background: "rgba(255,255,255,.03)" }}>
      <span className="font-extrabold text-[15px]">{icon} {title}</span>
      <div className="flex items-center gap-2">
        {badge && <span className="font-mono text-[12px] px-2 py-0.5 rounded" style={{ background: "rgba(245,197,66,.15)", color: "var(--gold)" }}>{badge}</span>}
        {tipKey && <InfoTip text={SECTION_TIPS[tipKey]} />}
      </div>
    </div>
  );
}

export default function AdminBonusPanel() {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState("");

  // --- Knockout match results (manual entry) ---
  const KNOCKOUT_MATCHES = [
    { id: 73, label: "M73", home: "דרום אפריקה", away: "קנדה" },
    { id: 74, label: "M74", home: "ברזיל", away: "יפן" },
    { id: 75, label: "M75", home: "גרמניה", away: "פרגוואי" },
    { id: 76, label: "M76", home: "מרוקו", away: "הולנד" },
    { id: 77, label: "M77", home: "חוף השנהב", away: "נורווגיה" },
    { id: 78, label: "M78", home: "צרפת", away: "שוודיה" },
    { id: 79, label: "M79", home: "מקסיקו", away: "אקוודור" },
    { id: 80, label: "M80", home: "אנגליה", away: "קונגו" },
    { id: 81, label: "M81", home: "בלגיה", away: "סנגל" },
    { id: 82, label: "M82", home: 'ארה"ב', away: "בוסניה" },
    { id: 83, label: "M83", home: "ספרד", away: "אוסטריה" },
    { id: 84, label: "M84", home: "פורטוגל", away: "קרואטיה" },
    { id: 85, label: "M85", home: "שווייץ", away: "אלג'יריה" },
    { id: 86, label: "M86", home: "אוסטרליה", away: "מצרים" },
    { id: 87, label: "M87", home: "ארגנטינה", away: "קאבו ורדה" },
    { id: 88, label: "M88", home: "קולומביה", away: "גאנה" },
  ];
  const emptyKO = () => ({ home_score: "", away_score: "", match_duration: "REGULAR", fullTime_home_score: "", fullTime_away_score: "", pen_home_score: "", pen_away_score: "", winner_team: "", status: "FINISHED" });
  const [koResults, setKoResults] = useState(() => Object.fromEntries(KNOCKOUT_MATCHES.map(m => [m.id, emptyKO()])));
  const [koSaving, setKoSaving] = useState(false);
  const [koSaved, setKoSaved] = useState("");

  // --- Group standings actual results ---
  const [groupStandings, setGroupStandings] = useState(
    Object.fromEntries(GROUPS.map(g => [g, ["","","",""]]))
  );

  // --- 8 third-place qualifiers ---
  const [third32Actual, setThird32Actual] = useState(Array(8).fill(""));

  // --- Semi-finalists (4) ---
  const [semisActual, setSemisActual] = useState(Array(4).fill(""));

  // --- Finalists (2) ---
  const [finalsActual, setFinalsActual] = useState(Array(2).fill(""));

  // --- Tournament final result (champion/runner_up/third/fourth) ---
  const [finalPositions, setFinalPositions] = useState({ champion: "", runner_up: "", third: "", fourth: "" });

  // --- Goal scorers ---
  const [scorersList, setScorersList] = useState([]);
  const [newScorerName, setNewScorerName] = useState("");
  const [newScorerGoals, setNewScorerGoals] = useState("");
  const [newScorerInList, setNewScorerInList] = useState(true);
  const [topScorer, setTopScorer] = useState(""); // the actual top scorer name

  const loadKoResults = useCallback(async () => {
    const results = await db.entities.MatchResult.list(null, 500);
    const newKo = Object.fromEntries(KNOCKOUT_MATCHES.map(m => [m.id, emptyKO()]));
    results.forEach(r => {
      if (newKo[r.match_id] !== undefined) {
        newKo[r.match_id] = {
          home_score: r.home_score ?? "",
          away_score: r.away_score ?? "",
          match_duration: r.match_duration || "REGULAR",
          fullTime_home_score: r.fullTime_home_score ?? "",
          fullTime_away_score: r.fullTime_away_score ?? "",
          pen_home_score: r.pen_home_score ?? "",
          pen_away_score: r.pen_away_score ?? "",
          winner_team: r.winner_team || "",
          status: r.status || "FINISHED",
          _id: r.id,
        };
      }
    });
    setKoResults(newKo);
  }, []);

  const handleSaveKo = async (matchDef) => {
    const ko = koResults[matchDef.id];
    setKoSaving(true);
    const homeScore = Number(ko.home_score);
    const awayScore = Number(ko.away_score);
    const duration = ko.match_duration;
    // Auto-derive winner for REGULAR if not set
    let winnerTeam = ko.winner_team;
    if (duration === "REGULAR" && !winnerTeam) {
      if (homeScore > awayScore) winnerTeam = matchDef.home;
      else if (awayScore > homeScore) winnerTeam = matchDef.away;
    }
    const payload = {
      match_id: matchDef.id,
      home_score: homeScore,
      away_score: awayScore,
      status: "FINISHED",
      match_duration: duration,
      winner_team: winnerTeam || null,
      fullTime_home_score: (duration !== "REGULAR" && ko.fullTime_home_score !== "") ? Number(ko.fullTime_home_score) : null,
      fullTime_away_score: (duration !== "REGULAR" && ko.fullTime_away_score !== "") ? Number(ko.fullTime_away_score) : null,
      pen_home_score: (duration === "PENALTY_SHOOTOUT" && ko.pen_home_score !== "") ? Number(ko.pen_home_score) : null,
      pen_away_score: (duration === "PENALTY_SHOOTOUT" && ko.pen_away_score !== "") ? Number(ko.pen_away_score) : null,
      last_updated: new Date().toISOString(),
    };
    if (ko._id) {
      await db.entities.MatchResult.update(ko._id, payload);
    } else {
      const created = await db.entities.MatchResult.create(payload);
      // Store the new _id so future saves use update instead of create
      setKoResults(prev => ({ ...prev, [matchDef.id]: { ...prev[matchDef.id], _id: created.id } }));
    }
    setKoSaved(matchDef.id); setKoSaving(false);
    setTimeout(() => setKoSaved(""), 2000);
  };

  const updateKo = (matchId, field, value) => {
    setKoResults(prev => ({ ...prev, [matchId]: { ...prev[matchId], [field]: value } }));
  };

  const loadAll = useCallback(async () => {
    // Auto-fill group standings from live match results (not saved until "שמור" is clicked)
    const results = await db.entities.MatchResult.list(null, 500);
    const scoresMap = {};
    leaderboardMatches.forEach((m) => { scoresMap[m.id] = ["", ""]; });
    results.forEach((r) => { scoresMap[r.match_id] = [String(r.home_score), String(r.away_score)]; });
    const autoStandings = Object.fromEntries(
      Object.entries(GROUP_TEAMS).map(([group, teams]) => [
        group,
        calcGroupStandings(teams, scoresMap).map((t) => t.name),
      ])
    );
    setGroupStandings(autoStandings);

    // Load bonus data
    const bonusRecords = await db.entities.BonusData.list(null, 200);
    bonusRecords.forEach(r => {
      try {
        const d = JSON.parse(r.data);
        if (r.type === "round_of_32") setThird32Actual(d.teams || Array(8).fill(""));
        if (r.type === "semi_finals") setSemisActual((Array.isArray(d) ? d : d.teams) || Array(4).fill(""));
        if (r.type === "finals") {
          setFinalsActual((Array.isArray(d) ? d : d.teams) || Array(2).fill(""));
          setTopScorer(d.topScorer || "");
          setFinalPositions(d.positions || { champion: "", runner_up: "", third: "", fourth: "" });
        }
      } catch {}
    });

    // Load goal scorers
    const scorers = await db.entities.GoalScorer.list(null, 200);
    setScorersList(scorers);
  }, []);

  useEffect(() => { loadAll(); loadKoResults(); }, [loadAll, loadKoResults]);

  const saveRecord = async (type, data) => {
    const existing = await db.entities.BonusData.filter({ type });
    const payload = { type, data: JSON.stringify(data) };
    if (existing.length > 0) {
      await db.entities.BonusData.update(existing[0].id, payload);
    } else {
      await db.entities.BonusData.create(payload);
    }
  };

  const handleSaveGroup = async (group) => {
    setSaving(true);
    // Load existing full standings, merge this group's update, save
    const existing = await db.entities.BonusData.filter({ type: "group_standings" });
    const current = existing[0] ? JSON.parse(existing[0].data) : {};
    const merged = { ...current, [group]: groupStandings[group] };
    const payload = { type: "group_standings", data: JSON.stringify(merged) };
    if (existing[0]) {
      await db.entities.BonusData.update(existing[0].id, payload);
    } else {
      await db.entities.BonusData.create(payload);
    }
    setSaved(`group_${group}`); setSaving(false);
    setTimeout(() => setSaved(""), 2000);
  };

  const handleSaveThird32 = async () => {
    setSaving(true);
    await saveRecord("round_of_32", { teams: third32Actual });
    setSaved("third32"); setSaving(false);
    setTimeout(() => setSaved(""), 2000);
  };

  const handleSaveSemis = async () => {
    setSaving(true);
    await saveRecord("semi_finals", { teams: semisActual });
    setSaved("semis"); setSaving(false);
    setTimeout(() => setSaved(""), 2000);
  };

  const handleSaveFinals = async () => {
    setSaving(true);
    await saveRecord("finals", { teams: finalsActual, positions: finalPositions, topScorer });
    setSaved("finals"); setSaving(false);
    setTimeout(() => setSaved(""), 2000);
  };

  const handleAddScorer = async () => {
    if (!newScorerName.trim() || newScorerGoals === "") return;
    const normalized = normalizePlayerName(newScorerName);
    const inList = isInClosedList(normalized);
    // Check if exists
    const existing = scorersList.find(s => s.player_name === normalized);
    if (existing) {
      await db.entities.GoalScorer.update(existing.id, { goals: Number(newScorerGoals), is_in_list: inList });
    } else {
      await db.entities.GoalScorer.create({ player_name: normalized, goals: Number(newScorerGoals), is_in_list: inList });
    }
    setNewScorerName(""); setNewScorerGoals("");
    await loadAll();
  };

  const handleDeleteScorer = async (id) => {
    await db.entities.GoalScorer.delete(id);
    await loadAll();
  };

  const SaveBtn = ({ section, onClick }) => (
    <button onClick={onClick} disabled={saving}
      className="rounded-[9px] px-4 py-1.5 text-[12px] font-bold cursor-pointer border"
      style={{ background: saved === section ? "rgba(67,209,122,.2)" : "rgba(245,197,66,.15)", color: saved === section ? "var(--green)" : "var(--gold)", borderColor: saved === section ? "rgba(67,209,122,.4)" : "rgba(245,197,66,.4)" }}>
      {saving ? "שומר..." : saved === section ? "✓ נשמר!" : "💾 שמור"}
    </button>
  );

  const TeamSelect = ({ value, onChange, teams }) => (
    <select value={value} onChange={e => onChange(e.target.value)}
      className="flex-1 px-2 py-1.5 rounded-lg text-[13px] text-[var(--txt)] focus:outline-none focus:border-[var(--gold)]"
      style={{ background: "rgba(0,0,0,.3)", border: "1px solid var(--border-color)", minWidth: 0 }}>
      <option value="">-- בחר --</option>
      {(teams || ALL_TEAMS_FLAT).map(t => <option key={t} value={t}>{t}</option>)}
    </select>
  );

  return (
    <div className="flex flex-col gap-4">

      {/* 0a. Knockout bracket — auto-create R16/QF/SF/F + predictions */}
      <AdminKnockoutBracket />

      {/* 0. Knockout match results — manual entry */}
      <div className="rounded-[14px] overflow-hidden backdrop-blur-lg border" style={panelStyle}>
        <SectionHeader icon="⚡" title="תוצאות משחקי נוקאאוט" badge="הזנה ידנית" />
        <div className="p-4">
          <p className="text-[11px] text-[var(--muted-color)] mb-3">
            תוצאת 90' → לניקוד | הארכה/פנדלים → לתצוגה ולבראקט.
          </p>
          <div className="flex flex-col gap-3">
            {KNOCKOUT_MATCHES.map(matchDef => {
              const ko = koResults[matchDef.id];
              const duration = ko.match_duration;
              const isSaved = koSaved === matchDef.id;
              return (
                <div key={matchDef.id} className="rounded-[10px] p-3" style={{ background: "rgba(255,255,255,.04)", border: "1px solid var(--border-color)" }}>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded" style={{ background: "rgba(245,197,66,.15)", color: "var(--gold)" }}>{matchDef.label}</span>
                    <Flag name={matchDef.home} size={14} />
                    <span className="text-[13px] font-bold">{matchDef.home}</span>
                    <span className="text-[11px]" style={{ color: "var(--muted-color)" }}>נגד</span>
                    <span className="text-[13px] font-bold">{matchDef.away}</span>
                    <Flag name={matchDef.away} size={14} />
                  </div>

                  {/* 90' score */}
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <span className="text-[11px] w-20 flex-none" style={{ color: "var(--muted-color)" }}>תוצאת 90':</span>
                    <input type="number" min="0" max="20" placeholder="בית" value={ko.home_score}
                      onChange={e => updateKo(matchDef.id, "home_score", e.target.value)}
                      className="w-14 px-2 py-1 rounded-lg text-[13px] text-center font-mono text-[var(--txt)] focus:outline-none"
                      style={{ background: "rgba(0,0,0,.3)", border: "1px solid var(--border-color)" }} />
                    <span className="font-mono font-bold">:</span>
                    <input type="number" min="0" max="20" placeholder="חוץ" value={ko.away_score}
                      onChange={e => updateKo(matchDef.id, "away_score", e.target.value)}
                      className="w-14 px-2 py-1 rounded-lg text-[13px] text-center font-mono text-[var(--txt)] focus:outline-none"
                      style={{ background: "rgba(0,0,0,.3)", border: "1px solid var(--border-color)" }} />
                    <span className="text-[10px]" style={{ color: "rgba(245,197,66,.7)" }}>← לניקוד</span>
                  </div>

                  {/* Duration selector */}
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <span className="text-[11px] w-20 flex-none" style={{ color: "var(--muted-color)" }}>איך נגמר:</span>
                    {[["REGULAR","רגיל"],["EXTRA_TIME","הארכה"],["PENALTY_SHOOTOUT","פנדלים"]].map(([val, label]) => (
                      <button key={val} type="button"
                        onClick={() => updateKo(matchDef.id, "match_duration", val)}
                        className="px-2.5 py-1 rounded-lg text-[12px] font-semibold border cursor-pointer"
                        style={{
                          background: duration === val ? "rgba(92,200,255,.2)" : "rgba(0,0,0,.3)",
                          color: duration === val ? "#5cc8ff" : "var(--muted-color)",
                          borderColor: duration === val ? "rgba(92,200,255,.5)" : "var(--border-color)",
                        }}>
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* Full-time (after ET) score */}
                  {(duration === "EXTRA_TIME" || duration === "PENALTY_SHOOTOUT") && (
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className="text-[11px] w-20 flex-none" style={{ color: "var(--muted-color)" }}>אחרי הארכה:</span>
                      <input type="number" min="0" max="20" placeholder="בית" value={ko.fullTime_home_score}
                        onChange={e => updateKo(matchDef.id, "fullTime_home_score", e.target.value)}
                        className="w-14 px-2 py-1 rounded-lg text-[13px] text-center font-mono text-[var(--txt)] focus:outline-none"
                        style={{ background: "rgba(0,0,0,.3)", border: "1px solid var(--border-color)" }} />
                      <span className="font-mono font-bold">:</span>
                      <input type="number" min="0" max="20" placeholder="חוץ" value={ko.fullTime_away_score}
                        onChange={e => updateKo(matchDef.id, "fullTime_away_score", e.target.value)}
                        className="w-14 px-2 py-1 rounded-lg text-[13px] text-center font-mono text-[var(--txt)] focus:outline-none"
                        style={{ background: "rgba(0,0,0,.3)", border: "1px solid var(--border-color)" }} />
                      <span className="text-[10px]" style={{ color: "rgba(200,200,200,.5)" }}>← לתצוגה</span>
                    </div>
                  )}

                  {/* Penalty score */}
                  {duration === "PENALTY_SHOOTOUT" && (
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className="text-[11px] w-20 flex-none" style={{ color: "var(--muted-color)" }}>פנדלים:</span>
                      <input type="number" min="0" max="20" placeholder="בית" value={ko.pen_home_score}
                        onChange={e => updateKo(matchDef.id, "pen_home_score", e.target.value)}
                        className="w-14 px-2 py-1 rounded-lg text-[13px] text-center font-mono text-[var(--txt)] focus:outline-none"
                        style={{ background: "rgba(0,0,0,.3)", border: "1px solid rgba(245,197,66,.4)" }} />
                      <span className="font-mono font-bold">:</span>
                      <input type="number" min="0" max="20" placeholder="חוץ" value={ko.pen_away_score}
                        onChange={e => updateKo(matchDef.id, "pen_away_score", e.target.value)}
                        className="w-14 px-2 py-1 rounded-lg text-[13px] text-center font-mono text-[var(--txt)] focus:outline-none"
                        style={{ background: "rgba(0,0,0,.3)", border: "1px solid rgba(245,197,66,.4)" }} />
                      <span className="text-[10px]" style={{ color: "rgba(245,197,66,.7)" }}>← פנדלים</span>
                    </div>
                  )}

                  {/* Winner selector */}
                  <div className="flex items-center gap-2 mb-3 flex-wrap">
                    <span className="text-[11px] w-20 flex-none" style={{ color: "var(--muted-color)" }}>מי עלתה:</span>
                    {[matchDef.home, matchDef.away].map(team => (
                      <button key={team} type="button"
                        onClick={() => updateKo(matchDef.id, "winner_team", ko.winner_team === team ? "" : team)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[12px] font-semibold border cursor-pointer"
                        style={{
                          background: ko.winner_team === team ? "rgba(67,209,122,.2)" : "rgba(0,0,0,.3)",
                          color: ko.winner_team === team ? "#43d17a" : "var(--muted-color)",
                          borderColor: ko.winner_team === team ? "rgba(67,209,122,.5)" : "var(--border-color)",
                        }}>
                        <Flag name={team} size={13} /> {team}
                        {ko.winner_team === team && <span className="text-[10px]">✓</span>}
                      </button>
                    ))}
                  </div>

                  <div className="flex justify-end">
                    <button onClick={() => handleSaveKo(matchDef)} disabled={koSaving}
                      className="rounded-[9px] px-4 py-1.5 text-[12px] font-bold cursor-pointer border"
                      style={{
                        background: isSaved ? "rgba(67,209,122,.2)" : "rgba(245,197,66,.15)",
                        color: isSaved ? "var(--green)" : "var(--gold)",
                        borderColor: isSaved ? "rgba(67,209,122,.4)" : "rgba(245,197,66,.4)"
                      }}>
                      {koSaving ? "שומר..." : isSaved ? "✓ נשמר!" : "💾 שמור"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 1. Group Standings */}
      <div className="rounded-[14px] overflow-hidden backdrop-blur-lg border" style={panelStyle}>
        <SectionHeader icon="🏠" title="מיקומים סופיים בבתים" badge="לאחר 72 משחקים" tipKey="groups" />
        <div className="p-4">
          <p className="text-[11px] text-[var(--muted-color)] mb-3">המיקומים מתמלאים אוטומטית לפי התוצאות החיות. ניקוד הבונוסים יתעדכן רק לאחר לחיצה על "שמור".</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {GROUPS.map(group => (
              <div key={group} className="rounded-[10px] p-3" style={{ background: "rgba(255,255,255,.04)", border: "1px solid var(--border-color)" }}>
                <p className="font-bold text-[13px] mb-2">{group}</p>
                {[0,1,2,3].map(pos => (
                  <div key={pos} className="flex items-center gap-2 mb-1.5">
                    <span className="font-mono text-[11px] w-12 flex-none" style={{ color: pos < 2 ? "var(--green)" : "var(--muted-color)" }}>
                      מקום {pos+1}
                    </span>
                    <TeamSelect
                      value={groupStandings[group]?.[pos] || ""}
                      onChange={val => setGroupStandings(prev => {
                        const arr = [...(prev[group] || ["","","",""])];
                        arr[pos] = val;
                        return { ...prev, [group]: arr };
                      })}
                      teams={GROUP_TEAMS[group]}
                    />
                  </div>
                ))}
                <div className="flex justify-end mt-2">
                  <button
                    onClick={() => handleSaveGroup(group)}
                    disabled={saving}
                    className="rounded-[9px] px-4 py-1.5 text-[12px] font-bold cursor-pointer border"
                    style={{
                      background: saved === `group_${group}` ? "rgba(67,209,122,.2)" : "rgba(245,197,66,.15)",
                      color: saved === `group_${group}` ? "var(--green)" : "var(--gold)",
                      borderColor: saved === `group_${group}` ? "rgba(67,209,122,.4)" : "rgba(245,197,66,.4)"
                    }}>
                    {saving ? "שומר..." : saved === `group_${group}` ? "✓ נשמר!" : "💾 שמור בית"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Third-place qualifiers (8) — auto-computed */}
      <div className="rounded-[14px] overflow-hidden backdrop-blur-lg border" style={panelStyle}>
        <SectionHeader icon="3️⃣" title="8 עולות ממקום שלישי" badge="אוטומטי לאחר שלב הבתים" tipKey="third32" />
        <div className="p-4">
          <p className="text-[11px] text-[var(--muted-color)] mb-3">
            מחושב אוטומטית לפי התוצאות — <b>רק לאחר שכל 12 הבתים סיימו 3 משחקים</b>. ניתן גם לכפות חישוב ידני.
          </p>
          {third32Actual.filter(Boolean).length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3">
              {third32Actual.filter(Boolean).map((team, i) => (
                <div key={i} className="flex items-center gap-2 rounded-[8px] px-3 py-2"
                     style={{ background: "rgba(67,209,122,.08)", border: "1px solid rgba(67,209,122,.25)" }}>
                  <Flag name={team} size={16} />
                  <span className="text-[12px] font-semibold">{team}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[12px] mb-3" style={{ color: "var(--muted-color)" }}>⏳ טרם חושב — ממתין לסיום כל הבתים</p>
          )}
          <div className="flex items-center gap-3">
            <button
              onClick={async () => {
                setSaving(true);
                try {
                  await autoUpdateGroupStandings();
                  await loadAll();
                  setSaved("third32");
                  setTimeout(() => setSaved(""), 3000);
                } catch (e) { console.error(e); }
                setSaving(false);
              }}
              disabled={saving}
              className="rounded-[9px] px-4 py-1.5 text-[12px] font-bold cursor-pointer border"
              style={{
                background: saved === "third32" ? "rgba(67,209,122,.2)" : "rgba(92,200,255,.15)",
                color: saved === "third32" ? "var(--green)" : "var(--blue)",
                borderColor: saved === "third32" ? "rgba(67,209,122,.4)" : "rgba(92,200,255,.4)"
              }}>
              {saving ? "מחשב..." : saved === "third32" ? "✓ עודכן!" : "🔄 חשב / רענן אוטומטית"}
            </button>
          </div>
        </div>
      </div>

      {/* 3. Semi-finalists */}
      <div className="rounded-[14px] overflow-hidden backdrop-blur-lg border" style={panelStyle}>
        <SectionHeader icon="🥊" title="4 חצאי הגמר" badge="לאחר שמינית הגמר" tipKey="semis" />
        <div className="p-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {Array(4).fill(0).map((_, i) => (
              <div key={i} className="flex flex-col gap-1">
                <span className="font-mono text-[10px]" style={{ color: "var(--muted-color)" }}>חצי גמר {i+1}</span>
                <TeamSelect
                  value={semisActual[i] || ""}
                  onChange={val => setSemisActual(prev => { const a=[...prev]; a[i]=val; return a; })}
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end mt-3"><SaveBtn section="semis" onClick={handleSaveSemis} /></div>
        </div>
      </div>

      {/* 4. Final + positions */}
      <div className="rounded-[14px] overflow-hidden backdrop-blur-lg border" style={panelStyle}>
        <SectionHeader icon="🏆" title="גמר ומיקומים סופיים" badge="לאחר הגמר" tipKey="finals" />
        <div className="p-4">
          <p className="font-semibold text-[13px] mb-2">שתי הנבחרות בגמר:</p>
          <div className="grid grid-cols-2 gap-2 mb-4">
            {Array(2).fill(0).map((_, i) => (
              <div key={i} className="flex flex-col gap-1">
                <span className="font-mono text-[10px]" style={{ color: "var(--muted-color)" }}>{i===0?"ניצחת":"הפסידה"}</span>
                <TeamSelect
                  value={finalsActual[i] || ""}
                  onChange={val => setFinalsActual(prev => { const a=[...prev]; a[i]=val; return a; })}
                />
              </div>
            ))}
          </div>
          <p className="font-semibold text-[13px] mb-2">מיקומים סופיים (לחישוב "הנבחרת שלי"):</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
            {[["champion","🥇 אלופה"],["runner_up","🥈 סגנית"],["third","🥉 שלישית"],["fourth","4️⃣ רביעית"]].map(([key,label]) => (
              <div key={key} className="flex flex-col gap-1">
                <span className="font-mono text-[10px]" style={{ color: "var(--muted-color)" }}>{label}</span>
                <TeamSelect
                  value={finalPositions[key] || ""}
                  onChange={val => setFinalPositions(prev => ({ ...prev, [key]: val }))}
                />
              </div>
            ))}
          </div>
          <p className="font-semibold text-[13px] mb-2">מלך השערים הרשמי של הטורניר:</p>
          <select
            value={topScorer}
            onChange={e => setTopScorer(e.target.value)}
            className="w-full px-3 py-2 rounded-lg text-[13px] text-[var(--txt)] focus:outline-none focus:border-[var(--gold)] mb-3 cursor-pointer"
            style={{ background: "rgba(0,0,0,.3)", border: "1px solid var(--border-color)" }}
          >
            <option value="">-- בחר שחקן --</option>
            {ALL_SCORER_OPTIONS.map(name => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
          <div className="flex justify-end"><SaveBtn section="finals" onClick={handleSaveFinals} /></div>
        </div>
      </div>

      {/* 5. Goal Scorers */}
      <div className="rounded-[14px] overflow-hidden backdrop-blur-lg border" style={panelStyle}>
        <SectionHeader icon="⚽" title="עדכון שערי מלכי שערים" tipKey="scorers" />
        <div className="p-4">
          <p className="text-[11px] text-[var(--muted-color)] mb-3">
            רשימה סגורה: {CLOSED_LIST_PLAYERS.join(", ")} — <b>1 נקודה לגול</b> (+3 בונוס אם מלך שערים)<br/>
            שחקן מחוץ לרשימה: <b>2 נקודות לגול</b> (+5 בונוס אם מלך שערים)
          </p>

          {/* Existing scorers */}
          {scorersList.length > 0 && (
            <div className="mb-3 rounded-[10px] overflow-hidden" style={{ border: "1px solid var(--border-color)" }}>
              {scorersList.map((s, i) => (
                <div key={s.id} className="flex items-center gap-2 px-3 py-2"
                     style={{ borderTop: i > 0 ? "1px solid var(--line)" : "none", background: i % 2 === 0 ? "rgba(255,255,255,.02)" : "transparent" }}>
                  <span className="flex-1 text-[13px] font-medium">{s.player_name}</span>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded"
                        style={{ background: s.is_in_list ? "rgba(92,200,255,.15)" : "rgba(245,197,66,.15)", color: s.is_in_list ? "var(--blue)" : "var(--gold)" }}>
                    {s.is_in_list ? "רשימה" : "חוץ"}
                  </span>
                  <span className="font-mono font-black text-[16px]" style={{ color: "var(--green)", minWidth: 28 }}>{s.goals}⚽</span>
                  <button onClick={() => handleDeleteScorer(s.id)}
                    className="text-[11px] px-2 py-0.5 rounded border cursor-pointer"
                    style={{ color: "var(--red)", borderColor: "rgba(255,107,94,.3)", background: "rgba(255,107,94,.1)" }}>מחק</button>
                </div>
              ))}
            </div>
          )}

          {/* Add/update scorer */}
          <div className="flex gap-2 flex-wrap">
            <select value={newScorerName}
              onChange={e => {
                setNewScorerName(e.target.value);
                const normalized = normalizePlayerName(e.target.value);
                setNewScorerInList(isInClosedList(normalized));
              }}
              className="flex-1 min-w-[140px] px-3 py-2 rounded-lg text-[13px] text-[var(--txt)] focus:outline-none focus:border-[var(--gold)] cursor-pointer"
              style={{ background: "rgba(0,0,0,.3)", border: "1px solid var(--border-color)" }}>
              <option value="">-- בחר שחקן --</option>
              {ALL_SCORER_OPTIONS.map(name => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
            <input type="number" min="0" max="20" placeholder="שערים" value={newScorerGoals}
              onChange={e => setNewScorerGoals(e.target.value)}
              className="w-[80px] px-3 py-2 rounded-lg text-[13px] text-center font-mono text-[var(--txt)] focus:outline-none focus:border-[var(--gold)]"
              style={{ background: "rgba(0,0,0,.3)", border: "1px solid var(--border-color)" }} />
            <span className="flex items-center gap-1 text-[12px] px-2 py-1 rounded"
                  style={{ background: newScorerInList ? "rgba(92,200,255,.1)" : "rgba(245,197,66,.1)", color: newScorerInList ? "var(--blue)" : "var(--gold)" }}>
              {newScorerInList ? "📋 ברשימה" : "🆓 חוץ לרשימה"}
            </span>
            <button onClick={handleAddScorer}
              className="px-4 py-2 rounded-lg font-bold text-[13px] cursor-pointer border"
              style={{ background: "rgba(67,209,122,.15)", color: "var(--green)", borderColor: "rgba(67,209,122,.4)" }}>
              הוסף / עדכן
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}