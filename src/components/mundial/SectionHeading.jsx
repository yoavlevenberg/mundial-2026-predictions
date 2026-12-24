export default function SectionHeading({ id, icon, children }) {
  return (
    <div id={id} className="flex items-center gap-3 mt-8 mb-5 relative" style={{ scrollMarginTop: 12 }}>
      <div className="flex-none w-11 h-11 flex items-center justify-center rounded-[12px] relative"
           style={{
             background: "rgba(0,120,255,.12)",
             border: "2px solid rgba(0,160,255,.45)",
             boxShadow: "0 0 20px rgba(0,120,255,.25)",
             fontSize: 22,
           }}>
        {icon}
      </div>

      <h2 className="font-black text-[20px] flex-1 leading-tight" style={{ color: "#EAF4FF" }}>{children}</h2>

      <div className="flex-1 h-px" style={{
        background: "linear-gradient(to left, transparent, rgba(0,120,255,.4))",
        maxWidth: 120,
      }} />
    </div>
  );
}