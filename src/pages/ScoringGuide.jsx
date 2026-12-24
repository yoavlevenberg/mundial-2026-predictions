import { useNavigate } from "react-router-dom";

export default function ScoringGuide() {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen py-8 px-4" dir="rtl">
      <div className="max-w-2xl mx-auto flex flex-col gap-5">

        {/* Back button */}
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 self-start text-[13px] font-bold px-3 py-1.5 rounded-[10px] border transition-opacity hover:opacity-80"
          style={{ background: "rgba(255,255,255,.06)", borderColor: "var(--border-color)", color: "var(--muted-color)" }}>
          ← חזור
        </button>

        {/* Header */}
        <div className="text-center mb-2">
          <div className="text-4xl mb-2">📋</div>
          <h1 className="font-heading font-black text-2xl" style={{ color: "var(--gold)" }}>
            מדריך הניקוד המלא
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--muted-color)" }}>
            כל מה שצריך לדעת על חישוב הנקודות ושובר השוויון
          </p>
        </div>

        {/* Match Points */}
        <Section icon="⚽" title="נקודות למשחק">
          <p className="text-sm mb-4" style={{ color: "var(--muted-color)" }}>
            על כל משחק בשלב הבתים (72 משחקים סה״כ) ניתן לצבור נקודות לפי הדיוק של הניחוש:
          </p>
          <div className="flex flex-col gap-2">
            <ScoreRow pts="4" color="#f5c542" label="ניחוש מדויק — סה״כ 4 שערים ומעלה" example='למשל: ניחשת 2-2, יצא 2-2 (4 שערים)' />
            <ScoreRow pts="3" color="#43d17a" label="ניחוש מדויק — סה״כ פחות מ-4 שערים" example='למשל: ניחשת 1-0, יצא 1-0 (1 שער)' />
            <ScoreRow pts="2" color="#5cc8ff" label="כיוון נכון — ניחשת מי ינצח / תיקו נכון" example='ניחשת 2-1, יצא 3-1 — כיוון נכון' />
            <ScoreRow pts="0" color="#ff6b5e" label="כיוון שגוי — ניחשת הפוך" example='ניחשת 2-0, יצא 0-1' />
          </div>
        </Section>

        {/* Bonus Points */}
        <Section icon="🏆" title="נקודות בונוס — שלבים מתקדמים">
          <div className="flex flex-col gap-4">

            <BonusBlock title="בתים — סיווג קבוצות" color="#f5c542">
              <BonusLine label="+2 נק׳" desc="על כל קבוצה שניחשת שתעפיל (מקום 1 או 2 בבית)" />
              <BonusLine label="+1 נק׳" desc="על כל קבוצה שניחשת במיקום המדויק בבית (1, 2, 3, 4)" />
            </BonusBlock>

            <BonusBlock title="מקום שלישי — 8 הנוסעות" color="#5cc8ff">
              <BonusLine label="+2 נק׳" desc="על כל קבוצה שניחשת כמאחת מ-8 הקבוצות שתעפילנה כמקום שלישי" />
            </BonusBlock>

            <BonusBlock title="חצי גמר" color="#b39ddb">
              <BonusLine label="+1 נק׳" desc="על כל קבוצה שניחשת כחצי-גמרנית (מקסימום 4 קבוצות)" />
            </BonusBlock>

            <BonusBlock title="גמר וזוכה" color="#f5c542">
              <BonusLine label="+2 נק׳" desc="על כל קבוצה שניחשת כגמרנית (2 קבוצות)" />
              <BonusLine label="מיקומים" desc="נקודות נוספות בהתאם למיקום הסופי × מכפיל הנבחרת" />
            </BonusBlock>

            <BonusBlock title="הנבחרת שלי — 2 נבחרות אישיות" color="#43d17a">
              <p className="text-xs mb-2" style={{ color: "var(--muted-color)" }}>
                כל משתתף בחר 2 נבחרות. כמה נקודות בסיס לפי מיקום סופי × מכפיל לפי דרגת הנבחרת:
              </p>
              <div className="grid grid-cols-2 gap-2 mb-2">
                <MiniTable title="נקודות בסיס">
                  <MiniRow label="אלוף" value="8" />
                  <MiniRow label="סגן אלוף" value="6" />
                  <MiniRow label="מקום 3" value="4" />
                  <MiniRow label="מקום 4" value="2" />
                </MiniTable>
                <MiniTable title="מכפיל לפי דרגה">
                  <MiniRow label="דרגה A (ספרד, ברזיל...)" value="×1" />
                  <MiniRow label="דרגה B (הולנד, מרוקו...)" value="×2" />
                  <MiniRow label="דרגה C (אחרות)" value="×3" />
                </MiniTable>
              </div>
              <p className="text-xs" style={{ color: "var(--muted-color)" }}>
                דוגמה: ניחשת ש<b>מרוקו</b> (דרגה B) תזכה — 8 × 2 = <b>16 נק׳</b>
              </p>
            </BonusBlock>

            <BonusBlock title="מלך השערים — 2 שחקנים" color="#ffb74d">
              <BonusLine label="רשימה סגורה" desc="1 נק׳ לכל שער שהשחקן בחרת קבע (מ-9 שחקנים שנבחרו מראש: אמבפה, קיין, מסי, האלנד, לאמין יאמאל, רונאלדו, דמבלה, לאוטרו, ויניסיוס)" />
              <BonusLine label="מחוץ לרשימה" desc="2 נק׳ לכל שער (שחקן שלא ברשימה = סיכון גבוה, תגמול גבוה)" />
              <BonusLine label="בונוס מלך שערים" desc="+3 נק׳ ברשימה / +5 מחוצה לה, אם השחקן הסיים כמלך שערים" />
            </BonusBlock>

          </div>
        </Section>

        {/* Tiebreaker */}
        <Section icon="⚖️" title="שובר שוויון — סדר קדימויות">
          <p className="text-sm mb-4" style={{ color: "var(--muted-color)" }}>
            במקרה של שוויון בנקודות הכולל, ההחלטה נקבעת לפי הסדר הבא:
          </p>
          <div className="flex flex-col gap-2">
            <TiebreakerRow rank={1} label="אחוז הצלחה" desc="כיוון נכון (2+ נק׳) חלקי משחקים שהוכרעו" />
            <TiebreakerRow rank={2} label="נקודות בתים + עולות" desc="נקודות שנצברו מסיווג קבוצות ומ-8 מקומות שלישיות" />
            <TiebreakerRow rank={3} label="נקודות הנבחרת שלי" desc="ביצועי 2 הנבחרות האישיות שנבחרו" />
            <TiebreakerRow rank={4} label="נקודות מלך השערים" desc="סה״כ שערים × מכפיל של השחקן שנבחר" />
            <TiebreakerRow rank={5} label='כמות "בולים"' desc="מספר ניחושים מדויקים (3 או 4 נק׳ למשחק)" />
            <TiebreakerRow rank={6} label="שוויון מוחלט" desc="שניהם חולקים את המיקום — ניצחון משותף" />
          </div>
        </Section>

        {/* Quick tip */}
        <div className="rounded-[14px] p-4 text-sm"
             style={{ background: "rgba(245,197,66,.08)", border: "1px solid rgba(245,197,66,.25)" }}>
          <div className="font-bold mb-1" style={{ color: "var(--gold)" }}>💡 טיפ אסטרטגי</div>
          <p style={{ color: "var(--txt)" }}>
            הניחוש המדויק שווה הכי הרבה (3-4 נק׳), אבל כיוון נכון (2 נק׳) הוא יציב יותר.
            בשלבי הבונוס — נבחרת מפתיעה מדרגה C שתגיע לגמר שווה פי 3 מנבחרת מועדפת!
          </p>
        </div>

      </div>
    </div>
  );
}

