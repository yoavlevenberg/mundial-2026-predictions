const navItems = [
  { id: "sec-matches", icon: "⚽", title: "משחקים", sub: "התפלגות תוצאות לכל משחק", accent: "var(--green)" },
  { id: "sec-groups", icon: "🏆", title: "בתים", sub: "הסידור הנפוץ של כל בית", accent: "var(--gold)" },
  { id: "sec-scorers", icon: "👟", title: "מלך השערים", sub: "בחירה 1 + בחירה 2", accent: "var(--gold)" },
  { id: "sec-myteams", icon: "⭐", title: "הנבחרת שלי", sub: "נבחרת 1 + נבחרת 2", accent: "var(--blue)" },
  { id: "sec-semi", icon: "🥇", title: "חצי הגמר", sub: "עולות לחצי + לגמר", accent: "var(--green)" },
  { id: "sec-board", icon: "🏅", title: "טבלת מובילים", sub: "הזינו תוצאות · ניקוד חי", accent: "var(--gold)" },
];

export default function NavGrid() {
  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <nav className="grid grid-cols-3 md:grid-cols-6 gap-2.5 md:gap-3 my-5">
      {navItems.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => scrollTo(item.id)}
          className="flex flex-col gap-1 text-right p-3 rounded-[14px] border backdrop-blur-lg
            transition-transform duration-100 active:scale-[.97] md:hover:-translate-y-0.5 select-none"
          style={{
            background: "var(--panel)",
            borderColor: "var(--border-color)",
            borderTop: `2px solid ${item.accent}`,
            boxShadow: "0 4px 18px rgba(0,0,0,.18)",
          }}
        >
          <span className="flex items-center gap-2 w-full">
            <span className="text-[19px] leading-none">{item.icon}</span>
            <span className="font-extrabold text-[15px]">{item.title}</span>
            <span className="mr-auto text-[15px]" style={{ color: item.accent }}>←</span>
          </span>
          <span className="text-[11px] text-[var(--muted-color)]">{item.sub}</span>
        </button>
      ))}
    </nav>
  );
}