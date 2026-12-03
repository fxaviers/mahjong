(function (global) {
  'use strict';

  const Mahjong = (global.Mahjong = global.Mahjong || {});

/**
 * Persistência local segura (localStorage) com prefixo `mahjong_v1_`.
 * Todos os acessos usam try/catch para funcionar em modo privado ou sem armazenamento.
 */

const PREFIX = 'mahjong_v1_';

const KEYS = {
  settings: `${PREFIX}settings`,
  records: `${PREFIX}records`,
  savedGame: `${PREFIX}saved_game`,
};

const VALID_THEMES = new Set(['jade', 'wood', 'night']);
const VALID_TRACKS = new Set(['lotus', 'bamboo', 'moon']);

const DEFAULT_SETTINGS = Object.freeze({
  theme: 'jade',
  musicEnabled: true,
  musicVolume: 0.35,
  musicTrack: 'lotus',
  sfxEnabled: true,
  sfxVolume: 0.6,
  highlightFree: true,
  showIndices: true,
});

function getStorage() {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function readJson(key) {
  const store = getStorage();
  if (!store) return null;
  try {
    const raw = store.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeJson(key, value) {
  const store = getStorage();
  if (!store) return false;
  try {
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function removeKey(key) {
  const store = getStorage();
  if (!store) return false;
  try {
    store.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

function clampUnit(value, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(1, Math.max(0, num));
}

function sanitizeSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    theme: VALID_THEMES.has(src.theme) ? src.theme : DEFAULT_SETTINGS.theme,
    musicEnabled: typeof src.musicEnabled === 'boolean' ? src.musicEnabled : DEFAULT_SETTINGS.musicEnabled,
    musicVolume: clampUnit(src.musicVolume, DEFAULT_SETTINGS.musicVolume),
    musicTrack: VALID_TRACKS.has(src.musicTrack) ? src.musicTrack : DEFAULT_SETTINGS.musicTrack,
    sfxEnabled: typeof src.sfxEnabled === 'boolean' ? src.sfxEnabled : DEFAULT_SETTINGS.sfxEnabled,
    sfxVolume: clampUnit(src.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
    highlightFree: typeof src.highlightFree === 'boolean' ? src.highlightFree : DEFAULT_SETTINGS.highlightFree,
    showIndices: typeof src.showIndices === 'boolean' ? src.showIndices : DEFAULT_SETTINGS.showIndices,
  };
}

/**
 * Carrega as preferências do jogador mescladas com `DEFAULT_SETTINGS`.
 */
function loadSettings() {
  const stored = readJson(KEYS.settings);
  return sanitizeSettings(stored);
}

/**
 * Atualiza parcialmente e salva as preferências do jogador.
 * @param {Partial<typeof DEFAULT_SETTINGS>} partial
 */
function saveSettings(partial) {
  const current = loadSettings();
  const next = sanitizeSettings({
    ...current,
    ...(partial && typeof partial === 'object' ? partial : {}),
  });
  writeJson(KEYS.settings, next);
  return next;
}

/**
 * Carrega os recordes salvos por tabuleiro.
 * @returns {Record<string, { wins: number, bestTimeSec: number | null, bestHints: number | null, lastPlayedAt: number }>}
 */
function loadRecords() {
  const stored = readJson(KEYS.records);
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
    return {};
  }
  const clean = {};
  for (const [layoutId, entry] of Object.entries(stored)) {
    if (!entry || typeof entry !== 'object') continue;
    clean[layoutId] = {
      wins: Number.isFinite(entry.wins) && entry.wins >= 0 ? Math.floor(entry.wins) : 0,
      bestTimeSec: Number.isFinite(entry.bestTimeSec) && entry.bestTimeSec >= 0 ? Math.floor(entry.bestTimeSec) : null,
      bestHints: Number.isFinite(entry.bestHints) && entry.bestHints >= 0 ? Math.floor(entry.bestHints) : null,
      lastPlayedAt: Number.isFinite(entry.lastPlayedAt) ? entry.lastPlayedAt : 0,
    };
  }
  return clean;
}

/**
 * Registra uma vitória para o tabuleiro informado e atualiza o melhor tempo.
 * @param {string} layoutId
 * @param {number} elapsedSec
 * @param {number} hintsUsed
 */
function recordWin(layoutId, elapsedSec, hintsUsed = 0) {
  const records = loadRecords();
  const safeTime = Number.isFinite(elapsedSec) && elapsedSec >= 0 ? Math.floor(elapsedSec) : 0;
  const safeHints = Number.isFinite(hintsUsed) && hintsUsed >= 0 ? Math.floor(hintsUsed) : 0;
  const prev = records[layoutId] || {
    wins: 0,
    bestTimeSec: null,
    bestHints: null,
    lastPlayedAt: 0,
  };

  const isNewBest = prev.bestTimeSec === null || safeTime < prev.bestTimeSec;
  const bestTimeSec = isNewBest ? safeTime : prev.bestTimeSec;
  let bestHints = prev.bestHints;
  if (isNewBest || prev.bestHints === null || (safeTime === prev.bestTimeSec && safeHints < prev.bestHints)) {
    bestHints = safeHints;
  }

  const layoutRecord = {
    wins: prev.wins + 1,
    bestTimeSec,
    bestHints,
    lastPlayedAt: Date.now(),
  };

  records[layoutId] = layoutRecord;
  writeJson(KEYS.records, records);

  return {
    records,
    isNewBest,
    layoutRecord,
  };
}

/**
 * Carrega a partida salva anteriormente, se existir.
 */
function loadSavedGame() {
  const stored = readJson(KEYS.savedGame);
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
    return null;
  }
  return stored;
}

/**
 * Salva o estado serializado da partida em andamento.
 * @param {object | string | null} serialized
 */
function saveActiveGame(serialized) {
  if (!serialized) {
    return clearSavedGame();
  }
  if (typeof serialized === 'string') {
    const store = getStorage();
    if (!store) return false;
    try {
      store.setItem(KEYS.savedGame, serialized);
      return true;
    } catch {
      return false;
    }
  }
  return writeJson(KEYS.savedGame, serialized);
}

/**
 * Remove a partida salva.
 */
function clearSavedGame() {
  return removeKey(KEYS.savedGame);
}

  const api = {
    DEFAULT_SETTINGS,
    loadSettings,
    saveSettings,
    loadRecords,
    recordWin,
    loadSavedGame,
    saveActiveGame,
    clearSavedGame,
  };
  Mahjong.storage = api;
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
