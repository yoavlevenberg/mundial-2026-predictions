import Flag from "@/components/mundial/Flag";
import { TEAM_AVATARS } from "@/components/mundial/AvatarScorerPicker";
import { AvatarImg } from "@/components/mundial/SafeImg";
import { participantBonusData, TEAM_TIERS } from "@/data/bonusData";

function getDefaultTeamAvatar(name) {
  const data = participantBonusData[name];
  if (!data) return null;
  const t1 = data.myTeam1, t2 = data.myTeam2;
  if (t1 && TEAM_TIERS[t1] === "A") return t1;
  if (t2 && TEAM_TIERS[t2] === "A") return t2;
  return t1 || null;
}

const MEDAL_COLORS = ["#f5c542", "#cfd8dc", "#e0a878"];

function ParticipantRow({ voter, index }) {
  const savedAvatar = localStorage.getItem(`mundial_avatar_${voter.name}`);
  const teamKey = savedAvatar || getDefaultTeamAvatar(voter.name);
  const avatarInfo = teamKey ? TEAM_AVATARS[teamKey] : null;
  const rankColor = voter.rank <= 3 ? MEDAL_COLORS[voter.rank - 1] : "#6b8aab";

  return (
    <div className="flex items-center gap-2.5 py-2 px-3 rounded-[10px] transition-colors"
         style={{ background: index % 2 === 0 ? "rgba(255,255,255,.03)" : "transparent" }}>
      {/* Rank */}
      <span className="font-mono font-black text-[13px] w-6 text-center flex-none"
            style={{ color: rankColor }}>
        {voter.rank <= 3 ? ["🥇","🥈","🥉"][voter.rank-1] : voter.rank}
      </span>

      {/* Avatar */}
      {avatarInfo ? (
        <span className="w-7 h-7 rounded-full overflow-hidden flex-none border"
              style={{ borderColor: `${rankColor}44` }}>
          <AvatarImg src={avatarInfo.img} flag={avatarInfo.flag} alt={voter.name} className="w-full h-full object-cover object-top" />
        </span>
      ) : (
        <span className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-black flex-none"
              style={{ background: `${rankColor}22`, color: rankColor, border: `1px solid ${rankColor}44` }}>
          {voter.name.charAt(0)}
        </span>
      )}

      {/* Name */}
      <span className="flex-1 text-[13px] font-semibold truncate" style={{ color: "var(--txt)" }}>
        {voter.name}
      </span>

      {/* Points */}
      <span className="font-mono font-bold text-[12px] flex-none"
            style={{ color: "var(--gold)" }}>
        {voter.total} נק׳
      </span>
    </div>
  );
}

export default function ScoreVotersModal({ score, voters, home, away, onClose }) {
  if (!voters) return null;

  const [h, a] = score.split("-").map(Number);
  const outcome = h > a ? "ניצחון בית" : h < a ? "ניצחון אורח" : "תיקו";
  const outcomeColor = h > a ? "var(--green)" : h < a ? "var(--blue)" : "var(--muted-color)";

  return (
    <div
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center"
      style={{ background: "rgba(0,0,0,.75)", backdropFilter: "blur(8px)" }}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm mx-4 mb-4 sm:mb-0 rounded-[20px] overflow-hidden"
        style={{
          background: "var(--panel-solid)",
          border: "1px solid rgba(57,255,20,.2)",
          boxShadow: "0 0 40px rgba(57,255,20,.1), 0 12px 40px rgba(0,0,0,.7)",
          maxHeight: "80vh",
          display: "flex",
          flexDirection: "column",
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 pt-4 pb-3 flex-none"
             style={{ borderBottom: "1px solid rgba(255,255,255,.07)" }}>
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <span className="font-mono font-black text-[22px]" dir="ltr"
                    style={{ color: "#39ff14", textShadow: "0 0 10px rgba(57,255,20,.6)" }}>
                {a}–{h}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                    style={{ background: `${outcomeColor}18`, color: outcomeColor, border: `1px solid ${outcomeColor}44` }}>
                {outcome}
              </span>
            </div>
            <button onClick={onClose}
                    className="w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold"
                    style={{ background: "rgba(255,255,255,.08)", color: "var(--muted-color)" }}>
              ✕
            </button>
          </div>
          <div className="flex items-center gap-1.5 text-[11px]" style={{ color: "var(--muted-color)" }}>
            <Flag name={home} size={13} />
            <span>{home}</span>
            <span>vs</span>
            <span>{away}</span>
            <Flag name={away} size={13} />
            <span className="mr-auto font-mono font-bold text-[12px]"
                  style={{ color: voters.length > 0 ? "var(--gold)" : "var(--muted-color)" }}>
              {voters.length} משתתפים
            </span>
          </div>
        </div>

        {/* Voters list */}
        <div className="overflow-y-auto flex-1 custom-scrollbar">
          {voters.length === 0 ? (
            <div className="py-10 text-center text-[13px]" style={{ color: "var(--muted-color)" }}>
              אף אחד לא ניחש תוצאה זו
            </div>
          ) : (
            <div className="p-2">
              {voters.map((voter, i) => (
                <ParticipantRow key={voter.name} voter={voter} index={i} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}