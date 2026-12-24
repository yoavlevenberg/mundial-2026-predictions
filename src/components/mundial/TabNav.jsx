import { useState } from "react";

const tabs = [
  { id: "home",    icon: "🏡", label: "בית" },
  { id: "matches", icon: "⚽", label: "משחקים" },
  { id: "groups",  icon: "📋", label: "בתים" },
  { id: "knockout",icon: "⚡", label: "נוקאוט" },
  { id: "myteams", icon: "📈", label: "סטטיסטיקות" },
  { id: "board",   icon: "🥇", label: "מובילים" },
  { id: "mypreds", icon: "🎯", label: "הניחושים" },
  { id: "whatif",  icon: "🔮", label: "מה אם" },
  { id: "admin",   icon: "🔧", label: "ניהול (דמו)" },
];

function DesktopNav({ activeTab, onTabChange, tabs }) {
  return (
    <nav className="hidden md:grid gap-2 my-5" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onTabChange(tab.id)}
            className="flex flex-col items-center gap-1.5 text-center py-3.5 px-2 rounded-[14px] transition-all duration-200 active:scale-[.96] select-none relative overflow-hidden"
            style={{
              background: isActive
                ? "rgba(0,61,165,.22)"
                : "rgba(255,255,255,.04)",
              border: isActive
                ? "1.5px solid rgba(0,150,255,.7)"
                : "1px solid rgba(255,255,255,.1)",
              boxShadow: isActive
                ? "0 0 24px rgba(0,80,200,.35), inset 0 1px 0 rgba(0,150,255,.2)"
                : "0 2px 8px rgba(0,0,0,.2)",
              backdropFilter: "blur(8px)",
            }}
          >
            {isActive && (
              <div className="absolute bottom-0 left-0 right-0 h-[2.5px]"
                   style={{ background: "linear-gradient(90deg, transparent, #C8102E, #003DA5, #C8102E, transparent)" }} />
            )}
            <span className="text-[24px] leading-none relative z-10"
                  style={{ filter: isActive ? "drop-shadow(0 0 10px rgba(0,180,255,.9))" : "drop-shadow(0 1px 3px rgba(0,0,0,.5))" }}>
              {tab.icon}
            </span>
            <span className="font-bold text-[12px] leading-tight relative z-10"
                  style={{ color: isActive ? "#E8C46A" : "rgba(255,255,255,.55)", textShadow: isActive ? "0 0 10px rgba(201,168,76,.6)" : "none" }}>
              {tab.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

function MobileBottomBar({ activeTab, onTabChange, tabs }) {
  const [showMore, setShowMore] = useState(false);
  const PRIMARY_IDS = ["home", "matches", "board", "mypreds"];
  const primary = PRIMARY_IDS.map((id) => tabs.find((t) => t.id === id)).filter(Boolean);
  const moreTabs = tabs.filter((t) => !PRIMARY_IDS.includes(t.id));
  const moreActive = moreTabs.some((t) => t.id === activeTab);
  const barTabs = [...primary, { id: "__more", icon: "⋯", label: "עוד" }];

  const handleTap = (id) => {
    if (id === "__more") { setShowMore((v) => !v); return; }
    setShowMore(false);
    onTabChange(id);
  };

  return (
    <>
      {showMore && (
        <div className="md:hidden fixed inset-0 z-40" style={{ background: "rgba(0,0,0,.45)" }} onClick={() => setShowMore(false)} />
      )}
      {showMore && (
        <div
          className="md:hidden fixed left-3 right-3 z-50 rounded-[16px] p-2 grid grid-cols-2 gap-1.5"
          style={{
            bottom: "calc(64px + env(safe-area-inset-bottom, 0px))",
            background: "rgba(4,10,28,.98)",
            border: "1px solid rgba(0,80,200,.35)",
            boxShadow: "0 -8px 40px rgba(0,0,0,.5)",
            backdropFilter: "blur(20px)",
          }}
        >
          {moreTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleTap(t.id)}
              className="flex items-center gap-2.5 rounded-[12px] px-3 py-3 active:scale-95 transition-all"
              style={{
                background: activeTab === t.id ? "rgba(245,197,66,.12)" : "rgba(255,255,255,.04)",
                border: `1px solid ${activeTab === t.id ? "rgba(245,197,66,.4)" : "rgba(255,255,255,.06)"}`,
              }}
            >
              <span className="text-[20px]">{t.icon}</span>
              <span className="text-[12px] font-bold" style={{ color: activeTab === t.id ? "#E8C46A" : "rgba(255,255,255,.75)" }}>{t.label}</span>
            </button>
          ))}
        </div>
      )}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 flex items-stretch"
        style={{
          background: "rgba(2,6,20,.97)",
          backdropFilter: "blur(20px)",
          borderTop: "1px solid rgba(0,80,200,.3)",
          boxShadow: "0 -4px 30px rgba(0,61,165,.12), 0 -1px 0 rgba(200,16,46,.2)",
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
        }}
      >
        {barTabs.map((tab) => {
          const isActive = tab.id === "__more" ? (moreActive || showMore) : activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTap(tab.id)}
              className="flex-1 flex flex-col items-center justify-center py-2.5 gap-0.5 relative transition-all duration-150 active:scale-95 select-none"
              style={{ minWidth: 0 }}
            >
              {isActive && (
                <div className="absolute top-0 left-1 right-1 h-[2.5px] rounded-full"
                     style={{ background: "linear-gradient(90deg, #C8102E, #003DA5)", boxShadow: "0 0 12px rgba(0,120,255,.9)" }} />
              )}
              <span
                className="text-[22px] leading-none"
                style={{ filter: isActive ? "drop-shadow(0 0 8px rgba(0,180,255,1))" : "drop-shadow(0 1px 2px rgba(0,0,0,.6))" }}
              >
                {tab.icon}
              </span>
              <span
                className="font-bold leading-tight"
                style={{
                  fontSize: 10,
                  color: isActive ? "#E8C46A" : "rgba(255,255,255,.5)",
                  textShadow: isActive ? "0 0 8px rgba(201,168,76,.7)" : "none",
                }}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
}

export default function TabNav({ activeTab, onTabChange, showAdmin }) {
  const visibleTabs = tabs.filter((t) => t.id !== "admin" || showAdmin);
  return (
    <>
      <DesktopNav activeTab={activeTab} onTabChange={onTabChange} tabs={visibleTabs} />
      <MobileBottomBar activeTab={activeTab} onTabChange={onTabChange} tabs={visibleTabs} />
    </>
  );
}