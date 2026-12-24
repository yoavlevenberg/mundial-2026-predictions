// Client-side port of the original backend function ensureFinals: once both
// semi-finals (101, 102) are finished, create/update the final (104) and the
// third-place match (103) in the local store.
import { db } from "@/lib/dataStore";

export async function ensureFinals() {
  const [koAll, results] = await Promise.all([
    db.entities.KnockoutMatch.list(null, 200),
    db.entities.MatchResult.list(null, 500),
  ]);
  const res = (id) => results.findLast((r) => Number(r.match_id) === id); // last wins, like every reader
  const ko = (id) => koAll.find((k) => Number(k.match_id) === id);
  const done = (id) => res(id)?.status === "FINISHED" && res(id)?.winner_team;
  if (!done(101) || !done(102) || !ko(101) || !ko(102)) return { ready: false };

  const w1 = res(101).winner_team, w2 = res(102).winner_team;
  const l1 = w1 === ko(101).home_team ? ko(101).away_team : ko(101).home_team;
  const l2 = w2 === ko(102).home_team ? ko(102).away_team : ko(102).home_team;

  const upsert = async (matchId, round, home, away, date, time) => {
    const payload = { match_id: matchId, round, home_team: home, away_team: away, date, time,
      status: "SCHEDULED", source_match1_id: 101, source_match2_id: 102 };
    const existing = ko(matchId);
    if (existing) await db.entities.KnockoutMatch.update(existing.id, payload);
    else await db.entities.KnockoutMatch.create(payload);
    if (!res(matchId)) {
      await db.entities.MatchResult.create({ match_id: matchId, status: "SCHEDULED", home_score: null, away_score: null });
    }
  };
  await upsert(104, "FINAL", w1, w2, "19/07", "22:00");
  await upsert(103, "THIRD", l1, l2, "18/07", "00:00");
  return { ready: true };
}
