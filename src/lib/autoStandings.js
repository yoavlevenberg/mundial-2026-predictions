// Client-side port of the original backend function autoUpdateGroupStandings.
// Reads FINISHED group matches (1-72) from the local
// store, saves final standings of every completed group and, once all 12 groups
// are done, the 8 best third-placed teams.
import { db } from "@/lib/dataStore";
import { GROUP_TEAMS, calcGroupStandings } from "@/lib/groupsLogic";

export async function autoUpdateGroupStandings() {
  const results = await db.entities.MatchResult.list(null, 500);
  const scores = {};
  results.forEach((r) => {
    if (r.status === "FINISHED" && Number(r.match_id) <= 72) {
      scores[r.match_id] = [String(r.home_score), String(r.away_score)];
    }
  });

  const rows = await db.entities.BonusData.filter({ type: "group_standings" });
  const saved = rows[0] ? JSON.parse(rows[0].data) : {};
  const updated = { ...saved };
  const complete = {};
  Object.entries(GROUP_TEAMS).forEach(([group, teams]) => {
    const sorted = calcGroupStandings(teams, scores);
    if (sorted.length && sorted.every((t) => t.played === 3)) {
      complete[group] = sorted;
      updated[group] = sorted.map((t) => t.name);
    }
  });

  if (JSON.stringify(updated) !== JSON.stringify(saved)) {
    const payload = { type: "group_standings", data: JSON.stringify(updated) };
    if (rows[0]) await db.entities.BonusData.update(rows[0].id, payload);
    else await db.entities.BonusData.create(payload);
  }

  if (Object.keys(complete).length === Object.keys(GROUP_TEAMS).length) {
    const thirds = Object.values(complete).map((s) => ({ ...s[2], gd: s[2].gf - s[2].ga }));
    thirds.sort((a, b) =>
      b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || a.name.localeCompare(b.name, "he"));
    const best8 = thirds.slice(0, 8).map((t) => t.name);
    const r32 = await db.entities.BonusData.filter({ type: "round_of_32" });
    const payload = { type: "round_of_32", data: JSON.stringify({ teams: best8 }) };
    if (r32[0]) await db.entities.BonusData.update(r32[0].id, payload);
    else await db.entities.BonusData.create(payload);
  }
  return { groups: Object.keys(complete).length };
}
