import { useState, useEffect, useMemo, useRef } from "react";
import { ensureFinals } from "@/lib/ensureFinals";
import { db } from "@/lib/dataStore";
import Header from "@/components/mundial/Header";
import TabNav from "@/components/mundial/TabNav";
import NotificationManager from "@/components/mundial/NotificationManager";
import CountdownTimer from "@/components/mundial/CountdownTimer";
import SectionHeading from "@/components/mundial/SectionHeading";
import MatchCard from "@/components/mundial/MatchCard";
import LiveGroups from "@/components/mundial/LiveGroups";
import ThirdPlaceTable from "@/components/mundial/ThirdPlaceTable";
import RankingBlock from "@/components/mundial/RankingBlock";
import LeaderboardTable from "@/components/mundial/LeaderboardTable";
import AdminScores from "@/components/mundial/AdminScores";
import { MyStatusCard, LastRoundRecap } from "@/components/mundial/HomeStatus";
import WhatIfSimulator from "@/components/mundial/WhatIfSimulator";
import MyPredictions from "@/components/mundial/MyPredictions";
import KnockoutBracket from "@/components/mundial/KnockoutBracket";
import MyTeamsTable from "@/components/mundial/MyTeamsTable";
import ScorersTable from "@/components/mundial/ScorersTable";
import ResetDemoButton from "@/components/mundial/ResetDemoButton";
import IdentityModal from "@/components/mundial/IdentityModal";
import CollapsibleSection from "@/components/mundial/CollapsibleSection";
import GroupWinnersTable from "@/components/mundial/GroupWinnersTable";
import TournamentStats from "@/components/mundial/TournamentStats";
import PersonalDashboard from "@/components/mundial/PersonalDashboard";
import { matchesData } from "@/data/matchesData";
import { semiFinalsData, participantPredictions, leaderboardMatches } from "@/data/extraData";
import { calcPoints } from "@/lib/scoring";
import { computeLeaderboard, buildScoresMap, loadScoringState } from "@/lib/scoringContext";

function calcStreak(name, matchResults) {
  const preds = participantPredictions[name];
  if (!preds) return 0;
  const seq = [];
  leaderboardMatches.forEach((m) => {
    const r = matchResults[m.id];
    const actual = r ? [String(r.home_score), String(r.away_score)] : null;
    const pred = preds[m.id];
    if (pred && actual) {
      const pts = calcPoints(pred, actual);
      if (pts !== null) seq.push(pts);
    }
  });
  let streak = 0;
  for (let k = seq.length - 1; k >= 0; k--) { if (seq[k] >= 2) streak++; else break; }
  return streak;
}

// All unique teams across all matches
const ALL_TEAMS = [...new Set(
  (typeof window !== "undefined" ? [] : []) // SSR guard (unused)
)];

// Phases by date range
const PHASES = [
  { id: "all", label: "כל המשחקים" },
  { id: "11-13", label: "11–13 יוני" },
  { id: "14-16", label: "14–16 יוני" },
  { id: "17-19", label: "17–19 יוני" },
  { id: "20-22", label: "20–22 יוני" },
  { id: "23-25", label: "23–25 יוני" },
  { id: "26-28", label: "26–28 יוני" },
  { id: "29-30", label: "29–30 יוני · נוקאאוט" },
  { id: "1-3", label: "1–3 יולי · נוקאאוט" },
];

function matchInPhase(match, phase) {
  if (phase === "all") return true;
  const [dayStr, monthStr] = match.date.split("/");
  const day = parseInt(dayStr, 10);
  const month = parseInt(monthStr, 10);
  
  // Handle June phases (month = 6)
  if (phase === "11-13" || phase === "14-16" || phase === "17-19" || phase === "20-22" || phase === "23-25" || phase === "26-28") {
    if (month !== 6) return false;
    const [from, to] = phase.split("-").map(Number);
    return day >= from && day <= to;
  }
  
  // June 29-30 (knockout)
  if (phase === "29-30") return month === 6 && day >= 29 && day <= 30;
  
  // July 1-3 (knockout)
  if (phase === "1-3") return month === 7 && day >= 1 && day <= 3;
  
  return false;
}

