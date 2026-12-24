import { useState, useEffect, useCallback } from "react";
import { db } from "@/lib/dataStore";
import Flag from "@/components/mundial/Flag";

// R32 matches ordered so each pair of consecutive rows feeds one R16 slot
// Order: M89(M75,M78), M90(M73,M76), M91(M74,M77), M92(M79,M80),
//        M93(M83,M84), M94(M81,M82), M95(M86,M87), M96(M85,M88)
const R32 = [
  { id:"M75", label:"75",  top:"גרמניה",       bot:"פרגוואי" },    // → M89
  { id:"M78", label:"78",  top:"צרפת",         bot:"שוודיה" },     // → M89
  { id:"M73", label:"73",  top:"דרום אפריקה",  bot:"קנדה" },       // → M90
  { id:"M76", label:"76",  top:"מרוקו",        bot:"הולנד" },      // → M90
  { id:"M74", label:"74",  top:"ברזיל",        bot:"יפן" },        // → M91
  { id:"M77", label:"77",  top:"חוף השנהב",    bot:"נורווגיה" },   // → M91
  { id:"M79", label:"79",  top:"מקסיקו",       bot:"אקוודור" },    // → M92
  { id:"M80", label:"80",  top:"אנגליה",       bot:"קונגו" },      // → M92
  { id:"M83", label:"83",  top:"ספרד",         bot:"אוסטריה" },    // → M93
  { id:"M84", label:"84",  top:"פורטוגל",      bot:"קרואטיה" },    // → M93
  { id:"M81", label:"81",  top:"בלגיה",        bot:"סנגל" },       // → M94
  { id:"M82", label:"82",  top:'ארה"ב',        bot:"בוסניה" },     // → M94
  { id:"M86", label:"86",  top:"אוסטרליה",     bot:"מצרים" },      // → M95
  { id:"M87", label:"87",  top:"ארגנטינה",     bot:"קאבו ורדה" },  // → M95
  { id:"M85", label:"85",  top:"שווייץ",       bot:"אלג'יריה" },   // → M96
  { id:"M88", label:"88",  top:"קולומביה",     bot:"גאנה" },       // → M96
];

const R32_MATCH_IDS = { M73:73,M74:74,M75:75,M76:76,M77:77,M78:78,M79:79,M80:80,M81:81,M82:82,M83:83,M84:84,M85:85,M86:86,M87:87,M88:88 };
const R16_SLOTS = [
  { id:"M89", feeders:["M75","M78"] },
  { id:"M90", feeders:["M73","M76"] },
  { id:"M91", feeders:["M74","M77"] },
  { id:"M92", feeders:["M79","M80"] },
  { id:"M93", feeders:["M83","M84"] },
  { id:"M94", feeders:["M81","M82"] },
  { id:"M95", feeders:["M86","M87"] },
  { id:"M96", feeders:["M85","M88"] },
];

// ── Layout constants ──────────────────────────────────────────────
const BOX_H = 64;
const BOX_SPACING = 4;   // gap between the 2 boxes within one R16-feeder pair
const GROUP_GAP = 14;    // extra gap between consecutive R16-feeder pairs
const CONN_W = 28;

// Y-center of R32 box i (0-15): boxes 0+1 feed R16[0], boxes 2+3 feed R16[1], …
function r32Y(i) {
  const group = Math.floor(i / 2);
  const within = i % 2;
  return group * (BOX_H * 2 + BOX_SPACING + GROUP_GAP) + within * (BOX_H + BOX_SPACING) + BOX_H / 2;
}
const totalH = r32Y(15) + BOX_H / 2;

function r16Y(i)  { return (r32Y(i * 2) + r32Y(i * 2 + 1)) / 2; }
function qfY(i)   { return (r16Y(i * 2) + r16Y(i * 2 + 1)) / 2; }
function sfY(i)   { return (qfY(i * 2)  + qfY(i * 2 + 1))  / 2; }
const finalY = (sfY(0) + sfY(1)) / 2;

