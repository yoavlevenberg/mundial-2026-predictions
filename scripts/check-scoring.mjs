// Regression check: every screen (leaderboard, profile, dashboard, header, what-if)
// must show the same total for each participant, because they all go through
// src/lib/scoringContext.js.
//
//   node scripts/check-scoring.mjs            -> checks the shared path (expected: pass)
//   node scripts/check-scoring.mjs --legacy   -> replays the OLD profile/dashboard context
//                                                (semi_finals read as d.teams, no derivation);
//                                                expected to FAIL, proving the original bug.
import { build } from "esbuild";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(mkdtempSync(path.join(tmpdir(), "check-scoring-")), "bundle.mjs");
await build({
  stdin: {
    contents: `
      export * from "@/lib/scoringContext";
      export { calcPoints, buildLeaderboard } from "@/lib/scoring";
      export { calcAllBonusPoints } from "@/components/mundial/BonusCalculator";
      export { participantPredictions, leaderboardMatches } from "@/data/extraData";
      export { db } from "@/lib/dataStore";`,
    resolveDir: root, loader: "js",
  },
  bundle: true, format: "esm", platform: "node", outfile: out, logLevel: "error",
  alias: { "@": path.join(root, "src") }, loader: { ".js": "jsx", ".jsx": "jsx" },
});
const m = await import(pathToFileURL(out).href);
const legacy = process.argv.includes("--legacy");

const state = await m.loadScoringState();
const board = m.computeLeaderboard(state.scores, state.context);

// The old ProfilePage / PersonalDashboard context (kept here only to prove the bug).
async function legacyContext() {
  const rows = await m.db.entities.BonusData.list(null, 100);
  const ctx = m.emptyBonusContext();
  rows.forEach((r) => {
    const d = JSON.parse(r.data);
    if (r.type === "group_standings") ctx.groupStandings = d;
    if (r.type === "round_of_32") ctx.third32Actual = d.teams || [];
    if (r.type === "semi_finals") ctx.semisActual = d.teams || [];
    if (r.type === "finals") { ctx.finalsActual = d.teams || []; ctx.finalPositions = d.positions || {}; ctx.topScorer = d.topScorer || ""; }
  });
  ctx.scorersList = await m.db.entities.GoalScorer.list(null, 200);
  return ctx;
}

const other = legacy
  ? m.computeLeaderboard(state.scores, await legacyContext())
  : m.computeLeaderboard(m.buildScoresMap(state.results), (await m.loadScoringState()).context);

if (process.argv.includes("--report")) {
  const noTop = m.computeLeaderboard(state.scores, { ...state.context, topScorer: "" });
  console.log("top10:", board.slice(0, 10).map((p, i) => `${i + 1}. ${p.name} ${p.total}`).join(" | "));
  const team = board.filter((p) => p.bonus.myTeamPts > 0);
  const top = board.filter((p) => p.total - noTop.find((x) => x.name === p.name).total > 0);
  const tally = (arr, f) => Object.entries(arr.reduce((a, p) => { const v = f(p); a[v] = (a[v] || 0) + 1; return a; }, {})).map(([k, v]) => `${k}pts x${v}`).join(", ");
  console.log(`myTeam bonus: ${team.length} participants (${tally(team, (p) => p.bonus.myTeamPts)})`);
  console.log(`top-scorer bonus: ${top.length} participants (${tally(top, (p) => p.total - noTop.find((x) => x.name === p.name).total)})`);
  console.log("positions:", JSON.stringify(state.context.finalPositions), "topScorer:", state.context.topScorer);
}
if (process.argv.includes("--report")) {
  // Explain the change versus the earlier data: match 103 was captured mid-game as 2-4 (now 4-6),
  // and the final positions + top scorer were missing. Every delta must equal match-103 delta + team bonus + top-scorer bonus.
  const noTop = m.computeLeaderboard(state.scores, { ...state.context, topScorer: "" });
  const oldScores = { ...state.scores, 103: ["2", "4"] };
  const oldBoard = m.computeLeaderboard(oldScores, { ...state.context, finalPositions: {}, topScorer: "" });
  let unexplained = 0, m103 = 0;
  board.forEach((p) => {
    const o = oldBoard.find((x) => x.name === p.name);
    const pred = m.participantPredictions[p.name]?.[103];
    const d103 = pred ? (m.calcPoints(pred, state.scores[103]) ?? 0) - (m.calcPoints(pred, ["2", "4"]) ?? 0) : 0;
    if (d103) m103++;
    const dTeam = p.bonus.myTeamPts - o.bonus.myTeamPts;
    const dTop = p.total - noTop.find((x) => x.name === p.name).total;
    if (p.total - o.total !== d103 + dTeam + dTop) unexplained++;
  });
  console.log(`match 103 changed points for ${m103} participants; delta not explained by (103 + team + top-scorer): ${unexplained}`);
  console.log("old top10:", oldBoard.slice(0, 10).map((p, i) => `${i + 1}. ${p.name} ${p.total}`).join(" | "));
}
let failures = 0;
const fail = (msg) => { failures++; console.log("FAIL", msg); };

const names = Object.keys(m.participantPredictions);
if (board.length !== 40 || names.length !== 40) fail(`expected 40 participants, got ${board.length}/${names.length}`);

let totalMismatch = 0, rankMismatch = 0, maxGap = 0;
board.forEach((p, i) => {
  const o = other.find((x) => x.name === p.name);
  if (!o || o.total !== p.total) { totalMismatch++; maxGap = Math.max(maxGap, Math.abs((o?.total ?? 0) - p.total)); }
  if (other.findIndex((x) => x.name === p.name) !== i) rankMismatch++;
});
if (totalMismatch) fail(`${totalMismatch}/40 totals differ from the leaderboard (max gap ${maxGap}), ${rankMismatch} ranks differ`);

// Independent recomputation of one participant's total from the raw pieces.
board.forEach((p) => {
  let pts = 0;
  m.leaderboardMatches.forEach((mt) => {
    const pred = m.participantPredictions[p.name]?.[mt.id];
    const r = pred ? m.calcPoints(pred, state.scores[mt.id]) : null;
    if (r) pts += r;
  });
  const b = m.calcAllBonusPoints(p.name, state.context);
  const expected = pts + b.groupPts + b.third32Pts + b.semiPts + b.finalPts + b.myTeamPts + b.scorerPts;
  if (expected !== p.total) fail(`${p.name}: independent total ${expected} != ${p.total}`);
});

// Top 3 must stay as the leaderboard has always shown them.
const top = board.slice(0, 3).map((p) => `${p.name}:${p.total}`);
// Updated after the real end-of-tournament data was entered (match 103 = 4-6, final positions, top scorer).
const want = ["משתתף 27:272", "משתתף 12:267", "משתתף 36:265"];
if (JSON.stringify(top) !== JSON.stringify(want)) fail(`top3 ${top.join(", ")} != ${want.join(", ")}`);

console.log(`mode=${legacy ? "legacy" : "shared"} participants=${board.length} totalMismatch=${totalMismatch} rankMismatch=${rankMismatch} top3=${top.join(", ")}`);
console.log(failures ? `FAILED (${failures})` : "OK");
process.exit(failures ? 1 : 0);
