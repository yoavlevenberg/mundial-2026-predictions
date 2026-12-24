import Flag from "@/components/mundial/Flag";

const strengthColor = { strong: "var(--green)", mid: "var(--gold)", weak: "var(--red)" };
const posClasses = {
  1: { bg: "rgba(67,209,122,.22)", color: "var(--green)" },
  2: { bg: "rgba(92,200,255,.20)", color: "var(--blue)" },
  3: { bg: "rgba(245,197,66,.18)", color: "var(--gold)" },
  4: { bg: "rgba(255,255,255,.06)", color: "var(--muted-color)" },
};

export default function GroupBlock({ group }) {
  return (
    <div
      className="rounded-[14px] p-3 px-3.5 backdrop-blur-lg border"
      style={{
        background: "var(--panel)",
        borderColor: "var(--border-color)",
        borderTop: `3px solid ${strengthColor[group.strength] || "var(--border-color)"}`,
        boxShadow: "0 4px 18px rgba(0,0,0,.16)",
      }}
    >
      <div className="flex items-baseline justify-between mb-2.5 pb-2.5" style={{ borderBottom: "1px solid var(--border-color)" }}>
        <span className="font-black text-base">{group.label}</span>
        <span className="font-mono text-[11.5px] text-[var(--muted-color)]">
          {group.consensus.filled}<span className="opacity-50">/{group.consensus.total}</span>
        </span>
      </div>
      {group.teams.map((team) => {
        const pc = posClasses[team.pos];
        return (
          <div key={team.name} className="flex items-center gap-2.5 py-1.5" style={{ borderTop: team.pos > 1 ? "1px solid var(--line)" : "none" }}>
            <span
              className="font-mono font-bold text-[13px] w-[22px] h-[22px] leading-[22px] text-center rounded-md flex-none"
              style={{ background: pc.bg, color: pc.color }}
            >
              {team.pos}
            </span>
            <span className="font-medium text-[14.5px] flex items-center gap-1.5"><Flag name={team.name} size={16} /> {team.name}</span>
          </div>
        );
      })}
    </div>
  );
}