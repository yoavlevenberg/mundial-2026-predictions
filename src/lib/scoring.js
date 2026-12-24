/**
 * Shared scoring logic — single source of truth.
 * 0 = wrong direction, 2 = correct direction, 3 = exact (<4 goals), 4 = exact (4+ goals)
 */
export function calcPoints(pred, actual) {
  if (!actual || actual[0] === "" || actual[1] === "") return null;
  const pH = Number(pred[0]), pA = Number(pred[1]);
  const aH = Number(actual[0]), aA = Number(actual[1]);
  if (pH === aH && pA === aA) return (aH + aA) >= 4 ? 4 : 3;
  const pDir = pH > pA ? 1 : pH < pA ? -1 : 0;
  const aDir = aH > aA ? 1 : aH < aA ? -1 : 0;
  return pDir === aDir ? 2 : 0;
}

/**
 * Builds and sorts the leaderboard with full tie-breaker logic.
 * Single source of truth used by both LeaderboardTable and PersonalDashboard.
 */
export function buildLeaderboard(participants, participantPredictions, leaderboardMatches, scores, bonusContext, calcAllBonusPoints) {
  return participants.map((nameOrObj) => {
    const name = typeof nameOrObj === "string" ? nameOrObj : nameOrObj.name;
    const preds = participantPredictions[name];
    let matchPts = 0, exact = 0, directionHits = 0, played = 0;
    const seq = [];
    leaderboardMatches.forEach((m) => {
      const actual = scores[m.id];
      const pred = preds?.[m.id];
      if (pred && actual) {
        const pts = calcPoints(pred, actual);
        if (pts !== null) {
          matchPts += pts;
          played++;
          if (pts >= 2) directionHits++;
          if (pts >= 3) exact++;
          seq.push(pts);
        }
      }
    });
    let streak = 0;
    for (let k = seq.length - 1; k >= 0; k--) { if (seq[k] >= 2) streak++; else break; }
    const bonus = bonusContext ? calcAllBonusPoints(name, bonusContext) : { groupPts:0, third32Pts:0, semiPts:0, finalPts:0, myTeamPts:0, scorerPts:0 };
    const bonusTotal = bonus.groupPts + bonus.third32Pts + bonus.semiPts + bonus.finalPts + bonus.myTeamPts + bonus.scorerPts;
    return { name, matchPts, exact, streak, bonus, bonusTotal, total: matchPts + bonusTotal, _played: played, _directionHits: directionHits };
  }).sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    const rateA = a._played ? a._directionHits / a._played : 0;
    const rateB = b._played ? b._directionHits / b._played : 0;
    if (Math.abs(rateB - rateA) > 1e-9) return rateB - rateA;
    const grA = (a.bonus.groupPts || 0) + (a.bonus.third32Pts || 0);
    const grB = (b.bonus.groupPts || 0) + (b.bonus.third32Pts || 0);
    if (grB !== grA) return grB - grA;
    if ((b.bonus.myTeamPts || 0) !== (a.bonus.myTeamPts || 0)) return (b.bonus.myTeamPts || 0) - (a.bonus.myTeamPts || 0);
    if ((b.bonus.scorerPts || 0) !== (a.bonus.scorerPts || 0)) return (b.bonus.scorerPts || 0) - (a.bonus.scorerPts || 0);
    if (b.exact !== a.exact) return b.exact - a.exact;
    return a.name.localeCompare(b.name, "he");
  });
}
// ===== גזירה אוטומטית של עולות לחצי הגמר מתוצאות רבע הגמר (97-100) =====
// מנצחת רבע-גמר = עולה לחצי. מתעדכן לבד בכל פעם שרבע-גמר מסתיים.
// results: מערך רשומות MatchResult (עם match_id, winner_team, status).
// מאחד עם רשומת DB ידנית (אם קיימת) — union, בלי כפילויות.
export function deriveSemifinalists(results, manualList = []) {
  const QF_IDS = [97, 98, 99, 100];
  const set = new Set((manualList || []).filter(Boolean));
  (results || []).forEach(r => {
    if (QF_IDS.includes(Number(r.match_id)) && r.status === "FINISHED" && r.winner_team) {
      set.add(r.winner_team);
    }
  });
  return Array.from(set);
}

// ===== גזירה אוטומטית של הגמר (104) ומקום שלישי (103) ממנצחות/מפסידות חצי הגמר =====
// מחזיר { final: {home,away}|null, third: {home,away}|null } לפי תוצאות 101,102.
// home של כל משחק = הקבוצה מחצי-גמר 101, away = מחצי-גמר 102 (מבנה בראקט רשמי).
export function deriveFinalMatches(results) {
  const byId = {};
  (results || []).forEach(r => { byId[Number(r.match_id)] = r; });
  const sf1 = byId[101], sf2 = byId[102];
  const done = (m) => m && m.status === "FINISHED" && m.winner_team;
  if (!done(sf1) || !done(sf2)) return { final: null, third: null };

  const loserOf = (m) => {
    // המפסידה = הצד שאינו המנצחת. שמות הקבוצות מ-home/away של הרשומה בבראקט.
    // MatchResult לא מחזיק שמות קבוצות ישירות, אז מסתמכים על KnockoutMatch (מועבר דרך results אם קיים),
    // או שהקורא יספק. כאן נשתמש ב-home_team/away_team אם קיימים ברשומה.
    const h = m.home_team, a = m.away_team;
    if (h && a) return m.winner_team === h ? a : h;
    return null;
  };
  const w1 = sf1.winner_team, w2 = sf2.winner_team;
  const l1 = loserOf(sf1), l2 = loserOf(sf2);
  return {
    final: { home: w1, away: w2 },
    third: (l1 && l2) ? { home: l1, away: l2 } : null,
  };
}

// ===== גזירה אוטומטית של הפיינליסטיות (עולות לגמר) ממנצחות חצי הגמר (101,102) =====
export function deriveFinalists(results, manualList = []) {
  const SF_IDS = [101, 102];
  const set = new Set((manualList || []).filter(Boolean));
  (results || []).forEach(r => {
    if (SF_IDS.includes(Number(r.match_id)) && r.status === "FINISHED" && r.winner_team) {
      set.add(r.winner_team);
    }
  });
  return Array.from(set);
}
