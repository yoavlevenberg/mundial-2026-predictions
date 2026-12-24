// Pure scoring logic for all bonus categories
// Returns an object { groupPts, third32Pts, semiPts, finalPts, myTeamPts, scorerPts, total }

import { participantBonusData, normalizePlayerName, TEAM_TIERS } from "@/data/bonusData";

// ---- GROUP STANDINGS ----
// Per team: +2 if it qualified (pos 1 or 2), +1 if exact position match
export function calcGroupPoints(participantName, actualStandings, third32Actual = []) {
  if (!actualStandings) return 0;
  const pData = participantBonusData[participantName];
  if (!pData) return 0;
  // Tolerate both an array and a {teams:[...]} object
  const thirdsArr = Array.isArray(third32Actual) ? third32Actual : (third32Actual?.teams || []);
  const thirdsSet = new Set(thirdsArr.filter(Boolean));
  let pts = 0;
  Object.keys(actualStandings).forEach(group => {
    const actual = actualStandings[group];
    const predicted = pData.groupRankings[group];
    if (!actual || !predicted) return;
    // A team "qualified" if it's in pos 1 or 2, OR pos 3 and in the third-place qualifiers list
    const qualifiers = new Set([actual[0], actual[1]].filter(Boolean));
    if (actual[2] && thirdsSet.has(actual[2])) qualifiers.add(actual[2]);
    // +2 for each of participant's predicted pos 1 and pos 2 that actually qualified
    [predicted[0], predicted[1]].forEach(team => {
      if (team && qualifiers.has(team)) pts += 2;
    });
    // +1 per exact position match (all 4 positions)
    for (let i = 0; i < 4; i++) {
      if (actual[i] && predicted[i] && actual[i] === predicted[i]) pts += 1;
    }
  });
  return pts;
}

// ---- THIRD-PLACE QUALIFIERS (8) ----
// +2 per correct team
export function calcThird32Points(participantName, actualThird32, groupStandings) {
  const pData = participantBonusData[participantName];
  if (!pData) return 0;

  // Build set of ALL teams that qualified to round of 32
  const thirdsArr = Array.isArray(actualThird32) ? actualThird32 : (actualThird32?.teams || []);
  const qualified = new Set();
  if (groupStandings) {
    const thirdSet = new Set(thirdsArr.filter(Boolean));
    Object.values(groupStandings).forEach(arr => {
      if (arr[0]) qualified.add(arr[0]);
      if (arr[1]) qualified.add(arr[1]);
      if (arr[2] && thirdSet.has(arr[2])) qualified.add(arr[2]);
    });
  } else if (thirdsArr.length) {
    // fallback: only third-place teams if no group standings
    thirdsArr.filter(Boolean).forEach(t => qualified.add(t));
  }

  if (!qualified.size) return 0;
  let pts = 0;
  pData.third32.forEach(team => {
    if (qualified.has(team)) pts += 2;
  });
  return pts;
}

// ---- SEMI-FINALS ----
// +1 per correct team (max 4)
export function calcSemiPoints(participantName, actualSemis) {
  if (!actualSemis || !actualSemis.length) return 0;
  const pData = participantBonusData[participantName];
  if (!pData) return 0;
  let pts = 0;
  const actualSet = new Set(actualSemis.filter(Boolean));
  pData.semis.forEach(team => {
    if (actualSet.has(team)) pts += 1;
  });
  return pts;
}

// ---- FINALS ----
// +2 per correct finalist (max 4)
export function calcFinalPoints(participantName, actualFinalists) {
  if (!actualFinalists || !actualFinalists.length) return 0;
  const pData = participantBonusData[participantName];
  if (!pData) return 0;
  let pts = 0;
  const actualSet = new Set(actualFinalists.filter(Boolean));
  pData.finals.forEach(team => {
    if (actualSet.has(team)) pts += 2;
  });
  return pts;
}

// ---- MY TEAMS ----
// Based on final tournament positions and team tier multiplier
// Uses TEAM_TIERS from bonusData.js (single source of truth)
export function calcMyTeamPoints(participantName, finalPositions) {
  if (!finalPositions || !finalPositions.champion) return 0;
  const pData = participantBonusData[participantName];
  if (!pData) return 0;
  const BASE_PTS = { champion: 8, runner_up: 6, third: 4, fourth: 2 };
  const TIER_MULT = { A: 1, B: 2, C: 3 };
  let pts = 0;
  [pData.myTeam1, pData.myTeam2].forEach(team => {
    if (!team) return;
    const tier = TEAM_TIERS[team] || "C";
    const mult = TIER_MULT[tier];
    Object.entries(finalPositions).forEach(([pos, actualTeam]) => {
      if (actualTeam && actualTeam === team) {
        pts += (BASE_PTS[pos] || 0) * mult;
      }
    });
  });
  return pts;
}

// ---- GOAL SCORERS ----
// scorersList: [{player_name, goals, is_in_list}]
// topScorer: the actual top-scorer name (normalized)
export function calcScorerPoints(participantName, scorersList, topScorer) {
  if (!scorersList || scorersList.length === 0) return 0;
  const pData = participantBonusData[participantName];
  if (!pData) return 0;
  const scorersMap = {};
  scorersList.forEach(s => { scorersMap[s.player_name] = s; });
  const normalTopScorer = topScorer ? normalizePlayerName(topScorer) : "";
  let pts = 0;
  [pData.scorer1Raw, pData.scorer2Raw].forEach(rawName => {
    const normalized = normalizePlayerName(rawName);
    const scorer = scorersMap[normalized];
    if (!scorer) return;
    const ptsPerGoal = scorer.is_in_list ? 1 : 2;
    pts += scorer.goals * ptsPerGoal;
    // Bonus for being top scorer
    if (normalTopScorer && normalized === normalTopScorer) {
      pts += scorer.is_in_list ? 3 : 5;
    }
  });
  return pts;
}

// ---- COMBINED BONUS ----
export function calcAllBonusPoints(participantName, { groupStandings, third32Actual, semisActual, finalsActual, finalPositions, scorersList, topScorer }) {
  return {
    groupPts: calcGroupPoints(participantName, groupStandings, third32Actual),
    third32Pts: calcThird32Points(participantName, third32Actual, groupStandings),
    semiPts: calcSemiPoints(participantName, semisActual),
    finalPts: calcFinalPoints(participantName, finalsActual),
    myTeamPts: calcMyTeamPoints(participantName, finalPositions),
    scorerPts: calcScorerPoints(participantName, scorersList, topScorer),
  };
}