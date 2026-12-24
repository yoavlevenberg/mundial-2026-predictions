// Single source of truth for building the scoring inputs and the leaderboard.
// Used by the leaderboard table, profile page, personal dashboard, home header and
// what-if simulator, so every screen shows the same totals and ranks.
import { db } from "@/lib/dataStore";
import { leaderboardMatches, participantPredictions } from "@/data/extraData";
import { buildLeaderboard, deriveSemifinalists, deriveFinalists } from "@/lib/scoring";
import { calcAllBonusPoints } from "@/components/mundial/BonusCalculator";

export const PARTICIPANT_NAMES = Object.keys(participantPredictions);

// BonusData rows store team lists either as a plain array or as { teams: [...] }.
function teamsOf(d) {
  if (Array.isArray(d)) return d;
  return d?.teams || d?.finalists || [];
}

// { [match_id]: [home, away] } with "" for matches that have no result yet.
// When a match_id has several records the last one wins (same as every reader did before).
export function buildScoresMap(results) {
  const map = {};
  leaderboardMatches.forEach((m) => { map[m.id] = ["", ""]; });
  (results || []).forEach((r) => {
    if (r.home_score == null || r.away_score == null) return;
    map[r.match_id] = [String(r.home_score), String(r.away_score)];
  });
  return map;
}

export function emptyBonusContext() {
  return { groupStandings: null, third32Actual: [], semisActual: [], finalsActual: [], finalPositions: {}, scorersList: [], topScorer: "" };
}

// The one place that turns BonusData + results + goal scorers into the bonus context.
export function buildBonusContext(bonusRecords, results, goalScorers) {
  const ctx = emptyBonusContext();
  (bonusRecords || []).forEach((r) => {
    try {
      const d = JSON.parse(r.data);
      if (r.type === "group_standings") ctx.groupStandings = d;
      else if (r.type === "round_of_32") ctx.third32Actual = d.teams || [];
      else if (r.type === "semi_finals") ctx.semisActual = teamsOf(d);
      else if (r.type === "finals") {
        ctx.finalsActual = teamsOf(d);
        ctx.finalPositions = d.positions || {};
        ctx.topScorer = d.topScorer || "";
      }
    } catch { /* ignore malformed record */ }
  });
  // Semi-finalists / finalists are derived from the knockout results (union with manual records).
  ctx.semisActual = deriveSemifinalists(results, ctx.semisActual);
  ctx.finalsActual = deriveFinalists(results, ctx.finalsActual);
  ctx.scorersList = goalScorers || [];
  return ctx;
}

export async function loadScoringState() {
  const [results, bonusRecords, goalScorers] = await Promise.all([
    db.entities.MatchResult.list(null, 500),
    db.entities.BonusData.list(null, 200),
    db.entities.GoalScorer.list(null, 300),
  ]);
  return {
    results,
    scores: buildScoresMap(results),
    context: buildBonusContext(bonusRecords, results, goalScorers),
  };
}

export function computeLeaderboard(scores, context) {
  return buildLeaderboard(PARTICIPANT_NAMES, participantPredictions, leaderboardMatches, scores, context, calcAllBonusPoints);
}
