// Local, offline data layer: no server.
// Same call shape: db.entities.X.list / filter / get / create / update / delete / subscribe.
// Data = frozen seed JSON (src/data/seed) + optional edits kept in localStorage.
import matchResults from "@/data/seed/matchResults.json";
import knockoutMatches from "@/data/seed/knockoutMatches.json";
import knockoutPredictions from "@/data/seed/knockoutPredictions.json";
import goalScorers from "@/data/seed/goalScorers.json";
import bonusData from "@/data/seed/bonusData.json";

const SEEDS = {
  MatchResult: matchResults,
  KnockoutMatch: knockoutMatches,
  KnockoutPrediction: knockoutPredictions,
  GoalScorer: goalScorers,
  BonusData: bonusData,
};

// Bump SEED_VERSION whenever the files in src/data/seed change: stored edits made on top of an
// older seed are then dropped instead of hiding the new data.
export const SEED_VERSION = 5;
const LS_FAMILY = "mundial_demo_v";
const LS_PREFIX = LS_FAMILY + SEED_VERSION + "_";
const listeners = {};
const memory = {};
let seq = 0;

const clone = (x) => JSON.parse(JSON.stringify(x));

let purged = false;
function purgeStaleVersions() {
  if (purged) return;
  purged = true;
  try {
    Object.keys(localStorage).forEach((k) => {
      if (k.startsWith(LS_FAMILY) && !k.startsWith(LS_PREFIX)) localStorage.removeItem(k);
    });
  } catch { /* ignore */ }
}

function load(name) {
  if (memory[name]) return memory[name];
  purgeStaleVersions();
  let rows = null;
  try {
    const raw = localStorage.getItem(LS_PREFIX + name);
    if (raw) rows = JSON.parse(raw);
  } catch { /* ignore */ }
  // a stored value that is not an array (corrupt / foreign) falls back to the seed
  if (!Array.isArray(rows)) rows = null;
  memory[name] = rows || clone(SEEDS[name] || []);
  return memory[name];
}

function persist(name) {
  try { localStorage.setItem(LS_PREFIX + name, JSON.stringify(memory[name])); } catch { /* ignore */ }
}

function emit(name, type, id, data) {
  (listeners[name] || []).slice().forEach((cb) => {
    try { cb({ type, id, data }); } catch { /* ignore */ }
  });
}

function sortRows(rows, sort) {
  if (!sort || typeof sort !== "string") return rows;
  const desc = sort.startsWith("-");
  const key = sort.replace(/^[-+]/, "");
  return rows.slice().sort((a, b) => {
    const x = a[key], y = b[key];
    if (x === y) return 0;
    if (x == null) return 1;
    if (y == null) return -1;
    return (x < y ? -1 : 1) * (desc ? -1 : 1);
  });
}

function makeEntity(name) {
  const rows = () => load(name);
  const finish = (arr, sort, limit) => {
    const out = sortRows(arr, sort);
    return clone(limit ? out.slice(0, limit) : out);
  };
  return {
    async list(sort, limit) { return finish(rows(), sort, limit); },
    async filter(query = {}, sort, limit) {
      const arr = rows().filter((r) => Object.entries(query).every(([k, v]) => r[k] === v));
      return finish(arr, sort, limit);
    },
    async get(id) {
      const r = rows().find((x) => x.id === id);
      if (!r) throw new Error(`${name} ${id} not found`);
      return clone(r);
    },
    async create(data) {
      const now = new Date().toISOString();
      const rec = { ...clone(data), id: `local_${name}_${Date.now()}_${++seq}`, created_date: now, updated_date: now };
      rows().push(rec);
      persist(name);
      emit(name, "create", rec.id, clone(rec));
      return clone(rec);
    },
    async update(id, patch) {
      const r = rows().find((x) => x.id === id);
      if (!r) throw new Error(`${name} ${id} not found`);
      Object.assign(r, clone(patch), { updated_date: new Date().toISOString() });
      persist(name);
      emit(name, "update", id, clone(r));
      return clone(r);
    },
    async delete(id) {
      const arr = rows();
      const i = arr.findIndex((x) => x.id === id);
      if (i >= 0) arr.splice(i, 1);
      persist(name);
      emit(name, "delete", id, null);
      return { success: true };
    },
    subscribe(cb) {
      (listeners[name] = listeners[name] || []).push(cb);
      return () => { listeners[name] = (listeners[name] || []).filter((f) => f !== cb); };
    },
  };
}

export const db = {
  entities: Object.fromEntries(Object.keys(SEEDS).map((n) => [n, makeEntity(n)])),
};

export function hasLocalEdits() {
  try { return Object.keys(SEEDS).some((n) => localStorage.getItem(LS_PREFIX + n) !== null); } catch { return false; }
}

// Drops every local edit and returns to the frozen seed data.
export function resetDemoData() {
  Object.keys(SEEDS).forEach((n) => {
    try { localStorage.removeItem(LS_PREFIX + n); } catch { /* ignore */ }
    delete memory[n];
    emit(n, "reset", null, null);
  });
}