// SVG bracket connector: pairs fromIdxs two-by-two → toIdxs
function ConnSVG({ fromIdxs, toIdxs, getFrom, getTo }) {
  const mid = CONN_W * 0.5;
  return (
    <svg width={CONN_W} height={totalH} style={{ flexShrink:0, overflow:"visible" }}>
      {toIdxs.map((ti, i) => {
        const y1 = getFrom(fromIdxs[i * 2]);
        const y2 = getFrom(fromIdxs[i * 2 + 1]);
        const ty = getTo(ti);
        return (
          <g key={i}>
            <line x1={0} y1={y1} x2={mid} y2={y1} stroke="rgba(255,255,255,.13)" strokeWidth={1}/>
            <line x1={0} y1={y2} x2={mid} y2={y2} stroke="rgba(255,255,255,.13)" strokeWidth={1}/>
            <line x1={mid} y1={y1} x2={mid} y2={y2} stroke="rgba(255,255,255,.13)" strokeWidth={1}/>
            <line x1={mid} y1={(y1+y2)/2} x2={CONN_W} y2={ty} stroke="rgba(255,255,255,.13)" strokeWidth={1}/>
          </g>
        );
      })}
    </svg>
  );
}

// Absolute-positioned column
function AbsCol({ width, children }) {
  return <div className="flex-shrink-0 relative" style={{ width, height: totalH }}>{children}</div>;
}

