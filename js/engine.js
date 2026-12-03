(function (global) {
  'use strict';

  const Mahjong = (global.Mahjong = global.Mahjong || {});
  const tilesData = Mahjong.tilesData || (typeof require === 'function' ? require('./tiles-data.js') : null);
  const layouts = Mahjong.layouts || (typeof require === 'function' ? require('./layouts.js') : null);
  const { buildTilePool, getTileType } = tilesData;
  const { DEFAULT_LAYOUT_ID, getLayoutById } = layouts;

/**
 * Motor principal de Mahjong Solitaire (script clássico, sem dependências externas).
 * Garante tabuleiros 100% solucionáveis por construção reversa (reverse-peeling).
 */

const COMBO_WINDOW_MS = 6000;
const MAX_PEEL_ATTEMPTS = 60;

/**
 * Verifica se uma peça está livre (nada acima, e pelo menos um lado esquerdo ou direito livre).
 * @param {{ uid?: string, gx: number, gy: number, z: number, removed?: boolean }} tile
 * @param {Array<{ uid?: string, gx: number, gy: number, z: number, removed?: boolean }>} activeTiles
 */
function isTileFree(tile, activeTiles) {
  if (!tile || tile.removed) return false;

  let blockedLeft = false;
  let blockedRight = false;

  for (let i = 0; i < activeTiles.length; i += 1) {
    const t = activeTiles[i];
    if (!t || t.removed) continue;
    if (tile.uid !== undefined && t.uid === tile.uid) continue;
    if (tile.uid === undefined && t === tile) continue;

    if (Math.abs(t.gy - tile.gy) >= 2) continue;

    if (t.z > tile.z) {
      if (Math.abs(t.gx - tile.gx) < 2) {
        return false;
      }
    } else if (t.z === tile.z) {
      if (t.gx < tile.gx && tile.gx - t.gx <= 2) {
        blockedLeft = true;
        if (blockedRight) return false;
      } else if (t.gx > tile.gx && t.gx - tile.gx <= 2) {
        blockedRight = true;
        if (blockedLeft) return false;
      }
    }
  }

  return !blockedLeft || !blockedRight;
}

/**
 * Verifica se duas peças formam um par combinável.
 */
function canMatch(a, b) {
  return Boolean(
    a &&
    b &&
    !a.removed &&
    !b.removed &&
    a.uid !== b.uid &&
    a.matchKey === b.matchKey
  );
}

/**
 * Retorna todos os pares disponíveis (livres e combináveis) no conjunto de peças ativas.
 * Cada item retornado é uma tupla `[tileA, tileB]`.
 */
function findAvailablePairs(activeTiles) {
  const active = activeTiles.filter((t) => t && !t.removed);
  const free = active.filter((t) => isTileFree(t, active));
  const pairs = [];

  for (let i = 0; i < free.length; i += 1) {
    for (let j = i + 1; j < free.length; j += 1) {
      if (canMatch(free[i], free[j])) {
        pairs.push([free[i], free[j]]);
      }
    }
  }

  return pairs;
}

/**
 * Seleciona a melhor dica `[tileA, tileB]`, priorizando camadas `z` mais altas
 * e pares que liberam o maior número de novas peças.
 */
function getHint(activeTiles) {
  const active = activeTiles.filter((t) => t && !t.removed);
  const pairs = findAvailablePairs(active);
  if (pairs.length === 0) return null;
  if (pairs.length === 1) return pairs[0];

  const initiallyFreeCount = active.reduce((acc, t) => acc + (isTileFree(t, active) ? 1 : 0), 0);

  let bestPair = pairs[0];
  let bestScore = -Infinity;

  for (const [a, b] of pairs) {
    const remaining = active.filter((t) => t.uid !== a.uid && t.uid !== b.uid);
    let freeAfter = 0;
    for (let i = 0; i < remaining.length; i += 1) {
      if (isTileFree(remaining[i], remaining)) {
        freeAfter += 1;
      }
    }
    const newlyFreed = Math.max(0, freeAfter - (initiallyFreeCount - 2));
    const hasFollowup = remaining.length === 0 || findAvailablePairs(remaining).length > 0;

    const maxZ = Math.max(a.z, b.z);
    const sumZ = a.z + b.z;
    const score =
      (hasFollowup ? 1000 : 0) +
      maxZ * 40 +
      sumZ * 20 +
      newlyFreed * 15;

    if (score > bestScore) {
      bestScore = score;
      bestPair = [a, b];
    }
  }

  return bestPair;
}

function shuffleInPlace(arr, rng = Math.random) {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function pairUpTileTypes(tileTypes) {
  const byKey = new Map();
  for (const type of tileTypes) {
    if (!byKey.has(type.matchKey)) {
      byKey.set(type.matchKey, []);
    }
    byKey.get(type.matchKey).push(type);
  }

  const typePairs = [];
  for (const group of byKey.values()) {
    const copy = shuffleInPlace([...group]);
    for (let i = 0; i + 1 < copy.length; i += 2) {
      typePairs.push([copy[i], copy[i + 1]]);
    }
  }

  return shuffleInPlace(typePairs);
}

function pickWeightedPositionPair(freeSlots, stepIndex, totalSteps, initialFreeSet) {
  // Nos dois primeiros passos, prefira posições já livres na abertura para garantir >= 2 pares iniciais
  let pool = freeSlots;
  if (stepIndex < 2) {
    const initialPool = freeSlots.filter((s) => initialFreeSet.has(s.slotId));
    if (initialPool.length >= 2) {
      pool = initialPool;
    }
  }

  // Perto do fim ou com camadas altas, favoreça camadas z maiores para evitar torres isoladas
  const weighted = [];
  for (const slot of pool) {
    const weight = 1 + slot.z * 2 + (totalSteps - stepIndex <= 6 ? slot.z * 3 : 0);
    for (let w = 0; w < weight; w += 1) {
      weighted.push(slot);
    }
  }

  const first = weighted[Math.floor(Math.random() * weighted.length)];
  const rest = pool.filter((s) => s.slotId !== first.slotId);
  if (rest.length === 0) return null;

  const weightedRest = [];
  for (const slot of rest) {
    const weight = 1 + slot.z * 2 + (totalSteps - stepIndex <= 6 ? slot.z * 3 : 0);
    for (let w = 0; w < weight; w += 1) {
      weightedRest.push(slot);
    }
  }

  const second = weightedRest[Math.floor(Math.random() * weightedRest.length)];
  return [first, second];
}

function tryRandomPeel(positions) {
  const slots = positions.map((p, idx) => ({
    slotId: idx,
    gx: p.gx,
    gy: p.gy,
    z: p.z,
    removed: false,
  }));

  const totalSteps = slots.length / 2;
  const initialFreeSet = new Set(
    slots.filter((s) => isTileFree(s, slots)).map((s) => s.slotId)
  );

  const peelOrder = [];

  for (let step = 0; step < totalSteps; step += 1) {
    const active = slots.filter((s) => !s.removed);
    const free = active.filter((s) => isTileFree(s, active));
    if (free.length < 2) return null;

    const chosen = pickWeightedPositionPair(free, step, totalSteps, initialFreeSet);
    if (!chosen) return null;

    chosen[0].removed = true;
    chosen[1].removed = true;
    peelOrder.push([chosen[0].slotId, chosen[1].slotId]);
  }

  return peelOrder;
}

function deterministicPeelFallback(positions) {
  const slots = positions.map((p, idx) => ({
    slotId: idx,
    gx: p.gx,
    gy: p.gy,
    z: p.z,
    removed: false,
  }));

  const totalSteps = slots.length / 2;
  let backtrackBudget = 2500;

  function dfs(peelOrder) {
    if (peelOrder.length === totalSteps) {
      return peelOrder;
    }
    if (backtrackBudget <= 0) return null;
    backtrackBudget -= 1;

    const active = slots.filter((s) => !s.removed);
    const free = active
      .filter((s) => isTileFree(s, active))
      .sort((a, b) => (b.z - a.z) || (a.gy - b.gy) || (a.gx - b.gx));

    if (free.length < 2) return null;

    const maxTry = Math.min(free.length, 6);
    for (let i = 0; i < maxTry; i += 1) {
      for (let j = i + 1; j < maxTry; j += 1) {
        const a = free[i];
        const b = free[j];
        a.removed = true;
        b.removed = true;
        peelOrder.push([a.slotId, b.slotId]);
        const solved = dfs(peelOrder);
        if (solved) return solved;
        peelOrder.pop();
        a.removed = false;
        b.removed = false;
      }
    }
    return null;
  }

  return dfs([]);
}

function peelPositions(positions) {
  if (positions.length === 0) return [];
  if (positions.length % 2 !== 0) return null;

  for (let attempt = 0; attempt < MAX_PEEL_ATTEMPTS; attempt += 1) {
    const peel = tryRandomPeel(positions);
    if (peel) return peel;
  }

  return deterministicPeelFallback(positions);
}

function buildTilesFromPeel(positions, peelOrder, typePairs) {
  const assignments = new Array(positions.length);
  for (let i = 0; i < peelOrder.length; i += 1) {
    const [slotA, slotB] = peelOrder[i];
    const [typeA, typeB] = typePairs[i];
    assignments[slotA] = typeA;
    assignments[slotB] = typeB;
  }

  return positions.map((pos, idx) => {
    const type = assignments[idx];
    return {
      uid: `tile-${idx}`,
      typeId: type.id,
      matchKey: type.matchKey,
      gx: pos.gx,
      gy: pos.gy,
      z: pos.z,
      removed: false,
    };
  });
}

/**
 * Cria uma nova partida 100% solucionável para o tabuleiro escolhido,
 * garantindo pelo menos 2 pares disponíveis logo na abertura.
 * @param {string} layoutId
 */
function createGame(layoutId = DEFAULT_LAYOUT_ID) {
  const layout = getLayoutById(layoutId);
  const positions = layout.tiles;
  const pool = buildTilePool(positions.length);

  let finalTiles = null;

  for (let attempt = 0; attempt < MAX_PEEL_ATTEMPTS; attempt += 1) {
    const peelOrder = tryRandomPeel(positions);
    if (!peelOrder) continue;

    const typePairs = pairUpTileTypes(pool);
    const candidateTiles = buildTilesFromPeel(positions, peelOrder, typePairs);
    if (findAvailablePairs(candidateTiles).length >= 2) {
      finalTiles = candidateTiles;
      break;
    }
  }

  if (!finalTiles) {
    const peelOrder = deterministicPeelFallback(positions);
    if (!peelOrder) {
      throw new Error(`Não foi possível construir um tabuleiro solucionável para "${layout.id}".`);
    }
    const typePairs = pairUpTileTypes(pool);
    finalTiles = buildTilesFromPeel(positions, peelOrder, typePairs);
  }

  return {
    version: 2,
    layoutId: layout.id,
    tiles: finalTiles,
    history: [],
    moves: 0,
    hintsUsed: 0,
    shufflesUsed: 0,
    combo: 0,
    maxCombo: 0,
    lastMatchAt: 0,
    elapsedSec: 0,
    startedAt: Date.now(),
    completed: false,
  };
}

/**
 * Aplica a combinação de duas peças livres e atualiza combo (janela de 6000ms).
 * @param {ReturnType<typeof createGame>} state
 * @param {string} uidA
 * @param {string} uidB
 * @param {number} nowMs
 */
function applyMatch(state, uidA, uidB, nowMs = Date.now()) {
  if (!state || state.completed) {
    return { ok: false, reason: 'completed', state };
  }

  const active = state.tiles.filter((t) => !t.removed);
  const tileA = active.find((t) => t.uid === uidA);
  const tileB = active.find((t) => t.uid === uidB);

  if (!tileA || !tileB) {
    return { ok: false, reason: 'not_found', state };
  }
  if (!canMatch(tileA, tileB)) {
    return { ok: false, reason: 'mismatch', state };
  }
  if (!isTileFree(tileA, active) || !isTileFree(tileB, active)) {
    return { ok: false, reason: 'blocked', state };
  }

  const nextTiles = state.tiles.map((t) =>
    t.uid === uidA || t.uid === uidB ? { ...t, removed: true } : t
  );

  const withinCombo = state.lastMatchAt > 0 && (nowMs - state.lastMatchAt) <= COMBO_WINDOW_MS;
  const nextCombo = withinCombo ? state.combo + 1 : 1;
  const nextMaxCombo = Math.max(state.maxCombo || 0, nextCombo);
  const remainingCount = active.length - 2;
  const completed = remainingCount === 0;

  const nextState = {
    ...state,
    tiles: nextTiles,
    history: [
      ...state.history,
      {
        uidA,
        uidB,
        prevCombo: state.combo,
        prevLastMatchAt: state.lastMatchAt,
      },
    ],
    moves: state.moves + 1,
    combo: nextCombo,
    maxCombo: nextMaxCombo,
    lastMatchAt: nowMs,
    completed,
  };

  return {
    ok: true,
    state: nextState,
    combo: nextCombo,
    completed,
    pair: [tileA, tileB],
  };
}

/**
 * Desfaz a última jogada realizada.
 * @param {ReturnType<typeof createGame>} state
 */
function undoMove(state) {
  if (!state || !Array.isArray(state.history) || state.history.length === 0) {
    return { ok: false, state, restoredUids: [] };
  }

  const lastMove = state.history[state.history.length - 1];
  const nextTiles = state.tiles.map((t) =>
    t.uid === lastMove.uidA || t.uid === lastMove.uidB
      ? { ...t, removed: false }
      : t
  );

  const nextState = {
    ...state,
    tiles: nextTiles,
    history: state.history.slice(0, -1),
    moves: Math.max(0, state.moves - 1),
    combo: lastMove.prevCombo ?? 0,
    lastMatchAt: lastMove.prevLastMatchAt ?? 0,
    completed: false,
  };

  return {
    ok: true,
    state: nextState,
    restoredUids: [lastMove.uidA, lastMove.uidB],
  };
}

/**
 * Embaralha apenas as peças ativas restantes usando construção reversa sempre que
 * a topologia permitir, garantindo ao menos 1 par imediato disponível.
 * @param {ReturnType<typeof createGame>} state
 */
function shuffleBoard(state) {
  if (!state || state.completed) {
    return { ok: false, solvable: false, state };
  }

  const active = state.tiles.filter((t) => !t.removed);
  if (active.length < 2) {
    return { ok: false, solvable: false, state };
  }

  const activeTypes = active.map((t) => getTileType(t.typeId) || {
    id: t.typeId,
    matchKey: t.matchKey,
  });
  const typePairs = pairUpTileTypes(activeTypes);
  const positions = active.map((t) => ({ gx: t.gx, gy: t.gy, z: t.z }));

  let peelOrder = peelPositions(positions);
  let solvable = Boolean(peelOrder);
  let reassignedByActiveIdx = null;

  if (peelOrder) {
    reassignedByActiveIdx = new Array(active.length);
    for (let i = 0; i < peelOrder.length; i += 1) {
      const [slotA, slotB] = peelOrder[i];
      const [typeA, typeB] = typePairs[i];
      reassignedByActiveIdx[slotA] = typeA;
      reassignedByActiveIdx[slotB] = typeB;
    }
  } else {
    // Fallback raro quando a geometria restante está topologicamente travada:
    // redistribui aleatoriamente garantindo >= 1 par imediato entre as peças livres.
    const freeIndices = [];
    for (let i = 0; i < active.length; i += 1) {
      if (isTileFree(active[i], active)) {
        freeIndices.push(i);
      }
    }
    const shuffledTypes = shuffleInPlace([...activeTypes]);
    if (freeIndices.length >= 2 && typePairs.length >= 1) {
      const [pairA, pairB] = typePairs[0];
      const idxA = freeIndices[0];
      const idxB = freeIndices[1];
      const swapOutA = shuffledTypes.findIndex((t) => t.id === pairA.id);
      if (swapOutA !== -1) {
        [shuffledTypes[idxA], shuffledTypes[swapOutA]] = [shuffledTypes[swapOutA], shuffledTypes[idxA]];
      }
      const swapOutB = shuffledTypes.findIndex((t, idx) => idx !== idxA && t.id === pairB.id);
      if (swapOutB !== -1) {
        [shuffledTypes[idxB], shuffledTypes[swapOutB]] = [shuffledTypes[swapOutB], shuffledTypes[idxB]];
      }
    }
    reassignedByActiveIdx = shuffledTypes;
    solvable = false;
  }

  const activeIndexMap = new Map(active.map((t, i) => [t.uid, i]));
  const nextTiles = state.tiles.map((t) => {
    const activeIdx = activeIndexMap.get(t.uid);
    if (activeIdx === undefined) return t;
    const assigned = reassignedByActiveIdx[activeIdx];
    return {
      ...t,
      typeId: assigned.id,
      matchKey: assigned.matchKey,
    };
  });

  const nextState = {
    ...state,
    tiles: nextTiles,
    shufflesUsed: (state.shufflesUsed || 0) + 1,
    combo: 0,
    lastMatchAt: 0,
  };

  return {
    ok: true,
    solvable,
    state: nextState,
  };
}

/**
 * Calcula estatísticas atuais do tabuleiro.
 * @param {ReturnType<typeof createGame>} state
 */
function getBoardStats(state) {
  const tiles = state?.tiles || [];
  const active = tiles.filter((t) => !t.removed);
  const freeCount = active.reduce((acc, t) => acc + (isTileFree(t, active) ? 1 : 0), 0);
  const pairs = findAvailablePairs(active);
  const totalTiles = tiles.length;
  const remainingTiles = active.length;

  return {
    totalTiles,
    remainingTiles,
    removedTiles: totalTiles - remainingTiles,
    freeTiles: freeCount,
    availablePairs: pairs.length,
    moves: state?.moves || 0,
    hintsUsed: state?.hintsUsed || 0,
    shufflesUsed: state?.shufflesUsed || 0,
    combo: state?.combo || 0,
    maxCombo: state?.maxCombo || 0,
    completed: Boolean(state?.completed || remainingTiles === 0),
    isStuck: remainingTiles > 0 && pairs.length === 0,
  };
}

/**
 * Serializa o estado do jogo para persistência em localStorage.
 * @param {ReturnType<typeof createGame>} state
 */
function serializeGame(state) {
  if (!state) return null;
  return {
    version: 2,
    layoutId: state.layoutId,
    tiles: state.tiles.map((t) => ({
      uid: t.uid,
      typeId: t.typeId,
      matchKey: t.matchKey,
      gx: t.gx,
      gy: t.gy,
      z: t.z,
      removed: Boolean(t.removed),
    })),
    history: (state.history || []).map((h) => ({
      uidA: h.uidA,
      uidB: h.uidB,
      prevCombo: h.prevCombo || 0,
      prevLastMatchAt: h.prevLastMatchAt || 0,
    })),
    moves: state.moves || 0,
    hintsUsed: state.hintsUsed || 0,
    shufflesUsed: state.shufflesUsed || 0,
    combo: state.combo || 0,
    maxCombo: state.maxCombo || 0,
    lastMatchAt: state.lastMatchAt || 0,
    elapsedSec: state.elapsedSec || 0,
    startedAt: state.startedAt || Date.now(),
    completed: Boolean(state.completed),
  };
}

/**
 * Restaura e valida um estado serializado do jogo.
 * @param {string | object | null} raw
 */
function deserializeGame(raw) {
  if (!raw) return null;

  let data = raw;
  if (typeof raw === 'string') {
    try {
      data = JSON.parse(raw);
    } catch {
      return null;
    }
  }

  if (!data || typeof data !== 'object' || data.version !== 2 || !Array.isArray(data.tiles) || data.tiles.length === 0) {
    return null;
  }

  const layout = getLayoutById(data.layoutId);
  if (!layout || data.tiles.length !== layout.tileCount) {
    return null;
  }

  const seenUids = new Set();
  const tiles = [];

  for (const item of data.tiles) {
    if (!item || typeof item !== 'object') return null;
    const type = getTileType(item.typeId);
    if (!type || typeof item.uid !== 'string' || seenUids.has(item.uid)) {
      return null;
    }
    if (!Number.isFinite(item.gx) || !Number.isFinite(item.gy) || !Number.isInteger(item.z) || item.z < 0) {
      return null;
    }
    seenUids.add(item.uid);
    tiles.push({
      uid: item.uid,
      typeId: type.id,
      matchKey: type.matchKey,
      gx: item.gx,
      gy: item.gy,
      z: item.z,
      removed: Boolean(item.removed),
    });
  }

  const activeCount = tiles.reduce((acc, t) => acc + (t.removed ? 0 : 1), 0);
  if (activeCount % 2 !== 0) return null;

  const activeKeyCounts = new Map();
  for (const tile of tiles) {
    if (!tile.removed) {
      activeKeyCounts.set(tile.matchKey, (activeKeyCounts.get(tile.matchKey) || 0) + 1);
    }
  }
  for (const count of activeKeyCounts.values()) {
    if (count % 2 !== 0) return null;
  }

  const history = Array.isArray(data.history)
    ? data.history
      .filter((h) => h && typeof h.uidA === 'string' && typeof h.uidB === 'string' && seenUids.has(h.uidA) && seenUids.has(h.uidB))
      .map((h) => ({
        uidA: h.uidA,
        uidB: h.uidB,
        prevCombo: Number.isFinite(h.prevCombo) ? h.prevCombo : 0,
        prevLastMatchAt: Number.isFinite(h.prevLastMatchAt) ? h.prevLastMatchAt : 0,
      }))
    : [];

  return {
    version: 2,
    layoutId: layout.id,
    tiles,
    history,
    moves: Number.isFinite(data.moves) && data.moves >= 0 ? Math.floor(data.moves) : history.length,
    hintsUsed: Number.isFinite(data.hintsUsed) && data.hintsUsed >= 0 ? Math.floor(data.hintsUsed) : 0,
    shufflesUsed: Number.isFinite(data.shufflesUsed) && data.shufflesUsed >= 0 ? Math.floor(data.shufflesUsed) : 0,
    combo: Number.isFinite(data.combo) && data.combo >= 0 ? Math.floor(data.combo) : 0,
    maxCombo: Number.isFinite(data.maxCombo) && data.maxCombo >= 0 ? Math.floor(data.maxCombo) : 0,
    lastMatchAt: Number.isFinite(data.lastMatchAt) && data.lastMatchAt >= 0 ? data.lastMatchAt : 0,
    elapsedSec: Number.isFinite(data.elapsedSec) && data.elapsedSec >= 0 ? Math.floor(data.elapsedSec) : 0,
    startedAt: Number.isFinite(data.startedAt) && data.startedAt > 0 ? data.startedAt : Date.now(),
    completed: Boolean(data.completed || activeCount === 0),
  };
}

  const api = {
    isTileFree,
    canMatch,
    findAvailablePairs,
    getHint,
    createGame,
    applyMatch,
    undoMove,
    shuffleBoard,
    getBoardStats,
    serializeGame,
    deserializeGame,
  };
  Mahjong.engine = api;
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
