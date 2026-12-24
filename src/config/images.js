// Every image the app uses, served from public/images.
const IMAGE_BASE = "./images";

const url = (file) => `${IMAGE_BASE}/${file}`;

export const IMAGES = {
  trophy: url("8e1e06fa0.jpg"),
  badge: url("f0e6800a4.jpg"),
  stadium: url("0808bb93f.jpg"),
  identityStadium: url("a5691fc03.jpg"),
  identityPattern: url("e6d2fe258.jpg"),
};

// Fan avatar image per national team.
export const AVATAR_FILES = {
  "ספרד": "fad4ab454.jpg",
  "צרפת": "0cb503f1a.jpg",
  "פורטוגל": "1d2606d26.jpg",
  "אנגליה": "4094c5955.jpg",
  "ברזיל": "d7738aace.jpg",
  "ארגנטינה": "02bd5e91d.jpg",
  "הולנד": "2ad23948b.jpg",
  "נורווגיה": "0c1e2b4bb.jpg",
  "קנדה": "f23f2c765.jpg",
  "בלגיה": "689c290ca.jpg",
  "אורוגוואי": "4eec0a445.jpg",
  'ארה"ב': "c7f15af6a.jpg",
  "מרוקו": "3878ae5d9.jpg",
  "יפן": "a4591ed70.jpg",
  "אקוודור": "17cfc42e3.jpg",
};
export const avatarUrl = (team) => (AVATAR_FILES[team] ? url(AVATAR_FILES[team]) : null);
