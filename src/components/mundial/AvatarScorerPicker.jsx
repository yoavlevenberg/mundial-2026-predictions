import { useState } from "react";
import { avatarUrl } from "@/config/images";
import { AvatarImg } from "@/components/mundial/SafeImg";

// Fan avatars per national team
const FLAGS = {
  "ספרד": "🇪🇸",
  "צרפת": "🇫🇷",
  "פורטוגל": "🇵🇹",
  "אנגליה": "🏴󠁧󠁢󠁥󠁮󠁧󠁿",
  "ברזיל": "🇧🇷",
  "ארגנטינה": "🇦🇷",
  "הולנד": "🇳🇱",
  "נורווגיה": "🇳🇴",
  "קנדה": "🇨🇦",
  "בלגיה": "🇧🇪",
  "אורוגוואי": "🇺🇾",
  "ארה\"ב": "🇺🇸",
  "מרוקו": "🇲🇦",
  "יפן": "🇯🇵",
  "אקוודור": "🇪🇨",
};

export const TEAM_AVATARS = Object.fromEntries(
  Object.entries(FLAGS).map(([team, flag]) => [team, { img: avatarUrl(team), flag }])
);

export default function AvatarScorerPicker({ currentAvatar, avatarColor, onSelect, onClose }) {
  const [hovered, setHovered] = useState(null);
  const teams = Object.entries(TEAM_AVATARS);

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center"
         style={{ background: "rgba(0,0,0,.8)", backdropFilter: "blur(10px)" }}
         onClick={onClose}>
      <div className="relative w-full max-w-[380px] mx-4 rounded-[20px] border overflow-hidden"
           style={{ background: "var(--panel-solid)", borderColor: `${avatarColor}55`, boxShadow: `0 0 50px ${avatarColor}33` }}
           onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div className="px-5 py-4 flex items-center justify-between"
             style={{ borderBottom: "1px solid var(--border-color)", background: `${avatarColor}10` }}>
          <div>
            <p className="font-black text-[15px]">🎭 בחר תמונת פרופיל</p>
            <p className="text-[11px] font-mono mt-0.5" style={{ color: "var(--muted-color)" }}>
              בחר את הנבחרת שלך
            </p>
          </div>
          <button onClick={onClose}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold"
                  style={{ background: "rgba(255,255,255,.08)", color: "var(--muted-color)" }}>
            ✕
          </button>
        </div>

        {/* Grid of fan avatars */}
        <div className="p-4 grid grid-cols-3 gap-3 overflow-y-auto custom-scrollbar" style={{ maxHeight: 440 }}>
          {/* Default / no avatar */}
          <button
            onClick={() => { onSelect(null); onClose(); }}
            onMouseEnter={() => setHovered("none")}
            onMouseLeave={() => setHovered(null)}
            className="flex flex-col items-center gap-1.5 transition-all active:scale-90"
          >
            <div className="w-[80px] h-[80px] rounded-full flex items-center justify-center text-2xl font-black border-2 transition-all"
                 style={{
                   background: !currentAvatar ? `${avatarColor}30` : "rgba(255,255,255,.05)",
                   borderColor: !currentAvatar ? avatarColor : "rgba(255,255,255,.15)",
                   boxShadow: !currentAvatar ? `0 0 16px ${avatarColor}55` : "none",
                   transform: !currentAvatar ? "scale(1.08)" : "scale(1)",
                 }}>
              👤
            </div>
            <span className="text-[10px] font-bold text-center" style={{ color: !currentAvatar ? avatarColor : "var(--muted-color)" }}>
              ברירת מחדל
            </span>
          </button>

          {teams.map(([teamName, info]) => {
            const isSelected = currentAvatar === teamName;
            return (
              <button
                key={teamName}
                onClick={() => { onSelect(teamName); onClose(); }}
                onMouseEnter={() => setHovered(teamName)}
                onMouseLeave={() => setHovered(null)}
                className="flex flex-col items-center gap-1.5 transition-all active:scale-90"
              >
                <div className="relative w-[80px] h-[80px] rounded-full overflow-hidden border-2 transition-all"
                     style={{
                       borderColor: isSelected ? avatarColor : (hovered === teamName ? "rgba(255,255,255,.4)" : "rgba(255,255,255,.15)"),
                       boxShadow: isSelected ? `0 0 18px ${avatarColor}88` : "none",
                       transform: isSelected ? "scale(1.08)" : "scale(1)",
                     }}>
                  <AvatarImg src={info.img} flag={info.flag} alt={teamName} className="w-full h-full object-cover object-top" />
                  {isSelected && (
                    <div className="absolute inset-0 flex items-center justify-center"
                         style={{ background: `${avatarColor}44` }}>
                      <span className="text-white font-black text-xl drop-shadow">✓</span>
                    </div>
                  )}
                </div>
                <span className="text-[10px] font-bold text-center leading-tight"
                      style={{ color: isSelected ? avatarColor : "var(--txt)" }}>
                  {info.flag} {teamName}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}