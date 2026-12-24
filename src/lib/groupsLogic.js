import { leaderboardMatches } from "@/data/extraData";

export const GROUP_TEAMS = {
  "בית א": ["מקסיקו", "דרום קוריאה", "צ'כיה", "דרום אפריקה"],
  "בית ב": ["שווייץ", "קנדה", "בוסניה", "קטאר"],
  "בית ג": ["ברזיל", "מרוקו", "סקוטלנד", "האיטי"],
  "בית ד": ["טורקיה", 'ארה"ב', "פרגוואי", "אוסטרליה"],
  "בית ה": ["גרמניה", "אקוודור", "חוף השנהב", "קוראסאו"],
  "בית ו": ["הולנד", "יפן", "שוודיה", "תוניסיה"],
  "בית ז": ["בלגיה", "מצרים", "איראן", "ניו זילנד"],
  "בית ח": ["ספרד", "אורוגוואי", "ערב הסעודית", "קאבו ורדה"],
  "בית ט": ["צרפת", "נורווגיה", "סנגל", "עיראק"],
  "בית י": ["ארגנטינה", "אוסטריה", "אלג'יריה", "ירדן"],
  "בית יא": ["פורטוגל", "קולומביה", "קונגו", "אוזבקיסטן"],
  "בית יב": ["אנגליה", "קרואטיה", "גאנה", "פנמה"],
};

function getGroupMatches(groupTeams) {
  return leaderboardMatches.filter(
    (m) => groupTeams.includes(m.home) && groupTeams.includes(m.away)
  );
}

export function calcGroupStandings(groupTeams, scoresMap) {
  const standings = {};
  groupTeams.forEach((t) => {
    standings[t] = { name: t, pts: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, played: 0 };
  });

  getGroupMatches(groupTeams).forEach((m) => {
    const s = scoresMap[m.id];
    if (!s || s[0] === "" || s[1] === "") return;
    const h = Number(s[0]), a = Number(s[1]);
    const ht = standings[m.home], at = standings[m.away];
    if (!ht || !at) return;

    ht.played++; at.played++;
    ht.gf += h; ht.ga += a;
    at.gf += a; at.ga += h;

    if (h > a) { ht.pts += 3; ht.w++; at.l++; }
    else if (h < a) { at.pts += 3; at.w++; ht.l++; }
    else { ht.pts++; at.pts++; ht.d++; at.d++; }
  });

  return Object.values(standings).sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    const gdA = a.gf - a.ga, gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    return b.gf - a.gf;
  });
}

// All teams across all groups (no duplicates) — single source of truth
export const ALL_TEAMS = [...new Set(Object.values(GROUP_TEAMS).flat())];

/**
 * Returns all 3rd-place teams (with played > 0), ranked by:
 * points → goal difference → goals for → name (deterministic tie-break).
 */
export function getRanked3rdPlace(scoresMap) {
  const thirds = Object.entries(GROUP_TEAMS).map(([groupLabel, teams]) => {
    const standings = calcGroupStandings(teams, scoresMap);
    const third = standings[2];
    if (!third || third.played === 0) return null;
    return { ...third, group: groupLabel, gd: third.gf - third.ga };
  }).filter(Boolean);

  return thirds.sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    if (b.gd !== a.gd) return b.gd - a.gd;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return a.name.localeCompare(b.name, "he");
  });
}

/**
 * Returns an ordered array of the 8 best 3rd-place qualifiers (rank 0-7).
 */
export function getQualified3rdOrdered(scoresMap) {
  return getRanked3rdPlace(scoresMap).slice(0, 8).map((t) => t.name);
}

/**
 * Returns a Set of team names that qualify as best 3rd-place teams.
 * Out of 12 groups, 8 best 3rd-place teams advance.
 */
export function getBest3rdPlaceQualifiers(scoresMap) {
  return new Set(getQualified3rdOrdered(scoresMap));
}