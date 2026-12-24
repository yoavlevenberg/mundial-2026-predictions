import { participantBonusData } from "@/data/bonusData";
import Flag from "@/components/mundial/Flag";

const posColors = [
  { bg: "rgba(67,209,122,.22)", color: "var(--green)" },
  { bg: "rgba(92,200,255,.20)", color: "var(--blue)" },
  { bg: "rgba(245,197,66,.18)", color: "var(--gold)" },
  { bg: "rgba(255,255,255,.06)", color: "var(--muted-color)" },
];

// Shows the user's predicted finishing order for a given group
export default function MyGroupOrderCard({ groupLabel, identity }) {
  const ranking = identity ? participantBonusData[identity]?.groupRankings?.[groupLabel] : null;
  if (!ranking) return null;

  return (
    <div className="rounded-[12px] p-3 border flex flex-col gap-2"
         style={{ background: "rgba(0,0,0,.2)", borderColor: "var(--border-color)" }}>
      {ranking.map((team, idx) => {
        const pc = posColors[idx] || posColors[3];
        return (
          <div key={idx} className="flex items-center gap-3 py-1.5 px-2 rounded-[10px]"
               style={{ background: pc.bg }}>
            <span className="font-mono font-bold text-[13px] w-6 h-6 leading-6 text-center rounded"
                  style={{ background: "rgba(0,0,0,.2)", color: pc.color }}>
              {idx + 1}
            </span>
            <Flag name={team} size={16} />
            <span className="font-semibold text-[12px]">{team}</span>
          </div>
        );
      })}
    </div>
  );
}