export default function KnockoutBracket() {
  const [scoresMap, setScoresMap] = useState({});
  const [matchStatuses, setMatchStatuses] = useState({});
  const [winnerTeams, setWinnerTeams] = useState({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const results = await db.entities.MatchResult.list(null, 500);
    const map = {}, statuses = {}, winners = {};
    results.forEach(r => {
      map[r.match_id] = [String(r.home_score), String(r.away_score)];
      if (r.status) statuses[r.match_id] = r.status;
      if (r.winner_team) winners[r.match_id] = r.winner_team;
    });
    setScoresMap(map);
    setMatchStatuses(statuses);
    setWinnerTeams(winners);
  }, []);

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
    const u = db.entities.MatchResult.subscribe(() => load());
    return () => u();
  }, [load]);

  // resolved: for R32 with fixed teams, just use the team names directly
  const resolved = R32.map(m => ({ top: m.top, bot: m.bot }));

  // Determine R32 winners from DB results
  const r32Winners = {};
  R32.forEach((m) => {
    const dbId = R32_MATCH_IDS[m.id];
    if (matchStatuses[dbId] !== "FINISHED") return;
    // Use winner_team if set (handles ET/PKS draws), otherwise derive from score
    if (winnerTeams[dbId]) {
      r32Winners[m.id] = winnerTeams[dbId];
      return;
    }
    const score = scoresMap[dbId];
    if (!score || score[0] === "" || score[1] === "") return;
    const hs = parseInt(score[0]), as_ = parseInt(score[1]);
    if (hs > as_) r32Winners[m.id] = m.top;
    else if (as_ > hs) r32Winners[m.id] = m.bot;
  });

  // R16 slots with actual winners
  const r16Resolved = R16_SLOTS.map(slot => ({
    id: slot.id,
    top: r32Winners[slot.feeders[0]] || null,
    bot: r32Winners[slot.feeders[1]] || null,
  }));

  // R16 winners (from DB winner_team of matches 89-96)
  const R16_DB = { M89:89, M90:90, M91:91, M92:92, M93:93, M94:94, M95:95, M96:96 };
  const r16Winners = {};
  Object.entries(R16_DB).forEach(([slot, dbId]) => {
    if (matchStatuses[dbId] !== "FINISHED") return;
    if (winnerTeams[dbId]) { r16Winners[slot] = winnerTeams[dbId]; return; }
    const score = scoresMap[dbId];
    if (!score || score[0] === "" || score[1] === "") return;
    const hs = parseInt(score[0]), as_ = parseInt(score[1]);
    const slotObj = r16Resolved.find(s => s.id === slot);
    if (hs > as_) r16Winners[slot] = slotObj?.top;
    else if (as_ > hs) r16Winners[slot] = slotObj?.bot;
  });

  // QF slots fed by R16 winners: M97(M89,M90) M98(M91,M92) M99(M93,M94) M100(M95,M96)
  const QF_SLOTS = [
    { id:"M97",  feeders:["M89","M90"] },
    { id:"M98",  feeders:["M91","M92"] },
    { id:"M99",  feeders:["M93","M94"] },
    { id:"M100", feeders:["M95","M96"] },
  ];
  const qfResolved = QF_SLOTS.map(slot => ({
    id: slot.id,
    top: r16Winners[slot.feeders[0]] || null,
    bot: r16Winners[slot.feeders[1]] || null,
  }));

  // QF winners (from DB winner_team of matches 97-100)
  const QF_DB = { M97:97, M98:98, M99:99, M100:100 };
  const qfWinners = {};
  Object.entries(QF_DB).forEach(([slot, dbId]) => {
    if (matchStatuses[dbId] !== "FINISHED") return;
    if (winnerTeams[dbId]) { qfWinners[slot] = winnerTeams[dbId]; return; }
    const score = scoresMap[dbId];
    if (!score || score[0] === "" || score[1] === "") return;
    const hs = parseInt(score[0]), as_ = parseInt(score[1]);
    const slotObj = qfResolved.find(s => s.id === slot);
    if (hs > as_) qfWinners[slot] = slotObj?.top;
    else if (as_ > hs) qfWinners[slot] = slotObj?.bot;
  });

  // SF slots fed by QF winners: M101(M97,M99) M102(M98,M100)
  const SF_SLOTS = [
    { id:"M101", feeders:["M97","M99"] },
    { id:"M102", feeders:["M98","M100"] },
  ];
  const sfResolved = SF_SLOTS.map(slot => ({
    id: slot.id,
    top: qfWinners[slot.feeders[0]] || null,
    bot: qfWinners[slot.feeders[1]] || null,
  }));

  // SF winners + losers (from DB winner_team of 101,102) → final (104) & third place (103)
  const sfWinners = {}, sfLosers = {};
  [{ slot: "M101", id: 101 }, { slot: "M102", id: 102 }].forEach(({ slot, id }) => {
    if (matchStatuses[id] !== "FINISHED" || !winnerTeams[id]) return;
    const s = sfResolved.find(x => x.id === slot);
    if (!s) return;
    sfWinners[slot] = winnerTeams[id];
    sfLosers[slot] = winnerTeams[id] === s.top ? s.bot : s.top;
  });
  const finalPair = { top: sfWinners["M101"] || null, bot: sfWinners["M102"] || null };
  const thirdPair = { top: sfLosers["M101"] || null, bot: sfLosers["M102"] || null };

  const finalWinner = matchStatuses[104] === "FINISHED" && winnerTeams[104] ? winnerTeams[104] : null;
  const thirdWinner = matchStatuses[103] === "FINISHED" && winnerTeams[103] ? winnerTeams[103] : null;

  if (loading) return (
    <div className="flex items-center justify-center py-12 text-[var(--muted-color)]">
      <span className="font-mono text-sm">טוען...</span>
    </div>
  );

  // ── R32 column ──────────────────────────────────────────────────
  const R32Col = () => (
    <AbsCol width={150}>
      {R32.map((m, i) => {
        const res = resolved[i];
        const winner = r32Winners[m.id];
        const finished = !!winner;
        const bc = finished ? "rgba(67,209,122,.4)" : res.top && res.bot ? "rgba(255,255,255,.15)" : "rgba(255,255,255,.07)";
        return (
          <div key={m.id} className="absolute rounded-[8px] border overflow-hidden"
               style={{ top: r32Y(i) - BOX_H/2, left:0, width:150, height:BOX_H, background:"rgba(255,255,255,.025)", borderColor:bc, display:"flex", flexDirection:"column" }}>
            <div className="px-2 py-0.5 flex justify-between items-center"
                 style={{ fontSize:7, fontFamily:"monospace", fontWeight:"bold", color:"var(--muted-color)", background:"rgba(0,0,0,.25)", borderBottom:"1px solid "+bc }}>
              <span>{m.id}</span><span style={{opacity:.5}}>{m.label}</span>
            </div>
            {[res.top, res.bot].map((team, ti) => {
              const isW = finished && team === winner;
              return (
                <div key={ti} className="flex items-center gap-1.5 px-2 flex-1"
                     style={{ borderTop: ti===1?"1px solid "+bc:"none", background: isW?"rgba(245,197,66,.1)":"transparent" }}>
                  {team
                    ? <><Flag name={team} size={13}/><span className="truncate text-[11px] font-semibold" style={{color: isW?"var(--gold)":"var(--txt)"}}>{team}</span>{isW&&<span className="ml-auto flex-none text-[9px]" style={{color:"var(--gold)"}}>✓</span>}</>
                    : <span className="text-[9px]" style={{color:"var(--muted-color)"}}>⏳</span>
                  }
                </div>
              );
            })}
          </div>
        );
      })}
    </AbsCol>
  );

  // ── R16 column ─────────────────────────────────────────────────
  const R16Col = () => (
    <AbsCol width={150}>
      {r16Resolved.map((slot, i) => {
        const hasBoth = slot.top && slot.bot;
        const hasOne = slot.top || slot.bot;
        const bc = hasBoth ? "rgba(92,200,255,.5)" : hasOne ? "rgba(92,200,255,.25)" : "rgba(255,255,255,.07)";
        return (
          <div key={slot.id} className="absolute rounded-[8px] border overflow-hidden"
               style={{ top: r16Y(i) - BOX_H/2, left:0, width:150, height:BOX_H, background: hasBoth?"rgba(92,200,255,.08)":"rgba(255,255,255,.02)", borderColor:bc, display:"flex", flexDirection:"column", boxShadow: hasBoth?"0 0 10px rgba(92,200,255,.15)":"none" }}>
            <div className="px-2 py-0.5" style={{ fontSize:7, fontFamily:"monospace", fontWeight:"bold", color:"var(--muted-color)", background:"rgba(0,0,0,.25)", borderBottom:"1px solid "+bc }}>{slot.id}</div>
            {[slot.top, slot.bot].map((team, ti) => (
              <div key={ti} className="flex items-center gap-1.5 px-2 flex-1" style={{ borderTop: ti===1?"1px solid "+bc:"none" }}>
                {team
                  ? <><Flag name={team} size={13}/><span className="truncate text-[11px] font-semibold" style={{color: team === r16Winners[slot.id] ? "var(--gold)" : "var(--txt)"}}>{team}</span>{team === r16Winners[slot.id] && <span className="ml-auto flex-none text-[9px]" style={{color:"var(--gold)"}}>✓</span>}</>
                  : <span className="text-[9px]" style={{color:"var(--muted-color)"}}>⏳</span>
                }
              </div>
            ))}
          </div>
        );
      })}
    </AbsCol>
  );

  // ── QF column ──────────────────────────────────────────────────
  const QFCol = () => (
    <AbsCol width={110}>
      {qfResolved.map((slot, i) => {
        const teams = [slot.top, slot.bot];
        const hasTeam = slot.top || slot.bot;
        return (
          <div key={slot.id} className="absolute rounded-[8px] border overflow-hidden"
               style={{ top: qfY(i)-BOX_H/2, left:0, width:110, height:BOX_H,
                        background: hasTeam ? "rgba(74,222,128,.06)" : "rgba(255,255,255,.02)",
                        borderColor: hasTeam ? "rgba(74,222,128,.35)" : "rgba(255,255,255,.07)" }}>
            {[0,1].map(ti => (
              <div key={ti} className="flex items-center gap-1 px-1.5"
                   style={{ height: BOX_H/2, borderTop: ti===1 ? "1px solid rgba(255,255,255,.08)" : "none" }}>
                {teams[ti] ? <Flag name={teams[ti]} size={12} /> : null}
                <span className="truncate" style={{ fontSize:9.5, color: !teams[ti] ? "var(--muted-color)" : teams[ti] === qfWinners[slot.id] ? "var(--gold)" : "#E8F4FF", fontWeight: teams[ti] ? 700 : 400 }}>
                  {teams[ti] || (ti===0 ? slot.id : "")}
                </span>
              </div>
            ))}
          </div>
        );
      })}
    </AbsCol>
  );

  // ── SF column ──────────────────────────────────────────────────
  const SFCol = () => (
    <AbsCol width={110}>
      {sfResolved.map((slot, i) => {
        const teams = [slot.top, slot.bot];
        const hasTeam = slot.top || slot.bot;
        return (
          <div key={slot.id} className="absolute rounded-[8px] border overflow-hidden"
               style={{ top: sfY(i)-BOX_H/2, left:0, width:110, height:BOX_H,
                        background: hasTeam ? "rgba(255,143,171,.07)" : "rgba(255,255,255,.02)",
                        borderColor: hasTeam ? "rgba(255,143,171,.4)" : "rgba(255,255,255,.07)" }}>
            {[0,1].map(ti => (
              <div key={ti} className="flex items-center gap-1 px-1.5"
                   style={{ height: BOX_H/2, borderTop: ti===1 ? "1px solid rgba(255,255,255,.08)" : "none" }}>
                {teams[ti] ? <Flag name={teams[ti]} size={12} /> : null}
                <span className="truncate" style={{ fontSize:9.5, color: !teams[ti] ? "var(--muted-color)" : teams[ti] === sfWinners[slot.id] ? "var(--gold)" : "#E8F4FF", fontWeight: teams[ti] ? 700 : 400 }}>
                  {teams[ti] || (ti===0 ? slot.id : "")}
                </span>
              </div>
            ))}
          </div>
        );
      })}
    </AbsCol>
  );

  // ── Final column ───────────────────────────────────────────────
  const FinalCol = () => {
    const teams = [finalPair.top, finalPair.bot];
    const hasTeam = finalPair.top || finalPair.bot;
    return (
      <AbsCol width={110}>
        <div className="absolute rounded-[8px] border overflow-hidden"
             style={{ top: finalY-BOX_H/2, left:0, width:110, height:BOX_H,
                      background: hasTeam ? "rgba(245,197,66,.16)" : "rgba(245,197,66,.08)",
                      borderColor:"rgba(245,197,66,.45)" }}>
          <div className="text-center" style={{ fontSize:8, color:"var(--gold)", fontWeight:"bold", padding:"1px 0" }}>🏆 גמר · 19.7</div>
          {[0,1].map(ti => (
            <div key={ti} className="flex items-center gap-1 px-1.5"
                 style={{ height:(BOX_H-12)/2, borderTop: ti===1?"1px solid rgba(255,255,255,.08)":"none" }}>
              {teams[ti] ? <Flag name={teams[ti]} size={11} /> : null}
              <span className="truncate" style={{ fontSize:9, color: !teams[ti] ? "var(--muted-color)" : teams[ti] === finalWinner ? "var(--gold)" : "#E8F4FF", fontWeight: teams[ti]?700:400 }}>
                {teams[ti] || (ti===0?"מנצחת 1":"מנצחת 2")}
              </span>
              {teams[ti] && teams[ti] === finalWinner ? <span className="ml-auto flex-none" style={{ fontSize:9 }}>🏆</span> : null}
            </div>
          ))}
        </div>
        <div className="absolute rounded-[8px] border overflow-hidden"
             style={{ top: finalY-BOX_H/2 + BOX_H + 10, left:0, width:110, height:BOX_H,
                      background:"rgba(205,127,50,.10)", borderColor:"rgba(205,127,50,.35)" }}>
          <div className="text-center" style={{ fontSize:8, color:"#cd9b5a", fontWeight:"bold", padding:"1px 0" }}>🥉 מקום 3 · 18.7</div>
          {[thirdPair.top, thirdPair.bot].map((tm, ti) => (
            <div key={ti} className="flex items-center gap-1 px-1.5"
                 style={{ height:(BOX_H-12)/2, borderTop: ti===1?"1px solid rgba(255,255,255,.08)":"none" }}>
              {tm ? <Flag name={tm} size={11} /> : null}
              <span className="truncate" style={{ fontSize:9, color: !tm ? "var(--muted-color)" : tm === thirdWinner ? "var(--gold)" : "#E8F4FF", fontWeight: tm?700:400 }}>
                {tm || (ti===0?"מפסידת 1":"מפסידת 2")}
              </span>
            </div>
          ))}
        </div>
      </AbsCol>
    );
  };

  // ── Mobile stage list ──────────────────────────────────────────
  const MobileMatchCard = ({ item, showScore }) => {
    const [t, b] = item.teams;
    const winner = item.winner;
    const finished = !!winner;
    const score = showScore && item.matchId ? scoresMap[item.matchId] : null;
    const bc = finished ? "rgba(67,209,122,.4)" : t||b ? "rgba(255,255,255,.15)" : "rgba(255,255,255,.06)";
    const tIsW = finished && t === winner;
    const bIsW = finished && b === winner;

    return (
      <div className="rounded-[10px] border overflow-hidden" style={{background: finished ? "rgba(67,209,122,.04)" : "rgba(255,255,255,.02)", borderColor:bc}}>
        {/* header */}
        <div className="px-2.5 py-1 flex justify-between items-center" style={{background:"rgba(0,0,0,.25)", borderBottom:"1px solid "+bc}}>
          <span className="text-[9px] font-mono font-bold" style={{color:"var(--muted-color)"}}>{item.id}</span>
          {finished && <span className="text-[9px]" style={{color:"rgba(67,209,122,.9)"}}>✓ סיום</span>}
        </div>
        {/* team rows */}
        {[{team:t, isW:tIsW}, {team:b, isW:bIsW}].map(({team, isW}, ti) => (
          <div key={ti} className="flex items-center gap-2 px-2.5 py-2"
               style={{borderTop: ti===1 ? "1px solid "+bc : "none", background: isW ? "rgba(245,197,66,.08)" : "transparent"}}>
            {team ? (
              <>
                <Flag name={team} size={16}/>
                <span className="flex-1 text-[12px] font-semibold truncate" style={{color: isW ? "var(--gold)" : "var(--txt)"}}>{team}</span>
                {score && <span className="text-[13px] font-mono font-bold" style={{color: isW ? "var(--gold)" : "rgba(255,255,255,.7)"}}>{score[ti]}</span>}
                {isW && <span className="text-[11px]" style={{color:"var(--gold)"}}>🏆</span>}
              </>
            ) : (
              <span className="text-[10px]" style={{color:"var(--muted-color)"}}>⏳ ממתין</span>
            )}
          </div>
        ))}
      </div>
    );
  };

  const MobileView = () => {
    const r32Items = R32.map((m, i) => ({
      id: m.id, matchId: R32_MATCH_IDS[m.id],
      teams: [resolved[i].top, resolved[i].bot],
      winner: r32Winners[m.id]
    }));
    const r16Items = r16Resolved.map(s => ({ id: s.id, matchId: null, teams: [s.top, s.bot], winner: r16Winners[s.id] || null }));
    const qfItems = qfResolved.map(s => ({ id: s.id, matchId: null, teams:[s.top, s.bot], winner: qfWinners[s.id] || null }));
    const sfItems = sfResolved.map(s => ({ id: s.id, matchId: null, teams:[s.top, s.bot], winner: sfWinners[s.id] || null }));
    const finalItem = [{ id:"104", matchId:104, teams:[finalPair.top, finalPair.bot], winner: winnerTeams[104]||null }];
    const thirdItem = [{ id:"103", matchId:103, teams:[thirdPair.top, thirdPair.bot], winner: winnerTeams[103]||null }];

    // R32 pairs that feed same R16 slot
    const r32Pairs = [
      [r32Items[0], r32Items[1]],   // → M89
      [r32Items[2], r32Items[3]],   // → M90
      [r32Items[4], r32Items[5]],   // → M91
      [r32Items[6], r32Items[7]],   // → M92
      [r32Items[8], r32Items[9]],   // → M93
      [r32Items[10],r32Items[11]],  // → M94
      [r32Items[12],r32Items[13]],  // → M95
      [r32Items[14],r32Items[15]],  // → M96
    ];

    return (
      <div className="md:hidden flex flex-col gap-5">
        {/* ── R32 ── */}
        <div>
          <div className="font-mono text-[13px] font-bold mb-3 px-1" style={{color:"var(--gold)"}}>🟡 שלב ה-32</div>
          <div className="flex flex-col gap-4">
            {r32Pairs.map((pair, pi) => {
              const r16Slot = r16Resolved[pi];
              const r16Winner1 = r32Winners[pair[0].id];
              const r16Winner2 = r32Winners[pair[1].id];
              const bothDone = r16Winner1 && r16Winner2;
              return (
                <div key={pi} className="rounded-[12px] border p-2 flex flex-col gap-1.5"
                     style={{borderColor: bothDone ? "rgba(92,200,255,.3)" : "rgba(255,255,255,.07)", background:"rgba(255,255,255,.015)"}}>
                  <MobileMatchCard item={pair[0]} showScore={true}/>
                  <div className="flex items-center gap-1 px-1 py-0.5">
                    <div className="flex-1 h-px" style={{background:"rgba(255,255,255,.06)"}}/>
                    <span className="text-[8px] font-mono" style={{color:"var(--muted-color)"}}>→ {r16Slot.id}</span>
                    <div className="flex-1 h-px" style={{background:"rgba(255,255,255,.06)"}}/>
                  </div>
                  <MobileMatchCard item={pair[1]} showScore={true}/>
                  {/* R16 winner slot */}
                  {(r16Winner1 || r16Winner2) && (
                    <div className="mt-1 rounded-[8px] border px-2.5 py-1.5 flex items-center gap-2"
                         style={{borderColor:"rgba(92,200,255,.4)", background:"rgba(92,200,255,.06)"}}>
                      <span className="text-[9px] font-mono" style={{color:"rgba(92,200,255,.7)"}}>עולים לשמינית:</span>
                      <div className="flex gap-3">
                        {[r16Winner1, r16Winner2].map((w, wi) => w && (
                          <div key={wi} className="flex items-center gap-1">
                            <Flag name={w} size={13}/>
                            <span className="text-[11px] font-semibold" style={{color:"var(--txt)"}}>{w}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* ── R16 ── */}
        <div>
          <div className="font-mono text-[13px] font-bold mb-3 px-1" style={{color:"#5cc8ff"}}>🔵 שמינית הגמר</div>
          <div className="grid grid-cols-2 gap-2">
            {r16Items.map(item => <MobileMatchCard key={item.id} item={item} showScore={false}/>)}
          </div>
        </div>

        {/* ── QF ── */}
        <div>
          <div className="font-mono text-[13px] font-bold mb-3 px-1" style={{color:"#4ade80"}}>🟢 רבע הגמר</div>
          <div className="grid grid-cols-2 gap-2">
            {qfItems.map(item => <MobileMatchCard key={item.id} item={item} showScore={false}/>)}
          </div>
        </div>

        {/* ── SF ── */}
        <div>
          <div className="font-mono text-[13px] font-bold mb-3 px-1" style={{color:"var(--gold)"}}>🏅 חצי גמר</div>
          <div className="grid grid-cols-2 gap-2">
            {sfItems.map(item => <MobileMatchCard key={item.id} item={item} showScore={false}/>)}
          </div>
        </div>

        {/* ── Final ── */}
        <div>
          <div className="font-mono text-[13px] font-bold mb-3 px-1" style={{color:"var(--gold)"}}>🏆 גמר · 19.7 מיאמי</div>
          <MobileMatchCard item={finalItem[0]} showScore={true}/>
          <div className="font-mono text-[13px] font-bold mb-3 mt-4 px-1" style={{color:"#cd9b5a"}}>🥉 מקום שלישי · 18.7 מיאמי</div>
          <MobileMatchCard item={thirdItem[0]} showScore={true}/>
        </div>
      </div>
    );
  };

  return (
    <div>
      {/* Legend */}
      <div className="rounded-[12px] p-3 mb-4 border text-[10px] font-mono" style={{background:"var(--panel)", borderColor:"var(--border-color)", color:"var(--muted-color)"}}>
        ✓ = קבוצה שהתקדמה · ⏳ = ממתין לתוצאה
      </div>
      <MobileView />
      {/* Desktop classic bracket */}
      <div className="hidden md:block border rounded-[14px] overflow-hidden" style={{background:"var(--panel)", borderColor:"var(--border-color)"}}>
        {/* Column headers */}
        <div className="flex items-center px-4 pt-3 pb-2" dir="ltr" style={{gap:0}}>
          {[
            {label:"🟡 שלב ה-32", color:"var(--gold)", w:150},
            {label:"", w:CONN_W},
            {label:"🔵 שמינית", color:"#5cc8ff", w:150},
            {label:"", w:CONN_W},
            {label:"🟢 רבע גמר", color:"var(--green)", w:110},
            {label:"", w:CONN_W},
            {label:"🏅 חצי גמר", color:"var(--gold)", w:110},
            {label:"", w:CONN_W},
            {label:"🏆 גמר", color:"var(--gold)", w:110},
          ].map(({label,color,w},i) => (
            <div key={i} className="flex-shrink-0 text-center font-mono font-bold text-[10px]" style={{width:w, color:color||"transparent"}}>{label}</div>
          ))}
        </div>
        <div className="overflow-x-auto custom-scrollbar px-4 pb-4">
          <div className="flex items-start" dir="ltr" style={{gap:0}}>
            <R32Col />
            <ConnSVG
              fromIdxs={Array.from({length:16},(_,i)=>i)}
              toIdxs={Array.from({length:8},(_,i)=>i)}
              getFrom={r32Y} getTo={r16Y}
            />
            <R16Col />
            <ConnSVG
              fromIdxs={Array.from({length:8},(_,i)=>i)}
              toIdxs={Array.from({length:4},(_,i)=>i)}
              getFrom={r16Y} getTo={qfY}
            />
            <QFCol />
            <ConnSVG
              fromIdxs={Array.from({length:4},(_,i)=>i)}
              toIdxs={Array.from({length:2},(_,i)=>i)}
              getFrom={qfY} getTo={sfY}
            />
            <SFCol />
            <ConnSVG
              fromIdxs={[0,1]}
              toIdxs={[0]}
              getFrom={sfY} getTo={()=>finalY}
            />
            <FinalCol />
          </div>
        </div>
      </div>
    </div>
  );
}