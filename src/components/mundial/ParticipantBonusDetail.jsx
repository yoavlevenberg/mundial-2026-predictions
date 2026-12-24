import Flag from "@/components/mundial/Flag";
import { participantBonusData, normalizePlayerName, isInClosedList } from "@/data/bonusData";

// Shows a clear breakdown of all bonus points for a participant
export default function ParticipantBonusDetail({ participant, bonusContext }) {
  if (!bonusContext || !participant) return null;

  const p = participant;
  const pData = participantBonusData[p.name];
  const bonus = p.bonus || {};

  const { groupStandings, third32Actual, semisActual, finalsActual, finalPositions, scorersList, topScorer } = bonusContext;

  // ---- Groups breakdown ----
  const groupRows = [];
  if (groupStandings && pData?.groupRankings) {
    Object.keys(groupStandings).forEach(group => {
      const actual = groupStandings[group] || [];
      const predicted = pData.groupRankings[group] || [];
      const qualifiers = actual.slice(0, 2).filter(Boolean);
      const predictedQuals = predicted.slice(0, 2).filter(Boolean);
      let pts = 0;
      predictedQuals.forEach(team => { if (qualifiers.includes(team)) pts += 2; });
      for (let i = 0; i < 4; i++) {
        if (actual[i] && predicted[i] && actual[i] === predicted[i]) pts += 1;
      }
      if (pts > 0) groupRows.push({ group, pts });
    });
  }

  // ---- Third-place qualifiers ----
  const third32Hits = [];
  if (third32Actual?.length && pData?.third32) {
    const actualSet = new Set(third32Actual.filter(Boolean));
    pData.third32.forEach(team => {
      if (actualSet.has(team)) third32Hits.push(team);
    });
  }

  // ---- Semis ----
  const semiHits = [];
  if (semisActual?.length && pData?.semis) {
    const actualSet = new Set(semisActual.filter(Boolean));
    pData.semis.forEach(team => { if (actualSet.has(team)) semiHits.push(team); });
  }

  // ---- Finals ----
  const finalHits = [];
  if (finalsActual?.length && pData?.finals) {
    const actualSet = new Set(finalsActual.filter(Boolean));
    pData.finals.forEach(team => { if (actualSet.has(team)) finalHits.push(team); });
  }

  // ---- My teams ----
  const myTeams = [];
  const TIER_MULT = { A: 1, B: 2, C: 3 };
  const TEAM_TIERS = {
    "צרפת":"A","ספרד":"A","ארגנטינה":"A","אנגליה":"A","ברזיל":"A","פורטוגל":"A","גרמניה":"A",
    "הולנד":"B","בלגיה":"B","קרואטיה":"B","מרוקו":"B","קולומביה":"B","אורוגוואי":"B",
    "נורווגיה":"B","שווייץ":"B","יפן":"B","מקסיקו":"B",'ארה"ב':"B","סנגל":"B",
    "אקוודור":"B","שוודיה":"B","אוסטריה":"B","טורקיה":"B",
  };
  const BASE_PTS = { champion: 8, runner_up: 6, third: 4, fourth: 2 };
  const POS_LABEL = { champion: "🥇 אלופה", runner_up: "🥈 סגנית", third: "🥉 מקום 3", fourth: "4️⃣ מקום 4" };
  [pData?.myTeam1, pData?.myTeam2].filter(Boolean).forEach(team => {
    if (!finalPositions) return;
    Object.entries(finalPositions).forEach(([pos, actualTeam]) => {
      if (actualTeam && actualTeam === team) {
        const tier = TEAM_TIERS[team] || "C";
        const mult = TIER_MULT[tier];
        const base = BASE_PTS[pos] || 0;
        const pts = base * mult;
        myTeams.push({ team, pos: POS_LABEL[pos] || pos, tier: `דרגה ${tier}`, base, mult, pts });
      }
    });
  });

  // ---- Scorers ----
  const scorerRows = [];
  if (scorersList?.length && pData) {
    const scorersMap = {};
    scorersList.forEach(s => { scorersMap[s.player_name] = s; });
    const normalTopScorer = topScorer ? normalizePlayerName(topScorer) : "";
    [pData.scorer1Raw, pData.scorer2Raw].filter(Boolean).forEach(rawName => {
      const normalized = normalizePlayerName(rawName);
      const scorer = scorersMap[normalized];
      const ptsPerGoal = scorer ? (scorer.is_in_list ? 1 : 2) : (isInClosedList(normalized) ? 1 : 2);
      const goals = scorer?.goals || 0;
      const goalPts = goals * ptsPerGoal;
      const isTop = normalTopScorer && normalized === normalTopScorer;
      const bonusPts = isTop ? (scorer?.is_in_list ? 3 : 5) : 0;
      scorerRows.push({
        name: normalized,
        goals,
        ptsPerGoal,
        goalPts,
        isTop,
        bonusPts,
        total: goalPts + bonusPts,
        inList: scorer?.is_in_list ?? isInClosedList(normalized),
      });
    });
  }

  const hasAnyBonus = bonus.groupPts > 0 || bonus.third32Pts > 0 || bonus.semiPts > 0 || bonus.finalPts > 0 || bonus.myTeamPts > 0 || bonus.scorerPts > 0;

  return (
    <div dir="rtl" className="px-3 pb-3 flex flex-col gap-2.5 text-[12px]">

      {/* Match points */}
      <Row color="#5cc8ff" icon="⚽" label="נקודות משחקים" pts={p.matchPts}>
        <span style={{ color: "var(--muted-color)" }}>
          {p._played} משחקים שוחקו · {p.exact} בולים · {p._directionHits} כיוונים נכונים
        </span>
      </Row>

      {/* Group points */}
      {bonus.groupPts > 0 && (
        <Row color="#f5c542" icon="🏠" label="נקודות בתים" pts={bonus.groupPts}>
          <div className="flex flex-wrap gap-1 mt-0.5">
            {groupRows.map(({ group, pts }) => (
              <span key={group} className="px-1.5 py-0.5 rounded text-[10px] font-mono"
                    style={{ background: "rgba(245,197,66,.12)", color: "var(--gold)", border: "1px solid rgba(245,197,66,.25)" }}>
                {group}: +{pts}
              </span>
            ))}
          </div>
        </Row>
      )}

      {/* Third-place */}
      {bonus.third32Pts > 0 && (
        <Row color="#80cbc4" icon="3️⃣" label="עולות ממקום שלישי" pts={bonus.third32Pts}>
          <div className="flex flex-wrap gap-1 mt-0.5">
            {third32Hits.map(team => (
              <span key={team} className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px]"
                    style={{ background: "rgba(128,203,196,.12)", border: "1px solid rgba(128,203,196,.25)", color: "#80cbc4" }}>
                <Flag name={team} size={12} />{team} +2
              </span>
            ))}
          </div>
        </Row>
      )}

      {/* Semis */}
      {bonus.semiPts > 0 && (
        <Row color="#b39ddb" icon="🥊" label="חצאי גמר" pts={bonus.semiPts}>
          <div className="flex flex-wrap gap-1 mt-0.5">
            {semiHits.map(team => (
              <span key={team} className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px]"
                    style={{ background: "rgba(179,157,219,.12)", border: "1px solid rgba(179,157,219,.25)", color: "#b39ddb" }}>
                <Flag name={team} size={12} />{team} +1
              </span>
            ))}
          </div>
        </Row>
      )}

      {/* Finals */}
      {bonus.finalPts > 0 && (
        <Row color="#ffb74d" icon="🏆" label="גמר" pts={bonus.finalPts}>
          <div className="flex flex-wrap gap-1 mt-0.5">
            {finalHits.map(team => (
              <span key={team} className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px]"
                    style={{ background: "rgba(255,183,77,.12)", border: "1px solid rgba(255,183,77,.25)", color: "#ffb74d" }}>
                <Flag name={team} size={12} />{team} +2
              </span>
            ))}
          </div>
        </Row>
      )}

      {/* My teams */}
      {bonus.myTeamPts > 0 && (
        <Row color="#43d17a" icon="⭐" label="הנבחרת שלי" pts={bonus.myTeamPts}>
          <div className="flex flex-col gap-1 mt-0.5">
            {myTeams.map(({ team, pos, tier, base, mult, pts }) => (
              <div key={team} className="flex items-center gap-2">
                <Flag name={team} size={14} />
                <span className="font-semibold">{team}</span>
                <span style={{ color: "var(--muted-color)" }}>· {pos} · {tier}</span>
                <span className="font-mono font-bold" style={{ color: "#43d17a" }}>
                  {base}×{mult}=<b>+{pts}</b>
                </span>
              </div>
            ))}
          </div>
        </Row>
      )}

      {/* Scorers */}
      {scorerRows.length > 0 && (bonus.scorerPts > 0 || scorerRows.some(s => s.goals > 0)) && (
        <Row color="#5cc8ff" icon="👟" label="מלכי שערים" pts={bonus.scorerPts}>
          <div className="flex flex-col gap-1.5 mt-0.5">
            {scorerRows.map(s => (
              <div key={s.name} className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold">{s.name}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded font-mono"
                      style={{ background: s.inList ? "rgba(92,200,255,.12)" : "rgba(245,197,66,.12)", color: s.inList ? "var(--blue)" : "var(--gold)", border: `1px solid ${s.inList ? "rgba(92,200,255,.3)" : "rgba(245,197,66,.3)"}` }}>
                  {s.inList ? "📋 ברשימה" : "🆓 חוץ"}
                </span>
                {s.goals > 0 ? (
                  <span style={{ color: "var(--muted-color)" }}>
                    {s.goals} שערים × {s.ptsPerGoal} = <b style={{ color: "var(--txt)" }}>+{s.goalPts}</b>
                    {s.isTop && <span style={{ color: "var(--gold)" }}> + בונוס מלך שערים +{s.bonusPts}</span>}
                  </span>
                ) : (
                  <span style={{ color: "var(--muted-color)" }}>0 שערים עד כה</span>
                )}
              </div>
            ))}
          </div>
        </Row>
      )}

      {!hasAnyBonus && p.matchPts === 0 && (
        <p className="text-center py-2" style={{ color: "var(--muted-color)" }}>אין נקודות עדיין</p>
      )}

      {/* Total */}
      <div className="flex items-center justify-between rounded-[10px] px-3 py-2.5 mt-1"
           style={{ background: "rgba(255,255,255,.05)", border: "1px solid var(--border-color)" }}>
        <span className="font-bold" style={{ color: "var(--txt)" }}>סה״כ</span>
        <span className="font-mono font-black text-[18px]" style={{ color: "var(--gold)" }}>{p.total}</span>
      </div>
    </div>
  );
}

function Row({ color, icon, label, pts, children }) {
  return (
    <div className="rounded-[10px] px-3 py-2" style={{ background: `${color}0d`, border: `1px solid ${color}30` }}>
      <div className="flex items-center justify-between mb-0.5">
        <span className="font-bold" style={{ color }}>
          {icon} {label}
        </span>
        <span className="font-mono font-black text-[14px]" style={{ color }}>+{pts}</span>
      </div>
      {children}
    </div>
  );
}