// ---- Sub-components ----

function Section({ icon, title, children }) {
  return (
    <div className="rounded-[16px] p-5"
         style={{ background: "var(--panel)", border: "1px solid var(--border-color)" }}>
      <div className="flex items-center gap-2 mb-4">
        <span className="text-xl">{icon}</span>
        <h2 className="font-bold text-[16px]" style={{ color: "var(--txt)" }}>{title}</h2>
      </div>
      {children}
    </div>
  );
}

function ScoreRow({ pts, color, label, example }) {
  return (
    <div className="flex items-start gap-3 rounded-[10px] p-3"
         style={{ background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.07)" }}>
      <span className="font-mono font-black text-[22px] w-8 text-center flex-none leading-tight" style={{ color }}>
        {pts}
      </span>
      <div>
        <div className="font-semibold text-sm" style={{ color: "var(--txt)" }}>{label}</div>
        <div className="text-[11px] mt-0.5" style={{ color: "var(--muted-color)" }}>{example}</div>
      </div>
    </div>
  );
}

function BonusBlock({ title, color, children }) {
  return (
    <div className="rounded-[10px] p-3"
         style={{ background: "rgba(255,255,255,.03)", border: `1px solid ${color}33` }}>
      <div className="font-bold text-[13px] mb-2" style={{ color }}>{title}</div>
      {children}
    </div>
  );
}

function BonusLine({ label, desc }) {
  return (
    <div className="flex items-start gap-2 text-sm py-0.5">
      <span className="font-mono font-bold text-[12px] flex-none mt-0.5 w-28" style={{ color: "var(--gold)" }}>{label}</span>
      <span style={{ color: "var(--txt)" }}>{desc}</span>
    </div>
  );
}

function MiniTable({ title, children }) {
  return (
    <div className="rounded-[8px] overflow-hidden"
         style={{ border: "1px solid rgba(255,255,255,.08)" }}>
      <div className="px-2 py-1 text-[10px] font-bold"
           style={{ background: "rgba(255,255,255,.06)", color: "var(--muted-color)" }}>{title}</div>
      <div className="px-2 py-1">{children}</div>
    </div>
  );
}

function MiniRow({ label, value }) {
  return (
    <div className="flex justify-between text-[11px] py-0.5">
      <span style={{ color: "var(--muted-color)" }}>{label}</span>
      <span className="font-mono font-bold" style={{ color: "var(--gold)" }}>{value}</span>
    </div>
  );
}

function TiebreakerRow({ rank, label, desc }) {
  const rankColors = { 1: "#f5c542", 2: "#43d17a", 3: "#5cc8ff", 4: "#b39ddb", 5: "#ffb74d", 6: "#80cbc4" };
  const color = rankColors[rank] || "var(--muted-color)";
  return (
    <div className="flex items-start gap-3 rounded-[10px] p-3"
         style={{ background: "rgba(255,255,255,.03)", border: "1px solid rgba(255,255,255,.07)" }}>
      <span className="font-mono font-black text-[16px] w-6 text-center flex-none mt-0.5" style={{ color }}>
        {rank}
      </span>
      <div>
        <div className="font-bold text-sm" style={{ color: "var(--txt)" }}>{label}</div>
        <div className="text-[11px] mt-0.5" style={{ color: "var(--muted-color)" }}>{desc}</div>
      </div>
    </div>
  );
}