function FinishedMatchesSection({ matches, matchResults, identity, leaderboard }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-5 py-3.5 rounded-[14px] border mb-3 transition-all"
        style={{
          background: open ? "rgba(100,100,100,.12)" : "rgba(80,80,80,.1)",
          borderColor: open ? "rgba(255,255,255,.35)" : "rgba(200,200,200,.2)",
          color: "rgba(200,220,255,.75)",
        }}
      >
        <span className="flex items-center gap-2.5 font-bold text-[15px]">
          <span>✅</span>
          <span>משחקים שהסתיימו</span>
          <span className="font-mono text-[12px] px-2.5 py-0.5 rounded-full"
                style={{ background: "rgba(255,255,255,.12)", color: "rgba(200,230,255,.7)" }}>
            {matches.length}
          </span>
        </span>
        <span className="text-[16px] transition-transform duration-200"
              style={{ display: "inline-block", transform: open ? "rotate(180deg)" : "none" }}>▾</span>
      </button>
      {open && (
        <div className="flex flex-col md:grid md:grid-cols-2 gap-2.5 md:gap-3">
          {matches.map((m) => (
            <MatchCard
              key={m.num}
              match={m}
              result={matchResults[parseInt(m.num, 10)]}
              userPrediction={identity ? participantPredictions[identity]?.[parseInt(m.num, 10)] : null}
              identity={identity}
              leaderboard={leaderboard}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// Full leaderboard including bonus points — used for voter ranking display
function buildFullLeaderboard(matchResults, bonusContext) {
  return computeLeaderboard(buildScoresMap(Object.values(matchResults)), bonusContext);
}

export default function Home() {
  const [activeTab, setActiveTab] = useState("home");
  const [teamSearch, setTeamSearch] = useState("");
  const [activePhase, setActivePhase] = useState("all");
  const [matchResults, setMatchResults] = useState({});
  const [bonusContext, setBonusContext] = useState(null);
  const [identity, setIdentity] = useState(() => localStorage.getItem("mundial_user") || "");
  const [showIdentityModal, setShowIdentityModal] = useState(false);

  const simpleLeaderboard = useMemo(() => buildFullLeaderboard(matchResults, bonusContext), [matchResults, bonusContext]);

  // בהחלפת טאב — גלול אל תחילת התוכן (מעבר לכותרת), לא לראש הדף
  const contentRef = useRef(null);
  const firstTabRender = useRef(true);
  useEffect(() => {
    if (firstTabRender.current) { firstTabRender.current = false; return; }
    contentRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [activeTab]);

  const handleSelectIdentity = (name) => {
    localStorage.setItem("mundial_user", name);
    setIdentity(name);
    setShowIdentityModal(false);
    setActiveTab("home");
  };

  useEffect(() => {
    const load = async () => {
      const results = await db.entities.MatchResult.list(null, 500);
      const map = {};
      results.forEach((r) => { map[r.match_id] = r; });
      setMatchResults(map);
    };
    load();
    const unsub = db.entities.MatchResult.subscribe(() => load());
    return unsub;
  }, []);

  useEffect(() => {
    const loadCtx = async () => {
      const state = await loadScoringState();
      const results = state.results;
      setBonusContext(state.context);

      // אוטומטי: ברגע ששני חצאי הגמר הסתיימו — צור את משחקי הגמר (104) ומקום שלישי (103)
      const sf1 = results.find((r) => Number(r.match_id) === 101);
      const sf2 = results.find((r) => Number(r.match_id) === 102);
      const has104 = results.some((r) => Number(r.match_id) === 104);
      if (sf1?.status === "FINISHED" && sf1?.winner_team && sf2?.status === "FINISHED" && sf2?.winner_team && !has104) {
        ensureFinals().catch(() => {});
      }
    };
    loadCtx();
    const u1 = db.entities.BonusData.subscribe(() => loadCtx());
    const u2 = db.entities.GoalScorer.subscribe(() => loadCtx());
    const u3 = db.entities.MatchResult.subscribe(() => loadCtx());
    return () => { u1(); u2(); u3(); };
  }, []);

  return (
    <div dir="rtl" className="max-w-[1040px] mx-auto relative z-10 px-3.5 md:px-4 pt-6 pb-28 md:pb-20">
      <NotificationManager participantName={null} />
      {(!identity || showIdentityModal) && (
        <IdentityModal
          canClose={!!identity}
          onClose={() => setShowIdentityModal(false)}
          onSelect={handleSelectIdentity}
        />
      )}
      <Header onTabChange={setActiveTab} identity={identity} userStreak={identity ? calcStreak(identity, matchResults) : 0}
              rank={(() => { const i = simpleLeaderboard.findIndex((p) => p.name === identity); return i >= 0 ? i + 1 : null; })()}
              totalPts={simpleLeaderboard.find((p) => p.name === identity)?.total ?? null}
              bulls={simpleLeaderboard.find((p) => p.name === identity)?.exact ?? null} />
      {identity && (
        <div className="flex items-center justify-end gap-2 mb-2.5">
          <span className="text-[14px] px-4 py-1.5 rounded-[10px] font-bold"
                style={{ background: "rgba(0,40,120,.6)", border: "1.5px solid rgba(0,150,255,.6)", color: "#F5D060", boxShadow: "0 0 16px rgba(0,100,220,.3)" }}>
            👤 {identity}
          </span>
          <a href={`#/profile?name=${encodeURIComponent(identity)}`}
             className="text-[13px] px-3 py-1.5 rounded-[10px] border font-semibold"
             style={{ background: "rgba(0,20,60,.6)", borderColor: "rgba(245,197,66,.5)", color: "#F5D060" }}>
            👁️ פרופיל
          </a>
          <button onClick={() => setShowIdentityModal(true)}
                  className="text-[13px] px-3 py-1.5 rounded-[10px] border font-semibold"
                  style={{ background: "rgba(0,20,60,.6)", borderColor: "rgba(200,16,46,.5)", color: "#FF8A80" }}>
            🔄 החלף
          </button>
        </div>
      )}
      <TabNav activeTab={activeTab} onTabChange={setActiveTab} showAdmin />
      <div ref={contentRef} style={{ scrollMarginTop: 8 }} />

      {/* Home / Personal Dashboard Tab */}
      {activeTab === "home" && (
        <>
          <CountdownTimer />
          {identity ? (
            <>
              <MyStatusCard identity={identity} board={simpleLeaderboard} matchResults={matchResults} onTabChange={setActiveTab} />
              <PersonalDashboard name={identity} onTabChange={setActiveTab} />
            </>
          ) : (
            <div className="text-center py-16">
              <p className="text-[44px] mb-3">👋</p>
              <p className="text-[20px] font-black mb-2" style={{ color: "#F5D060" }}>ברוך הבא!</p>
              <p className="text-[15px] mb-5" style={{ color: "rgba(200,220,255,.7)" }}>בחר את השם שלך כדי לראות את הדשבורד האישי שלך</p>
              <button
                onClick={() => setShowIdentityModal(true)}
                className="px-7 py-3.5 rounded-[14px] font-black text-[16px] transition-all hover:scale-105 active:scale-95"
                style={{ background: "linear-gradient(135deg, rgba(245,197,66,.3), rgba(245,197,66,.15))", color: "#F5D060", border: "2px solid rgba(245,197,66,.6)", boxShadow: "0 0 24px rgba(245,197,66,.25)" }}
              >
                ⚽ בחר זהות
              </button>
            </div>
          )}
        </>
      )}

      {/* Matches Tab */}
      {activeTab === "matches" && (
        <div>
          <CountdownTimer />
          <SectionHeading id="sec-matches" icon="⚽">
            התפלגות <span className="text-[var(--gold)]">1X2</span> · לחצו על משחק
          </SectionHeading>

          {/* Filters */}
          <div className="mb-4 flex flex-col gap-2.5">
            {/* Team search */}
            <input
              type="text"
              placeholder="🔍 חפש קבוצה..."
              value={teamSearch}
              onChange={(e) => setTeamSearch(e.target.value)}
              className="w-full px-4 py-2.5 rounded-[12px] border text-sm text-[var(--txt)] placeholder-[var(--muted-color)] focus:outline-none focus:border-[var(--gold)]"
              style={{ background: "var(--panel)", borderColor: "var(--border-color)" }}
            />
            {/* Phase filter pills */}
            <div className="flex flex-wrap gap-1.5">
              {PHASES.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setActivePhase(p.id)}
                  className="px-3 py-1 rounded-full text-[12px] font-medium border transition-all"
                  style={{
                    background: activePhase === p.id ? "rgba(245,197,66,.18)" : "var(--panel)",
                    borderColor: activePhase === p.id ? "var(--gold)" : "var(--border-color)",
                    color: activePhase === p.id ? "var(--gold)" : "var(--muted-color)",
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap justify-center gap-2.5 gap-x-3.5 mb-4 text-xs text-[var(--muted-color)]">
            <span className="inline-flex items-center gap-1.5">
              <i className="w-2.5 h-2.5 rounded-[3px] inline-block bg-[var(--green)]" /> ניצחון ראשונה
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="w-2.5 h-2.5 rounded-[3px] inline-block bg-[var(--muted-color)]" /> תיקו
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="w-2.5 h-2.5 rounded-[3px] inline-block bg-[var(--blue)]" /> ניצחון שנייה
            </span>
          </div>

          {(() => {
            const now = new Date();
            const FINISHED_THRESHOLD_MS = 2.5 * 60 * 60 * 1000; // 2.5h after kickoff = likely finished
            const isMatchFinished = (m) => {
              const id = parseInt(m.num, 10);
              const dbStatus = matchResults[id]?.status;
              if (dbStatus === "FINISHED") return true;
              if (dbStatus === "IN_PLAY" || dbStatus === "PAUSED") return false;
              // fallback: if kickoff was more than 2.5h ago and no live status, treat as finished
              if (!m.time) return false; // knockout matches without time are upcoming
              const [day, month] = m.date.split("/").map(Number);
              const [h, min] = m.time.split(":").map(Number);
              const kickoff = new Date(2026, month - 1, day, h, min, 0);
              return now - kickoff > FINISHED_THRESHOLD_MS;
            };

            const q = teamSearch.trim().toLowerCase();
            const filtered = matchesData.filter((m) => {
              const teamMatch = !q || m.home.toLowerCase().includes(q) || m.away.toLowerCase().includes(q);
              return teamMatch && matchInPhase(m, activePhase);
            });
            const finished = filtered.filter((m) => isMatchFinished(m));
            const upcoming = filtered.filter((m) => !isMatchFinished(m));
            return (
              <>
                {filtered.length === 0 && (
                  <p className="text-center text-[var(--muted-color)] text-sm py-8">לא נמצאו משחקים</p>
                )}
                {/* Finished matches — collapsible, at the top */}
                {finished.length > 0 && (
                  <div className="mb-4">
                    <FinishedMatchesSection
                      matches={finished}
                      matchResults={matchResults}
                      identity={identity}
                      leaderboard={simpleLeaderboard}
                    />
                  </div>
                )}
                {/* Upcoming / Live matches */}
                {upcoming.length > 0 && (
                  <div className="flex flex-col md:grid md:grid-cols-2 gap-2.5 md:gap-3">
                    {upcoming.map((m) => (
                      <MatchCard
                        key={m.num}
                        match={m}
                        result={matchResults[parseInt(m.num, 10)]}
                        userPrediction={identity ? participantPredictions[identity]?.[parseInt(m.num, 10)] : null}
                        identity={identity}
                        leaderboard={simpleLeaderboard}
                      />
                    ))}
                  </div>
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* Knockout Tab */}
      {activeTab === "knockout" && (
        <div>
          <SectionHeading id="sec-knockout" icon="⚔️">
            בראקט <span className="text-[var(--gold)]">נוקאוט</span>
          </SectionHeading>
          <KnockoutBracket />
        </div>
      )}

      {/* Groups Tab */}
      {activeTab === "groups" && (
        <div>
          <SectionHeading id="sec-groups" icon="🏆">
            טבלאות <span className="text-[var(--gold)]">הבתים</span> · תוצאות לייב
          </SectionHeading>
          <LiveGroups identity={identity} />
          <ThirdPlaceTable />
        </div>
      )}

      {/* Stats Tab */}
      {activeTab === "myteams" && (
        <div className="flex flex-col gap-3">
          <SectionHeading id="sec-stats" icon="📊">
            סטטיסטיקות <span className="text-[var(--gold)]">הטורניר</span>
          </SectionHeading>
          <TournamentStats identity={identity} />

          <CollapsibleSection icon="🎁" title={<>כללי <span className="text-[var(--gold)]">הניקוד</span></>}>
          <div className="rounded-[14px] p-4 backdrop-blur-lg border"
               style={{ background: "var(--panel)", borderColor: "var(--border-color)", boxShadow: "0 4px 18px rgba(0,0,0,.16)" }}>
            <div className="space-y-2.5">
              <div>
                <p className="font-medium text-[12px] text-[var(--gold)]">משחקים</p>
                <p className="text-[11px] text-[var(--muted-color)] mt-1">הימור נכון: +2 | בול (מיקום מדויק): +1 | בול 4+ שערים: +2</p>
              </div>
              <div>
                <p className="font-medium text-[12px] text-[var(--blue)]">בתים (Group Stage)</p>
                <p className="text-[11px] text-[var(--muted-color)] mt-1">כל עלייה נכונה: +2 | כל מיקום מדויק: +1</p>
              </div>
              <div>
                <p className="font-medium text-[12px] text-[var(--green)]">חצי גמר (Semi Finals)</p>
                <p className="text-[11px] text-[var(--muted-color)] mt-1">כל פגיעה: +1 (max 4 נקודות)</p>
              </div>
              <div>
                <p className="font-medium text-[12px]" style={{ color: "var(--gold)" }}>גמר (Final)</p>
                <p className="text-[11px] text-[var(--muted-color)] mt-1">שיבוץ נכון של כל נבחרת: +2 (max 4 נקודות)</p>
              </div>
              <div>
                <p className="font-medium text-[12px]" style={{ color: "#5cc8ff" }}>מלך השערים (Top Scorer)</p>
                <p className="text-[11px] text-[var(--muted-color)] mt-1">ברשימה: +1/שער | מחוץ: +2/שער | מלך השערים: +3/+5</p>
              </div>
              <div>
                <p className="font-medium text-[12px]" style={{ color: "var(--green)" }}>הנבחרות שלי</p>
                <p className="text-[11px] text-[var(--muted-color)] mt-1">טיר A (×1) | טיר B (×2) | טיר C (×3) | ניקוד לפי מקום סיום</p>
              </div>
            </div>
          </div>
          </CollapsibleSection>

          <CollapsibleSection icon="🥅" title={<>מי תסיים <span className="text-[var(--gold)]">ראשונה בכל בית</span></>}>
            <GroupWinnersTable />
          </CollapsibleSection>

          <CollapsibleSection icon="⭐" title={<>הנבחרת <span className="text-[var(--gold)]">שלי</span></>}>
            <MyTeamsTable />
          </CollapsibleSection>
          <CollapsibleSection icon="👟" title={<>מלך <span className="text-[var(--gold)]">השערים</span></>}>
            <ScorersTable />
          </CollapsibleSection>
          <CollapsibleSection icon="🥇" title={<>עולות ל<span className="text-[var(--gold)]">חצי גמר וגמר</span></>}>
            <div className="flex flex-col md:grid md:grid-cols-2 gap-3.5">
              <RankingBlock {...semiFinalsData.semis} showFlags />
              <RankingBlock {...semiFinalsData.finals} showFlags />
            </div>
          </CollapsibleSection>
        </div>
      )}



      {/* Leaderboard Tab */}
      {activeTab === "board" && (
        <div>
          <SectionHeading id="sec-board" icon="🏅">
            טבלת <span className="text-[var(--gold)]">מובילים</span>
          </SectionHeading>
          <LastRoundRecap matchResults={matchResults} />
          <LeaderboardTable
            currentUser={identity}
            onNavigateToMatch={(matchNum) => {
              setActiveTab("matches");
              setTimeout(() => {
                const el = document.querySelector(`[data-match-num="${matchNum}"]`);
                if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
              }, 200);
            }}
          />
        </div>
      )}

      {/* My Predictions Tab */}
      {activeTab === "mypreds" && (
        <div>
          <SectionHeading id="sec-mypreds" icon="🎯">
            הניחושים <span className="text-[var(--gold)]">שלי</span>
          </SectionHeading>
          <MyPredictions currentUser={identity} />
        </div>
      )}

      {/* What-If Tab */}
      {activeTab === "whatif" && (
        <div>
          <SectionHeading id="sec-whatif" icon="🔮">
            מה <span className="text-[var(--gold)]">אם?</span>
          </SectionHeading>
          <WhatIfSimulator />
        </div>
      )}

      {/* Admin Tab */}
      {activeTab === "admin" && (
        <div>
          <SectionHeading id="sec-admin" icon="🔒">
            עדכון <span className="text-[var(--gold)]">תוצאות</span>
          </SectionHeading>
          <AdminScores />
        </div>
      )}

      <footer className="text-center mt-8 pt-5 text-[11px] font-mono"
              style={{ borderTop: "1px solid rgba(0,80,200,.2)" }}>
        <div className="flex items-center justify-center gap-2 mb-1.5">
          <div className="h-px w-12" style={{ background: "linear-gradient(to right, transparent, rgba(200,16,46,.5))" }} />
          <span className="text-base" style={{ filter: "drop-shadow(0 0 8px rgba(201,168,76,.8))" }}>⚽</span>
          <div className="h-px w-12" style={{ background: "linear-gradient(to left, transparent, rgba(0,61,165,.5))" }} />
        </div>
        <span style={{ color: "rgba(180,210,255,.3)" }}>FIFA World Cup 2026™ · טופס ניחושים · כל הזכויות שמורות ליואב לבנברג</span>
        <div className="mt-2"><ResetDemoButton className="text-[11px] underline cursor-pointer" style={{ color: "rgba(180,210,255,.45)" }} /></div>
      </footer>
    </div>
  );
}