import Flag from "@/components/mundial/Flag";

const colorMap = {
  gold: { accent: "var(--gold)" },
  green: { accent: "var(--green)" },
  blue: { accent: "var(--blue)" },
};

export default function RankingBlock({ title, subtitle, color, items, showFlags = false }) {
  const c = colorMap[color] || colorMap.gold;
  return (
    <div
      className="rounded-[14px] p-4 backdrop-blur-lg border"
      style={{
        background: "var(--panel)",
        borderColor: "var(--border-color)",
        boxShadow: "0 4px 18px rgba(0,0,0,.16)",
      }}
    >
      <div className="flex items-baseline justify-between mb-3 pb-2.5" style={{ borderBottom: "1px solid var(--border-color)" }}>
        <span className="font-extrabold text-base" style={{ color: c.accent }}>{title}</span>
        <span className="text-[11px] text-[var(--muted-color)] font-mono">{subtitle}</span>
      </div>
      {items.map((item, i) => (
        <div
          key={item.name + i}
          className="grid items-center gap-2.5 py-1.5"
          style={{
            gridTemplateColumns: "22px 1fr auto auto",
            borderTop: i > 0 ? "1px solid var(--line)" : "none",
          }}
        >
          <span className="font-mono font-bold text-[12px] text-center" style={{ color: i < 3 ? c.accent : "var(--muted-color)" }}>
            {i + 1}
          </span>
          <span className="font-medium text-[14px] flex items-center gap-1.5">
            {showFlags && <Flag name={item.name} size={16} />}{item.name}
          </span>
          <span className="font-mono font-bold text-[15px]" style={{ color: c.accent }}>{item.count}</span>
          <span className="font-mono text-xs text-[var(--muted-color)] min-w-[38px] text-left">{item.pct}</span>
        </div>
      ))}
    </div>
  );
}