// Ironclad Arena: World Fighter — local persistence. Everything lives in this
// browser's localStorage and is wrapped in try/catch, so private windows and
// disabled storage never break the game: settings and records then last the
// visit only.

import { KEYS } from './config.js';

function read(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null || raw === undefined) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be off: the value then lasts this visit only.
  }
}

export const DEFAULT_SETTINGS = {
  language: 'en',
  rounds: 3,
  timer: 60,
  difficulty: 'normal',
  bgmVolume: 0.5,
  sfxVolume: 0.7,
  muted: false,
};

export function loadSettings() {
  const saved = read(KEYS.settings, null);
  if (saved === null || typeof saved !== 'object') return { ...DEFAULT_SETTINGS };
  return { ...DEFAULT_SETTINGS, ...saved };
}

export function saveSettings(settings) {
  write(KEYS.settings, settings);
}

export function loadBest() {
  const value = read(KEYS.best, 0);
  return typeof value === 'number' && value > 0 ? value : 0;
}

export function saveBest(value) {
  write(KEYS.best, value);
}

/** Arcade leaderboard: up to 8 entries, {name, score, grade, fighter, date}. */
export function loadLeaderboard() {
  const list = read(KEYS.leaderboard, []);
  return Array.isArray(list) ? list.slice(0, 8) : [];
}

export function addLeaderboardEntry(entry) {
  const list = loadLeaderboard();
  list.push(entry);
  list.sort((a, b) => b.score - a.score);
  const kept = list.slice(0, 8);
  write(KEYS.leaderboard, kept);
  return kept.indexOf(entry);
}

export function loadClears() {
  const list = read(KEYS.clears, []);
  return Array.isArray(list) ? list : [];
}

export function addClear(fighterId) {
  const list = loadClears();
  if (list.indexOf(fighterId) === -1) {
    list.push(fighterId);
    write(KEYS.clears, list);
  }
  return list;
}

export function isBossUnlocked() {
  return read(KEYS.boss, false) === true;
}

export function setBossUnlocked(value) {
  write(KEYS.boss, value === true);
}
