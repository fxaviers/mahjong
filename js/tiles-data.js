(function (global) {
  'use strict';

  const Mahjong = (global.Mahjong = global.Mahjong || {});

/**
 * Catálogo completo das 42 peças clássicas de Mahjong Solitaire (pt-BR)
 * e gerador de baralhos balanceados para diferentes tamanhos de tabuleiro.
 */

const SUIT_DEFINITIONS = [
  { suit: 'circles', prefix: 'circle', labelPt: 'Círculos' },
  { suit: 'bamboos', prefix: 'bamboo', labelPt: 'Bambus' },
  { suit: 'characters', prefix: 'char', labelPt: 'Caracteres' },
];

const NUMBERED_TILES = SUIT_DEFINITIONS.flatMap(({ suit, prefix, labelPt }) =>
  Array.from({ length: 9 }, (_, index) => {
    const rank = index + 1;
    const id = `${prefix}-${rank}`;
    return Object.freeze({
      id,
      suit,
      rank,
      matchKey: id,
      namePt: `${rank} de ${labelPt}`,
      shortBadge: String(rank),
    });
  })
);

const WIND_TILES = [
  { id: 'wind-east', suit: 'winds', rank: 1, matchKey: 'wind-east', namePt: 'Vento Leste', shortBadge: 'L' },
  { id: 'wind-south', suit: 'winds', rank: 2, matchKey: 'wind-south', namePt: 'Vento Sul', shortBadge: 'S' },
  { id: 'wind-west', suit: 'winds', rank: 3, matchKey: 'wind-west', namePt: 'Vento Oeste', shortBadge: 'O' },
  { id: 'wind-north', suit: 'winds', rank: 4, matchKey: 'wind-north', namePt: 'Vento Norte', shortBadge: 'N' },
].map((t) => Object.freeze(t));

const DRAGON_TILES = [
  { id: 'dragon-red', suit: 'dragons', rank: 1, matchKey: 'dragon-red', namePt: 'Dragão Vermelho', shortBadge: 'V' },
  { id: 'dragon-green', suit: 'dragons', rank: 2, matchKey: 'dragon-green', namePt: 'Dragão Verde', shortBadge: 'D' },
  { id: 'dragon-white', suit: 'dragons', rank: 3, matchKey: 'dragon-white', namePt: 'Dragão Branco', shortBadge: 'B' },
].map((t) => Object.freeze(t));

const FLOWER_TILES = [
  { id: 'flower-plum', suit: 'flowers', rank: 1, matchKey: 'flower-plum', namePt: 'Flor de Ameixa', shortBadge: 'F1' },
  { id: 'flower-orchid', suit: 'flowers', rank: 2, matchKey: 'flower-orchid', namePt: 'Orquídea', shortBadge: 'F2' },
  { id: 'flower-chrysanthemum', suit: 'flowers', rank: 3, matchKey: 'flower-chrysanthemum', namePt: 'Crisântemo', shortBadge: 'F3' },
  { id: 'flower-bamboo', suit: 'flowers', rank: 4, matchKey: 'flower-bamboo', namePt: 'Bambu de Flor', shortBadge: 'F4' },
].map((t) => Object.freeze(t));

const SEASON_TILES = [
  { id: 'season-spring', suit: 'seasons', rank: 1, matchKey: 'season-spring', namePt: 'Primavera', shortBadge: 'E1' },
  { id: 'season-summer', suit: 'seasons', rank: 2, matchKey: 'season-summer', namePt: 'Verão', shortBadge: 'E2' },
  { id: 'season-autumn', suit: 'seasons', rank: 3, matchKey: 'season-autumn', namePt: 'Outono', shortBadge: 'E3' },
  { id: 'season-winter', suit: 'seasons', rank: 4, matchKey: 'season-winter', namePt: 'Inverno', shortBadge: 'E4' },
].map((t) => Object.freeze(t));

/** @type {readonly Readonly<{id: string, suit: string, rank: number, matchKey: string, namePt: string, shortBadge: string}>[]} */
const TILE_TYPES = Object.freeze([
  ...NUMBERED_TILES,
  ...WIND_TILES,
  ...DRAGON_TILES,
  ...FLOWER_TILES,
  ...SEASON_TILES,
]);

/** @type {Map<string, Readonly<{id: string, suit: string, rank: number, matchKey: string, namePt: string, shortBadge: string}>>} */
const TILE_TYPE_MAP = new Map(TILE_TYPES.map((tile) => [tile.id, tile]));

/**
 * Obtém a definição de uma peça pelo ID.
 * @param {string} id
 */
function getTileType(id) {
  return TILE_TYPE_MAP.get(id) ?? null;
}

/**
 * Ordem curada dos 36 grupos de 4 peças para manter riqueza visual e variedade
 * de naipes em qualquer quantidade menor que 144 (ex.: 56, 72, 96, 108).
 */
const CURATED_GROUP_ORDER = [
  'circle-1',
  'bamboo-1',
  'char-1',
  'dragon-red',
  'dragon-green',
  'dragon-white',
  'flower',
  'season',
  'wind-east',
  'wind-south',
  'circle-5',
  'bamboo-5',
  'char-5',
  'circle-9',
  'bamboo-8',
  'char-9',
  'wind-west',
  'wind-north',
  'circle-3',
  'bamboo-3',
  'char-3',
  'circle-7',
  'bamboo-7',
  'char-7',
  'circle-2',
  'bamboo-2',
  'char-2',
  'circle-4',
  'bamboo-4',
  'char-4',
  'circle-6',
  'bamboo-6',
  'char-6',
  'circle-8',
  'bamboo-9',
  'char-8',
];

function expandGroupToFour(groupKey) {
  if (groupKey === 'flower') {
    const plum = getTileType('flower-plum');
    const mum = getTileType('flower-chrysanthemum');
    return [plum, plum, mum, mum];
  }
  if (groupKey === 'season') {
    const autumn = getTileType('season-autumn');
    const winter = getTileType('season-winter');
    return [autumn, autumn, winter, winter];
  }
  const tile = getTileType(groupKey);
  return [tile, tile, tile, tile];
}

/**
 * Gera um baralho balanceado e 100% intuitivo de `count` peças (apenas desenhos
 * idênticos formam pares, incluindo Flores e Estações em pares idênticos).
 * @param {number} count
 */
function buildTilePool(count = 144) {
  if (!Number.isInteger(count) || count < 2 || count % 2 !== 0 || count > 144) {
    throw new RangeError(`Quantidade inválida de peças para baralho: ${count}`);
  }

  if (count === 144) {
    const pool = [];
    for (const tile of TILE_TYPES) {
      if (tile.suit !== 'flowers' && tile.suit !== 'seasons') {
        pool.push(tile, tile, tile, tile);
      }
    }
    pool.push(...expandGroupToFour('flower'), ...expandGroupToFour('season'));
    return pool;
  }

  const fullGroups = Math.floor(count / 4);
  const remainderPair = (count % 4) === 2;
  const pool = [];

  for (let i = 0; i < fullGroups; i += 1) {
    pool.push(...expandGroupToFour(CURATED_GROUP_ORDER[i]));
  }

  if (remainderPair) {
    const extraGroup = expandGroupToFour(CURATED_GROUP_ORDER[fullGroups]);
    pool.push(extraGroup[0], extraGroup[1]);
  }

  return pool;
}

  const api = { TILE_TYPES, TILE_TYPE_MAP, getTileType, buildTilePool };
  Mahjong.tilesData = api;
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
