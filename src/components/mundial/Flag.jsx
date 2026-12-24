// Country code mapping for flagcdn.com
const countryCodes = {
  "מקסיקו": "mx",
  "דרום אפריקה": "za",
  "דרום קוריאה": "kr",
  "צ'כיה": "cz",
  "קנדה": "ca",
  "בוסניה": "ba",
  'ארה"ב': "us",
  "פרגוואי": "py",
  "קטאר": "qa",
  "שווייץ": "ch",
  "ברזיל": "br",
  "מרוקו": "ma",
  "האיטי": "ht",
  "סקוטלנד": "gb-sct",
  "אוסטרליה": "au",
  "טורקיה": "tr",
  "גרמניה": "de",
  "קוראסאו": "cw",
  "הולנד": "nl",
  "יפן": "jp",
  "חוף השנהב": "ci",
  "אקוודור": "ec",
  "שוודיה": "se",
  "תוניסיה": "tn",
  "ספרד": "es",
  "קאבו ורדה": "cv",
  "בלגיה": "be",
  "מצרים": "eg",
  "ערב הסעודית": "sa",
  "אורוגוואי": "uy",
  "איראן": "ir",
  "ניו זילנד": "nz",
  "צרפת": "fr",
  "סנגל": "sn",
  "עיראק": "iq",
  "נורווגיה": "no",
  "ארגנטינה": "ar",
  "אלג'יריה": "dz",
  "אוסטריה": "at",
  "ירדן": "jo",
  "פורטוגל": "pt",
  "קונגו": "cd",
  "אנגליה": "gb-eng",
  "קרואטיה": "hr",
  "גאנה": "gh",
  "פנמה": "pa",
  "אוזבקיסטן": "uz",
  "קולומביה": "co",
};

export default function Flag({ name, size = 20 }) {
  const code = countryCodes[name];
  if (!code) return null;
  return (
    <img
      src={`https://flagcdn.com/w40/${code}.png`}
      alt={name}
      width={size}
      height={Math.round(size * 0.67)}
      style={{ display: "inline-block", borderRadius: 3, objectFit: "cover", flexShrink: 0 }}
    />
  );
}