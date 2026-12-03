(function (global) {
  'use strict';

  const Mahjong = (global.Mahjong = global.Mahjong || {});

/**
 * Definições dos 5 tabuleiros clássicos de Mahjong Solitaire (unidades de meia-peça).
 * Cada peça cobre [gx, gx + 2) horizontalmente e [gy, gy + 2) verticalmente na camada z >= 0.
 */

function rectBlock(xs, ys, z) {
  const out = [];
  for (const gy of ys) {
    for (const gx of xs) {
      out.push({ gx, gy, z });
    }
  }
  return out;
}

function stepRange(start, end, step = 2) {
  const arr = [];
  for (let v = start; v <= end; v += step) {
    arr.push(v);
  }
  return arr;
}

function buildJardimTiles() {
  const tiles = [
    // Camada 0 (44 peças): jardim octogonal equilibrado para telas verticais
    ...rectBlock([4, 6, 8], [0, 14], 0),
    ...rectBlock([2, 4, 6, 8, 10], [2, 12], 0),
    ...rectBlock(stepRange(0, 12, 2), [4, 6, 8, 10], 0),
    // Camada 1 (20 peças): deslocada em meia-peça
    ...rectBlock([3, 5, 7, 9], [3, 5, 7, 9, 11], 1),
    // Camada 2 (8 peças): coroa de lótus em diamante
    { gx: 6, gy: 4, z: 2 },
    ...rectBlock([4, 6, 8], [6, 8], 2),
    { gx: 6, gy: 10, z: 2 },
  ];
  return tiles;
}

function buildPagodeTiles() {
  const tiles = [
    // Camada 0 (34 peças): três beirais de pagode
    ...rectBlock([2, 4, 6, 8], [0, 4, 8, 12], 0),
    ...rectBlock(stepRange(0, 10, 2), [2, 6, 10], 0),
    // Camada 1 (16 peças): núcleo + detalhes laterais nos beirais
    ...rectBlock([3, 5, 7], [3, 5, 7, 9], 1),
    { gx: 1, gy: 2, z: 1 },
    { gx: 9, gy: 2, z: 1 },
    { gx: 1, gy: 10, z: 1 },
    { gx: 9, gy: 10, z: 1 },
    // Camada 2 (6 peças): topo do pagode
    ...rectBlock([4, 6], [4, 6, 8], 2),
  ];
  return tiles;
}

function buildPonteTiles() {
  const tiles = [
    // Camada 0 (56 peças): duas margens com espelho d'água e ilha central
    ...rectBlock([4, 6, 8, 10], [0, 16], 0),
    ...rectBlock(stepRange(0, 14, 2), [2, 4, 12, 14], 0),
    ...rectBlock([2, 4, 10, 12], [6, 10], 0),
    ...rectBlock(stepRange(0, 14, 2), [8], 0),
    // Camada 1 (24 peças): dois arcos de ponte + colunatas + ilha
    ...rectBlock([2, 4, 6, 8, 10, 12], [3, 13], 1),
    ...rectBlock([2, 12], [5, 7, 9, 11], 1),
    ...rectBlock([4, 6, 8, 10], [8], 1),
    // Camada 2 (12 peças): elevação dos arcos e pavilhão
    ...rectBlock([4, 6, 8, 10], [3, 13], 2),
    { gx: 2, gy: 8, z: 2 },
    { gx: 6, gy: 8, z: 2 },
    { gx: 8, gy: 8, z: 2 },
    { gx: 12, gy: 8, z: 2 },
    // Camada 3 (4 peças): chaves dos arcos gêmeos
    ...rectBlock([6, 8], [3, 13], 3),
  ];
  return tiles;
}

function buildBorboletaTiles() {
  const tiles = [
    // Camada 0 (60 peças): asas simétricas e cauda central
    ...rectBlock([2, 4, 14, 16], [0], 0),
    ...rectBlock([0, 2, 4, 6, 12, 14, 16, 18], [2], 0),
    ...rectBlock(stepRange(0, 18, 2), [4], 0),
    ...rectBlock(stepRange(2, 16, 2), [6, 10, 12], 0),
    ...rectBlock(stepRange(4, 14, 2), [8, 14], 0),
    ...rectBlock([8, 10], [16], 0),
    // Camada 1 (30 peças): nervuras das asas e corpo
    ...rectBlock([2, 4, 14, 16], [3, 5], 1),
    ...rectBlock([6, 12], [5, 7], 1),
    ...rectBlock([8, 10], [5, 7, 9, 11, 13], 1),
    ...rectBlock([4, 6, 12, 14], [11, 13], 1),
    // Camada 2 (14 peças): ocelos das asas e dorso
    { gx: 3, gy: 4, z: 2 },
    { gx: 15, gy: 4, z: 2 },
    { gx: 6, gy: 6, z: 2 },
    { gx: 12, gy: 6, z: 2 },
    ...rectBlock([8, 10], [6, 8, 10, 12], 2),
    { gx: 5, gy: 12, z: 2 },
    { gx: 13, gy: 12, z: 2 },
    // Camada 3 (4 peças): crista central da borboleta
    ...rectBlock([9], [6, 8, 10, 12], 3),
  ];
  return tiles;
}

function buildTartarugaTiles() {
  const tiles = [
    // Camada 0 (87 peças): Tartaruga Clássica de Xangai
    ...rectBlock(stepRange(2, 24, 2), [0], 0),
    ...rectBlock(stepRange(6, 20, 2), [2], 0),
    ...rectBlock(stepRange(4, 22, 2), [4], 0),
    ...rectBlock(stepRange(2, 24, 2), [6], 0),
    { gx: 0, gy: 7, z: 0 },
    { gx: 26, gy: 7, z: 0 },
    { gx: 28, gy: 7, z: 0 },
    ...rectBlock(stepRange(2, 24, 2), [8], 0),
    ...rectBlock(stepRange(4, 22, 2), [10], 0),
    ...rectBlock(stepRange(6, 20, 2), [12], 0),
    ...rectBlock(stepRange(2, 24, 2), [14], 0),
    // Camada 1 (36 peças): bloco 6x6
    ...rectBlock(stepRange(8, 18, 2), stepRange(2, 12, 2), 1),
    // Camada 2 (16 peças): bloco 4x4
    ...rectBlock(stepRange(10, 16, 2), stepRange(4, 10, 2), 2),
    // Camada 3 (4 peças): bloco 2x2
    ...rectBlock([12, 14], [6, 8], 3),
    // Camada 4 (1 peça): coroa central
    { gx: 13, gy: 7, z: 4 },
  ];
  return tiles;
}

function computeBounds(tiles) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = 0;

  for (const t of tiles) {
    if (t.gx < minX) minX = t.gx;
    if (t.gy < minY) minY = t.gy;
    if (t.gx + 2 > maxX) maxX = t.gx + 2;
    if (t.gy + 2 > maxY) maxY = t.gy + 2;
    if (t.z > maxZ) maxZ = t.z;
  }

  return Object.freeze({
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    maxZ,
  });
}

function defineLayout(config) {
  const tiles = Object.freeze(config.tiles.map((t) => Object.freeze({ gx: t.gx, gy: t.gy, z: t.z })));
  const bounds = computeBounds(tiles);
  return Object.freeze({
    id: config.id,
    namePt: config.namePt,
    subtitle: config.subtitle,
    subtitlePt: config.subtitle,
    difficultyPt: config.difficultyPt,
    tileCount: tiles.length,
    recommendedMobile: config.recommendedMobile,
    layers: bounds.maxZ + 1,
    bounds,
    tiles,
  });
}

const DEFAULT_LAYOUT_ID = 'jardim';

const LAYOUTS = Object.freeze([
  defineLayout({
    id: 'jardim',
    namePt: 'Jardim Clássico',
    subtitle: 'Ideal para celular • Equilibrado',
    difficultyPt: 'Clássico',
    recommendedMobile: true,
    tiles: buildJardimTiles(),
  }),
  defineLayout({
    id: 'pagode',
    namePt: 'Pagode de Jade',
    subtitle: 'Partida rápida e relaxante',
    difficultyPt: 'Fácil',
    recommendedMobile: true,
    tiles: buildPagodeTiles(),
  }),
  defineLayout({
    id: 'ponte',
    namePt: 'Ponte de Lótus',
    subtitle: 'Dois arcos clássicos em harmonia',
    difficultyPt: 'Médio',
    recommendedMobile: true,
    tiles: buildPonteTiles(),
  }),
  defineLayout({
    id: 'borboleta',
    namePt: 'Borboleta Imperial',
    subtitle: 'Asas abertas com 4 camadas',
    difficultyPt: 'Médio',
    recommendedMobile: false,
    tiles: buildBorboletaTiles(),
  }),
  defineLayout({
    id: 'tartaruga',
    namePt: 'Tartaruga Clássica',
    subtitle: 'O lendário tabuleiro tradicional de 144 peças',
    difficultyPt: 'Tradicional',
    recommendedMobile: false,
    tiles: buildTartarugaTiles(),
  }),
]);

const LAYOUT_MAP = new Map(LAYOUTS.map((layout) => [layout.id, layout]));

/**
 * Busca um tabuleiro pelo ID (com fallback para `jardim`).
 * @param {string} id
 */
function getLayoutById(id) {
  return LAYOUT_MAP.get(id) ?? LAYOUT_MAP.get(DEFAULT_LAYOUT_ID);
}

/**
 * Gera uma miniatura SVG top-down dourada sobre jade para o seletor de tabuleiros.
 * @param {ReturnType<typeof getLayoutById>} layoutOrId
 */
function renderLayoutPreviewSvg(layoutOrId) {
  const layout = typeof layoutOrId === 'string' ? getLayoutById(layoutOrId) : (layoutOrId || getLayoutById(DEFAULT_LAYOUT_ID));
  const { bounds, tiles } = layout;

  const scale = 6;
  const zShiftX = 1.1;
  const zShiftY = 1.25;
  const pad = 6;

  const extraLeft = bounds.maxZ * zShiftX;
  const extraTop = bounds.maxZ * zShiftY;
  const contentW = bounds.width * scale + extraLeft;
  const contentH = bounds.height * scale + extraTop;
  const vbW = Math.ceil(contentW + pad * 2);
  const vbH = Math.ceil(contentH + pad * 2);

  const sorted = [...tiles].sort((a, b) => (a.z - b.z) || (a.gy - b.gy) || (a.gx - b.gx));
  const layerFills = ['#A98744', '#C6A158', '#DFBA6E', '#F0D38E', '#F9E7B6'];

  const rects = sorted.map((t) => {
    const x = pad + extraLeft + (t.gx - bounds.minX) * scale - t.z * zShiftX;
    const y = pad + extraTop + (t.gy - bounds.minY) * scale - t.z * zShiftY;
    const w = 2 * scale - 0.8;
    const h = 2 * scale - 0.8;
    const fill = layerFills[Math.min(t.z, layerFills.length - 1)];
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="1.8" fill="${fill}" stroke="#0A2B22" stroke-width="0.85"/>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW} ${vbH}" class="layout-preview-svg" aria-hidden="true"><rect x="0.5" y="0.5" width="${vbW - 1}" height="${vbH - 1}" rx="6" fill="#0B2E25" stroke="rgba(212,175,106,0.28)" stroke-width="1"/>${rects}</svg>`;
}

  const api = { DEFAULT_LAYOUT_ID, LAYOUTS, getLayoutById, renderLayoutPreviewSvg };
  Mahjong.layouts = api;
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
