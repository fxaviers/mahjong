(function (global) {
  'use strict';

  const Mahjong = (global.Mahjong = global.Mahjong || {});

/**
 * Handcrafted vector SVG face renderer for all 42 classic Mahjong tiles.
 * Self-contained classic script with zero external dependencies.
 */

const SVG_CACHE = new Map();

const SERIF_FONT = "Georgia, 'Noto Serif SC', 'Songti SC', 'Noto Serif CJK SC', serif";
const SANS_FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

const PALETTE = {
  ivory: '#FAF4E6',
  jade: '#1D6B4F',
  deepJade: '#166644',
  cobalt: '#1C4B82',
  iceBlue: '#5B8EC9',
  crimson: '#B8292F',
  blossomPink: '#DF6C77',
  plumOrchid: '#8C2D6E',
  gold: '#C9922E',
  brightGold: '#E4B85C',
  ink: '#1F242B',
  bark: '#5B3A29',
};

const CHAR_NUMERALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];

const WIND_META = {
  'wind-east': { glyph: '東', badge: 'L' },
  'wind-south': { glyph: '南', badge: 'S' },
  'wind-west': { glyph: '西', badge: 'O' },
  'wind-north': { glyph: '北', badge: 'N' },
};

const FLOWER_BADGES = {
  'flower-plum': 'F1',
  'flower-orchid': 'F2',
  'flower-chrysanthemum': 'F3',
  'flower-bamboo': 'F4',
};

const SEASON_BADGES = {
  'season-spring': 'E1',
  'season-summer': 'E2',
  'season-autumn': 'E3',
  'season-winter': 'E4',
};

function drawCirclePip(cx, cy, r, color) {
  const innerRingR = (r * 0.66).toFixed(2);
  const coreR = (r * 0.42).toFixed(2);
  const dotR = Math.max(1.1, r * 0.14).toFixed(2);
  const strokeW = Math.max(1.2, r * 0.14).toFixed(2);

  let petals = '';
  if (r >= 9.5) {
    const petalDist = r * 0.8;
    const petalR = (r * 0.11).toFixed(2);
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      const px = (cx + Math.cos(angle) * petalDist).toFixed(2);
      const py = (cy + Math.sin(angle) * petalDist).toFixed(2);
      petals += `<circle cx="${px}" cy="${py}" r="${petalR}" fill="${PALETTE.ivory}" opacity="0.82"/>`;
    }
  }

  return (
    `<g>` +
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${innerRingR}" fill="none" stroke="${PALETTE.ivory}" stroke-width="${strokeW}"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${coreR}" fill="${color}"/>` +
    petals +
    `<circle cx="${(cx - r * 0.16).toFixed(2)}" cy="${(cy - r * 0.16).toFixed(2)}" r="${dotR}" fill="${PALETTE.ivory}" opacity="0.9"/>` +
    `</g>`
  );
}

function renderCircleOne() {
  const cx = 40;
  const cy = 54;
  let outerPetals = '';
  for (let i = 0; i < 12; i++) {
    const deg = i * 30;
    outerPetals += `<ellipse cx="${cx}" cy="${cy - 22}" rx="3.4" ry="7.2" fill="${PALETTE.gold}" stroke="${PALETTE.jade}" stroke-width="0.9" transform="rotate(${deg} ${cx} ${cy})"/>`;
  }
  let innerPetals = '';
  for (let i = 0; i < 8; i++) {
    const deg = i * 45 + 22.5;
    innerPetals += `<ellipse cx="${cx}" cy="${cy - 10.5}" rx="2.7" ry="5.5" fill="${PALETTE.crimson}" transform="rotate(${deg} ${cx} ${cy})"/>`;
  }
  return (
    `<g>` +
    `<circle cx="${cx}" cy="${cy}" r="30.5" fill="${PALETTE.jade}"/>` +
    `<circle cx="${cx}" cy="${cy}" r="27.8" fill="none" stroke="${PALETTE.ivory}" stroke-width="1.3"/>` +
    outerPetals +
    `<circle cx="${cx}" cy="${cy}" r="18.2" fill="${PALETTE.cobalt}"/>` +
    `<circle cx="${cx}" cy="${cy}" r="16.2" fill="none" stroke="${PALETTE.ivory}" stroke-width="1.2"/>` +
    innerPetals +
    `<circle cx="${cx}" cy="${cy}" r="7.5" fill="${PALETTE.gold}" stroke="${PALETTE.ivory}" stroke-width="1.2"/>` +
    `<circle cx="${cx}" cy="${cy}" r="3.6" fill="${PALETTE.crimson}"/>` +
    `<circle cx="${cx - 1.1}" cy="${cy - 1.1}" r="1.2" fill="${PALETTE.ivory}"/>` +
    `</g>`
  );
}

function renderCircles(rank) {
  switch (rank) {
    case 1:
      return renderCircleOne();
    case 2:
      return (
        drawCirclePip(40, 34, 14.5, PALETTE.jade) +
        drawCirclePip(40, 74, 14.5, PALETTE.cobalt)
      );
    case 3:
      return (
        drawCirclePip(23, 30, 11.4, PALETTE.cobalt) +
        drawCirclePip(40, 54, 11.4, PALETTE.crimson) +
        drawCirclePip(57, 78, 11.4, PALETTE.jade)
      );
    case 4:
      return (
        drawCirclePip(25, 34, 12, PALETTE.cobalt) +
        drawCirclePip(55, 34, 12, PALETTE.jade) +
        drawCirclePip(25, 74, 12, PALETTE.jade) +
        drawCirclePip(55, 74, 12, PALETTE.cobalt)
      );
    case 5:
      return (
        drawCirclePip(23, 31, 10.4, PALETTE.cobalt) +
        drawCirclePip(57, 31, 10.4, PALETTE.jade) +
        drawCirclePip(40, 54, 10.4, PALETTE.crimson) +
        drawCirclePip(23, 77, 10.4, PALETTE.jade) +
        drawCirclePip(57, 77, 10.4, PALETTE.cobalt)
      );
    case 6:
      return (
        drawCirclePip(26, 27, 9.8, PALETTE.jade) +
        drawCirclePip(54, 27, 9.8, PALETTE.jade) +
        drawCirclePip(26, 56, 9.8, PALETTE.crimson) +
        drawCirclePip(54, 56, 9.8, PALETTE.crimson) +
        drawCirclePip(26, 81, 9.8, PALETTE.crimson) +
        drawCirclePip(54, 81, 9.8, PALETTE.crimson)
      );
    case 7:
      return (
        drawCirclePip(22, 24, 8.4, PALETTE.jade) +
        drawCirclePip(40, 32, 8.4, PALETTE.jade) +
        drawCirclePip(58, 40, 8.4, PALETTE.jade) +
        drawCirclePip(26, 61, 8.8, PALETTE.crimson) +
        drawCirclePip(54, 61, 8.8, PALETTE.crimson) +
        drawCirclePip(26, 83, 8.8, PALETTE.crimson) +
        drawCirclePip(54, 83, 8.8, PALETTE.crimson)
      );
    case 8: {
      const ys = [24, 44, 64, 84];
      return ys
        .map(
          (y) =>
            drawCirclePip(26, y, 8.4, PALETTE.cobalt) +
            drawCirclePip(54, y, 8.4, PALETTE.cobalt)
        )
        .join('');
    }
    case 9: {
      const rows = [
        { y: 28, color: PALETTE.jade },
        { y: 54, color: PALETTE.crimson },
        { y: 80, color: PALETTE.cobalt },
      ];
      return rows
        .map(
          ({ y, color }) =>
            drawCirclePip(21, y, 8.1, color) +
            drawCirclePip(40, y, 8.1, color) +
            drawCirclePip(59, y, 8.1, color)
        )
        .join('');
    }
    default:
      return '';
  }
}

function drawBambooStalk(cx, cy, h, color, w = 7.6, angle = 0) {
  const halfH = h / 2;
  const halfW = w / 2;
  const nodeW = w + 2.6;
  const nodeH = Math.max(2.6, h * 0.11);
  const innerW = Math.max(1.3, w * 0.22);
  const transform = angle ? ` transform="rotate(${angle} ${cx} ${cy})"` : '';

  return (
    `<g${transform}>` +
    // Main segmented shaft
    `<rect x="${(cx - halfW).toFixed(2)}" y="${(cy - halfH).toFixed(2)}" width="${w}" height="${h}" rx="${(halfW * 0.7).toFixed(2)}" fill="${color}"/>` +
    // Vertical silk highlight along bamboo body
    `<rect x="${(cx - innerW / 2).toFixed(2)}" y="${(cy - halfH + 2).toFixed(2)}" width="${innerW.toFixed(2)}" height="${(h - 4).toFixed(2)}" rx="1" fill="${PALETTE.ivory}" opacity="0.4"/>` +
    // Top, middle, bottom bamboo nodes
    `<rect x="${(cx - nodeW / 2).toFixed(2)}" y="${(cy - halfH).toFixed(2)}" width="${nodeW.toFixed(2)}" height="${nodeH.toFixed(2)}" rx="1.4" fill="${color}"/>` +
    `<rect x="${(cx - nodeW / 2).toFixed(2)}" y="${(cy - nodeH / 2).toFixed(2)}" width="${nodeW.toFixed(2)}" height="${nodeH.toFixed(2)}" rx="1.4" fill="${color}"/>` +
    `<rect x="${(cx - nodeW / 2).toFixed(2)}" y="${(cy + halfH - nodeH).toFixed(2)}" width="${nodeW.toFixed(2)}" height="${nodeH.toFixed(2)}" rx="1.4" fill="${color}"/>` +
    // Crisp node highlight lines
    `<line x1="${(cx - halfW - 0.5).toFixed(2)}" y1="${cy.toFixed(2)}" x2="${(cx + halfW + 0.5).toFixed(2)}" y2="${cy.toFixed(2)}" stroke="${PALETTE.ivory}" stroke-width="0.9" opacity="0.75"/>` +
    `</g>`
  );
}

function renderBambooOne() {
  return (
    `<g>` +
    // Curved bamboo perch branch
    `<path d="M14 82 Q38 71 67 74" fill="none" stroke="${PALETTE.jade}" stroke-width="4.2" stroke-linecap="round"/>` +
    `<path d="M19 79 L12 72 Q17 70 22 76 Z" fill="${PALETTE.jade}"/>` +
    `<path d="M58 73 L68 65 Q69 72 60 76 Z" fill="${PALETTE.jade}"/>` +
    `<path d="M55 75 L64 83 Q58 84 53 77 Z" fill="${PALETTE.deepJade}"/>` +
    // Tail fan feathers
    `<path d="M35 64 L16 86 L24 88 L39 67 Z" fill="${PALETTE.cobalt}"/>` +
    `<path d="M37 64 L27 90 L35 90 L42 66 Z" fill="${PALETTE.jade}"/>` +
    `<circle cx="22" cy="83" r="2.2" fill="${PALETTE.gold}"/>` +
    `<circle cx="31" cy="86" r="2.2" fill="${PALETTE.gold}"/>` +
    // Bird body & crimson breast
    `<ellipse cx="44" cy="54" rx="13" ry="15" transform="rotate(-18 44 54)" fill="${PALETTE.jade}"/>` +
    `<path d="M47 43 C56 46 58 60 47 67 C41 64 40 50 47 43 Z" fill="${PALETTE.crimson}"/>` +
    // Folded wing with gold & cobalt feather tips
    `<path d="M30 47 C36 42 46 47 44 61 C36 62 29 56 30 47 Z" fill="${PALETTE.cobalt}"/>` +
    `<path d="M33 50 C37 48 42 52 40 58" fill="none" stroke="${PALETTE.gold}" stroke-width="2" stroke-linecap="round"/>` +
    // Head & crest
    `<circle cx="46" cy="34" r="9.2" fill="${PALETTE.jade}"/>` +
    `<path d="M42 26 Q36 18 31 23 Q37 25 40 29 Z" fill="${PALETTE.gold}"/>` +
    `<path d="M44 26 Q42 17 37 19 Q41 23 42 27 Z" fill="${PALETTE.crimson}"/>` +
    // Beak & eye
    `<path d="M54 32 L63 35 L54 38 Z" fill="${PALETTE.gold}"/>` +
    `<circle cx="48.5" cy="33" r="2.7" fill="${PALETTE.ivory}"/>` +
    `<circle cx="49" cy="33" r="1.4" fill="${PALETTE.ink}"/>` +
    // Perched legs
    `<path d="M42 67 L40 75 M48 66 L49 74" stroke="${PALETTE.gold}" stroke-width="2.1" stroke-linecap="round"/>` +
    `</g>`
  );
}

function renderBamboos(rank) {
  switch (rank) {
    case 1:
      return renderBambooOne();
    case 2:
      return (
        drawBambooStalk(40, 34, 28, PALETTE.cobalt, 9.2) +
        drawBambooStalk(40, 72, 28, PALETTE.jade, 9.2)
      );
    case 3:
      return (
        drawBambooStalk(40, 32, 27, PALETTE.jade, 8.6) +
        drawBambooStalk(26, 70, 27, PALETTE.cobalt, 8.6) +
        drawBambooStalk(54, 70, 27, PALETTE.jade, 8.6)
      );
    case 4:
      return (
        drawBambooStalk(26, 34, 27, PALETTE.jade, 8.6) +
        drawBambooStalk(54, 34, 27, PALETTE.cobalt, 8.6) +
        drawBambooStalk(26, 72, 27, PALETTE.cobalt, 8.6) +
        drawBambooStalk(54, 72, 27, PALETTE.jade, 8.6)
      );
    case 5:
      return (
        drawBambooStalk(22, 33, 25, PALETTE.jade, 7.8) +
        drawBambooStalk(58, 33, 25, PALETTE.cobalt, 7.8) +
        drawBambooStalk(40, 53, 25, PALETTE.crimson, 8) +
        drawBambooStalk(22, 73, 25, PALETTE.cobalt, 7.8) +
        drawBambooStalk(58, 73, 25, PALETTE.jade, 7.8)
      );
    case 6:
      return (
        drawBambooStalk(22, 34, 27, PALETTE.jade, 7.8) +
        drawBambooStalk(40, 34, 27, PALETTE.jade, 7.8) +
        drawBambooStalk(58, 34, 27, PALETTE.jade, 7.8) +
        drawBambooStalk(22, 72, 27, PALETTE.jade, 7.8) +
        drawBambooStalk(40, 72, 27, PALETTE.jade, 7.8) +
        drawBambooStalk(58, 72, 27, PALETTE.jade, 7.8)
      );
    case 7:
      return (
        drawBambooStalk(40, 24, 20, PALETTE.crimson, 7.4) +
        drawBambooStalk(22, 53, 20, PALETTE.cobalt, 7.2) +
        drawBambooStalk(40, 53, 20, PALETTE.jade, 7.2) +
        drawBambooStalk(58, 53, 20, PALETTE.cobalt, 7.2) +
        drawBambooStalk(22, 81, 20, PALETTE.jade, 7.2) +
        drawBambooStalk(40, 81, 20, PALETTE.cobalt, 7.2) +
        drawBambooStalk(58, 81, 20, PALETTE.jade, 7.2)
      );
    case 8:
      return (
        // Top M silhouette
        drawBambooStalk(19, 36, 25, PALETTE.jade, 6.8, 0) +
        drawBambooStalk(30.5, 36, 24, PALETTE.jade, 6.6, -24) +
        drawBambooStalk(49.5, 36, 24, PALETTE.jade, 6.6, 24) +
        drawBambooStalk(61, 36, 25, PALETTE.jade, 6.8, 0) +
        // Bottom W silhouette
        drawBambooStalk(19, 72, 25, PALETTE.cobalt, 6.8, 0) +
        drawBambooStalk(30.5, 72, 24, PALETTE.cobalt, 6.6, 24) +
        drawBambooStalk(49.5, 72, 24, PALETTE.cobalt, 6.6, -24) +
        drawBambooStalk(61, 72, 25, PALETTE.cobalt, 6.8, 0)
      );
    case 9:
      return [26, 54, 82]
        .map(
          (y) =>
            drawBambooStalk(22, y, 20.5, PALETTE.jade, 7.2) +
            drawBambooStalk(40, y, 20.5, PALETTE.crimson, 7.2) +
            drawBambooStalk(58, y, 20.5, PALETTE.cobalt, 7.2)
        )
        .join('');
    default:
      return '';
  }
}

function renderCharacter(rank) {
  const numeral = CHAR_NUMERALS[rank - 1] || '';
  return (
    `<g>` +
    `<rect x="11" y="13" width="58" height="80" rx="5" fill="none" stroke="${PALETTE.gold}" stroke-width="1" opacity="0.45"/>` +
    `<line x1="25" y1="53" x2="55" y2="53" stroke="${PALETTE.gold}" stroke-width="1" opacity="0.55"/>` +
    `<circle cx="40" cy="53" r="1.8" fill="${PALETTE.gold}" opacity="0.8"/>` +
    `<text x="40" y="44" text-anchor="middle" font-family="${SERIF_FONT}" font-size="28" font-weight="700" fill="${PALETTE.ink}">${numeral}</text>` +
    `<text x="40" y="84" text-anchor="middle" font-family="${SERIF_FONT}" font-size="31" font-weight="700" fill="${PALETTE.crimson}">萬</text>` +
    `</g>`
  );
}

function renderWind(id) {
  const meta = WIND_META[id];
  return (
    `<g>` +
    `<circle cx="40" cy="54" r="28" fill="none" stroke="${PALETTE.gold}" stroke-width="1.2" opacity="0.42"/>` +
    `<circle cx="40" cy="54" r="24" fill="none" stroke="${PALETTE.jade}" stroke-width="0.9" opacity="0.28"/>` +
    `<path d="M40 22 L42 26 L38 26 Z M40 86 L42 82 L38 82 Z M8 54 L12 52 L12 56 Z M72 54 L68 52 L68 56 Z" fill="${PALETTE.gold}" opacity="0.65"/>` +
    `<text x="40" y="69" text-anchor="middle" font-family="${SERIF_FONT}" font-size="43" font-weight="700" fill="${PALETTE.ink}">${meta.glyph}</text>` +
    `</g>`
  );
}

function renderDragon(id) {
  if (id === 'dragon-red') {
    return (
      `<g>` +
      `<rect x="12" y="14" width="56" height="78" rx="6" fill="none" stroke="${PALETTE.gold}" stroke-width="1.2" opacity="0.5"/>` +
      `<text x="40" y="70" text-anchor="middle" font-family="${SERIF_FONT}" font-size="47" font-weight="700" fill="${PALETTE.crimson}">中</text>` +
      `</g>`
    );
  }
  if (id === 'dragon-green') {
    return (
      `<g>` +
      `<rect x="12" y="14" width="56" height="78" rx="6" fill="none" stroke="${PALETTE.gold}" stroke-width="1.2" opacity="0.5"/>` +
      `<text x="40" y="69" text-anchor="middle" font-family="${SERIF_FONT}" font-size="45" font-weight="700" fill="${PALETTE.deepJade}">發</text>` +
      `</g>`
    );
  }
  // dragon-white: Ornate carved royal-blue & jade rectangular double-frame medallion (Baiban)
  return (
    `<g>` +
    `<rect x="12" y="13" width="56" height="78" rx="5" fill="none" stroke="${PALETTE.cobalt}" stroke-width="4.2"/>` +
    `<rect x="18" y="19" width="44" height="66" rx="3" fill="none" stroke="${PALETTE.jade}" stroke-width="1.7"/>` +
    `<rect x="22.5" y="23.5" width="35" height="57" rx="2" fill="none" stroke="${PALETTE.cobalt}" stroke-width="1.2" stroke-dasharray="5 2.5"/>` +
    // Carved corner fret accents
    `<path d="M14 23 H22 V15 M58 15 V23 H66 M14 81 H22 V89 M58 89 V81 H66" fill="none" stroke="${PALETTE.gold}" stroke-width="1.8" stroke-linecap="round"/>` +
    `<circle cx="40" cy="13" r="2.1" fill="${PALETTE.gold}"/>` +
    `<circle cx="40" cy="91" r="2.1" fill="${PALETTE.gold}"/>` +
    `</g>`
  );
}

function drawFloralFamilyBadge() {
  return (
    `<g transform="translate(68, 12)">` +
    `<circle cx="0" cy="-3.2" r="2.2" fill="${PALETTE.crimson}"/>` +
    `<circle cx="3" cy="-1" r="2.2" fill="${PALETTE.crimson}"/>` +
    `<circle cx="1.9" cy="2.6" r="2.2" fill="${PALETTE.crimson}"/>` +
    `<circle cx="-1.9" cy="2.6" r="2.2" fill="${PALETTE.crimson}"/>` +
    `<circle cx="-3" cy="-1" r="2.2" fill="${PALETTE.crimson}"/>` +
    `<circle cx="0" cy="0" r="1.5" fill="${PALETTE.brightGold}"/>` +
    `</g>`
  );
}

function drawSeasonFamilyBadge() {
  return (
    `<g transform="translate(68, 12)">` +
    `<path d="M0 -5.2 L4.8 0 L0 5.2 L-4.8 0 Z" fill="${PALETTE.cobalt}"/>` +
    `<circle cx="0" cy="0" r="1.6" fill="${PALETTE.brightGold}"/>` +
    `</g>`
  );
}

function drawFivePetalBlossom(cx, cy, r, petalColor, coreColor) {
  let petals = '';
  for (let i = 0; i < 5; i++) {
    const a = (i * 72 - 90) * (Math.PI / 180);
    const px = (cx + Math.cos(a) * r * 0.62).toFixed(2);
    const py = (cy + Math.sin(a) * r * 0.62).toFixed(2);
    petals += `<circle cx="${px}" cy="${py}" r="${(r * 0.52).toFixed(2)}" fill="${petalColor}"/>`;
  }
  return (
    `<g>` +
    petals +
    `<circle cx="${cx}" cy="${cy}" r="${(r * 0.3).toFixed(2)}" fill="${coreColor}"/>` +
    `</g>`
  );
}

function renderFlower(id) {
  const familyBadge = drawFloralFamilyBadge();
  if (id === 'flower-plum') {
    return (
      `<g>` +
      familyBadge +
      // Graceful gnarled plum branch
      `<path d="M14 86 Q28 69 40 58 T64 31" fill="none" stroke="${PALETTE.bark}" stroke-width="4" stroke-linecap="round"/>` +
      `<path d="M35 62 Q22 52 17 41" fill="none" stroke="${PALETTE.bark}" stroke-width="2.6" stroke-linecap="round"/>` +
      `<path d="M46 50 Q57 52 65 48" fill="none" stroke="${PALETTE.bark}" stroke-width="2.2" stroke-linecap="round"/>` +
      // Blossoms & buds
      drawFivePetalBlossom(46, 39, 13.5, PALETTE.crimson, PALETTE.brightGold) +
      drawFivePetalBlossom(24, 51, 10.5, PALETTE.blossomPink, PALETTE.brightGold) +
      `<circle cx="62" cy="31" r="4" fill="${PALETTE.crimson}"/>` +
      `<circle cx="17" cy="40" r="3.4" fill="${PALETTE.blossomPink}"/>` +
      `<path d="M27 72 Q22 65 28 60 Q32 66 27 72 Z" fill="${PALETTE.jade}"/>` +
      `</g>`
    );
  }
  if (id === 'flower-orchid') {
    return (
      `<g>` +
      familyBadge +
      // Sweeping orchid foliage
      `<path d="M34 88 Q20 62 15 36 Q26 57 38 86 Z" fill="${PALETTE.jade}"/>` +
      `<path d="M41 88 Q57 62 66 41 Q53 60 44 86 Z" fill="${PALETTE.deepJade}"/>` +
      `<path d="M39 87 Q40 58 43 26" fill="none" stroke="${PALETTE.jade}" stroke-width="2.6" stroke-linecap="round"/>` +
      // Upper orchid blossom
      `<g transform="translate(45, 36)">` +
      `<ellipse cx="0" cy="-9" rx="4.2" ry="9" fill="${PALETTE.plumOrchid}"/>` +
      `<ellipse cx="-9" cy="-2" rx="8.5" ry="3.8" transform="rotate(-18 -9 -2)" fill="${PALETTE.plumOrchid}"/>` +
      `<ellipse cx="9" cy="-2" rx="8.5" ry="3.8" transform="rotate(18 9 -2)" fill="${PALETTE.plumOrchid}"/>` +
      `<ellipse cx="0" cy="6" rx="5.5" ry="6.2" fill="${PALETTE.crimson}"/>` +
      `<circle cx="0" cy="3" r="2.6" fill="${PALETTE.brightGold}"/>` +
      `</g>` +
      // Lower orchid blossom
      `<g transform="translate(31, 56) scale(0.85)">` +
      `<ellipse cx="0" cy="-9" rx="4.2" ry="9" fill="${PALETTE.plumOrchid}"/>` +
      `<ellipse cx="-9" cy="-2" rx="8.5" ry="3.8" transform="rotate(-18 -9 -2)" fill="${PALETTE.plumOrchid}"/>` +
      `<ellipse cx="9" cy="-2" rx="8.5" ry="3.8" transform="rotate(18 9 -2)" fill="${PALETTE.plumOrchid}"/>` +
      `<ellipse cx="0" cy="6" rx="5.5" ry="6.2" fill="${PALETTE.crimson}"/>` +
      `<circle cx="0" cy="3" r="2.6" fill="${PALETTE.brightGold}"/>` +
      `</g>` +
      `</g>`
    );
  }
  if (id === 'flower-chrysanthemum') {
    let outerPetals = '';
    for (let i = 0; i < 14; i++) {
      const deg = i * (360 / 14);
      outerPetals += `<ellipse cx="40" cy="31" rx="3.3" ry="11.5" fill="${PALETTE.gold}" transform="rotate(${deg} 40 48)"/>`;
    }
    let innerPetals = '';
    for (let i = 0; i < 10; i++) {
      const deg = i * 36 + 18;
      innerPetals += `<ellipse cx="40" cy="37" rx="2.7" ry="8" fill="${PALETTE.brightGold}" transform="rotate(${deg} 40 48)"/>`;
    }
    return (
      `<g>` +
      familyBadge +
      // Stem & leaves
      `<path d="M40 64 V89" stroke="${PALETTE.jade}" stroke-width="3.2" stroke-linecap="round"/>` +
      `<path d="M40 77 Q23 68 18 76 Q26 84 40 80 Z" fill="${PALETTE.jade}"/>` +
      `<path d="M40 74 Q57 65 62 73 Q54 81 40 77 Z" fill="${PALETTE.deepJade}"/>` +
      outerPetals +
      innerPetals +
      `<circle cx="40" cy="48" r="6" fill="${PALETTE.crimson}"/>` +
      `<circle cx="40" cy="48" r="2.5" fill="${PALETTE.brightGold}"/>` +
      `</g>`
    );
  }
  // flower-bamboo (botanical sprig distinct from numeric bamboo tiles)
  return (
    `<g>` +
    familyBadge +
    `<path d="M27 89 Q30 56 38 24" fill="none" stroke="${PALETTE.jade}" stroke-width="3.5" stroke-linecap="round"/>` +
    `<path d="M47 89 Q50 63 59 38" fill="none" stroke="${PALETTE.deepJade}" stroke-width="3" stroke-linecap="round"/>` +
    // Nodes
    `<line x1="26" y1="68" x2="32" y2="68" stroke="${PALETTE.gold}" stroke-width="2"/>` +
    `<line x1="30" y1="47" x2="36" y2="47" stroke="${PALETTE.gold}" stroke-width="2"/>` +
    `<line x1="48" y1="63" x2="54" y2="63" stroke="${PALETTE.gold}" stroke-width="2"/>` +
    // Fanning bamboo leaves
    `<path d="M35 33 Q20 26 14 34 Q23 39 35 35 Z" fill="${PALETTE.jade}"/>` +
    `<path d="M37 28 Q49 17 59 22 Q50 31 37 30 Z" fill="${PALETTE.jade}"/>` +
    `<path d="M32 51 Q16 49 14 57 Q24 59 32 53 Z" fill="${PALETTE.deepJade}"/>` +
    `<path d="M54 45 Q66 36 70 43 Q62 50 54 47 Z" fill="${PALETTE.jade}"/>` +
    `<path d="M51 60 Q63 58 67 66 Q58 69 51 62 Z" fill="${PALETTE.deepJade}"/>` +
    `</g>`
  );
}

function renderSeason(id) {
  const familyBadge = drawSeasonFamilyBadge();
  if (id === 'season-spring') {
    return (
      `<g>` +
      familyBadge +
      // Warm spring sun
      `<circle cx="49" cy="40" r="14" fill="${PALETTE.brightGold}"/>` +
      `<circle cx="49" cy="40" r="10" fill="${PALETTE.gold}" opacity="0.5"/>` +
      // Rolling spring hills
      `<path d="M12 79 Q28 57 49 69 T69 79 Z" fill="${PALETTE.jade}"/>` +
      `<path d="M11 85 Q35 67 69 81 L69 88 L11 88 Z" fill="${PALETTE.deepJade}"/>` +
      // Fresh blossom sprig
      `<path d="M24 76 Q25 56 32 45" fill="none" stroke="${PALETTE.bark}" stroke-width="2.4" stroke-linecap="round"/>` +
      drawFivePetalBlossom(33, 44, 7.5, PALETTE.blossomPink, PALETTE.brightGold) +
      drawFivePetalBlossom(22, 55, 6, PALETTE.crimson, PALETTE.brightGold) +
      `</g>`
    );
  }
  if (id === 'season-summer') {
    let rays = '';
    for (let i = 0; i < 10; i++) {
      const deg = i * 36;
      rays += `<line x1="40" y1="22" x2="40" y2="27" stroke="${PALETTE.crimson}" stroke-width="2.4" stroke-linecap="round" transform="rotate(${deg} 40 41)"/>`;
    }
    return (
      `<g>` +
      familyBadge +
      rays +
      `<circle cx="40" cy="41" r="11.5" fill="${PALETTE.gold}"/>` +
      `<circle cx="40" cy="41" r="7.5" fill="${PALETTE.crimson}"/>` +
      // Cobalt summer waves & lotus leaf
      `<path d="M12 67 Q22 61 32 67 T52 67 T69 67" fill="none" stroke="${PALETTE.cobalt}" stroke-width="3.4" stroke-linecap="round"/>` +
      `<path d="M12 77 Q22 71 32 77 T52 77 T69 77" fill="none" stroke="${PALETTE.iceBlue}" stroke-width="3.2" stroke-linecap="round"/>` +
      `<ellipse cx="40" cy="84" rx="16" ry="4.5" fill="${PALETTE.jade}"/>` +
      `</g>`
    );
  }
  if (id === 'season-autumn') {
    return (
      `<g>` +
      familyBadge +
      // Stylized crimson & gold maple leaf
      `<path d="M40 23 L45 36 L58 32 L51 44 L64 49 L51 56 L54 67 L40 61 L26 67 L29 56 L16 49 L29 44 L22 32 L35 36 Z" fill="${PALETTE.crimson}"/>` +
      `<path d="M40 27 L40 79 M40 48 L52 38 M40 48 L28 38 M40 55 L54 51 M40 55 L26 51" stroke="${PALETTE.brightGold}" stroke-width="1.8" stroke-linecap="round"/>` +
      // Gentle autumn wind swirl
      `<path d="M15 79 Q31 74 47 80 T66 75" fill="none" stroke="${PALETTE.cobalt}" stroke-width="2.2" stroke-linecap="round" opacity="0.8"/>` +
      `</g>`
    );
  }
  // season-winter: Crisp 6-pointed ice crystal snowflake
  let arms = '';
  for (let i = 0; i < 6; i++) {
    const deg = i * 60;
    arms +=
      `<g transform="rotate(${deg} 40 54)">` +
      `<line x1="40" y1="54" x2="40" y2="25" stroke="${PALETTE.cobalt}" stroke-width="3" stroke-linecap="round"/>` +
      `<path d="M34 33 L40 39 L46 33" fill="none" stroke="${PALETTE.cobalt}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M36 42 L40 46 L44 42" fill="none" stroke="${PALETTE.iceBlue}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<circle cx="40" cy="24" r="2.3" fill="${PALETTE.iceBlue}"/>` +
      `</g>`;
  }
  return (
    `<g>` +
    familyBadge +
    arms +
    `<circle cx="40" cy="54" r="5.5" fill="${PALETTE.jade}" stroke="${PALETTE.ivory}" stroke-width="1.4"/>` +
    `<circle cx="40" cy="54" r="2.2" fill="${PALETTE.brightGold}"/>` +
    `</g>`
  );
}

function getCornerBadgeInfo(id, tileObj) {
  if (id.startsWith('circle-')) {
    return { label: id.slice(7), color: PALETTE.cobalt };
  }
  if (id.startsWith('bamboo-')) {
    return { label: id.slice(7), color: PALETTE.jade };
  }
  if (id.startsWith('char-')) {
    return { label: id.slice(5), color: PALETTE.ink };
  }
  if (WIND_META[id]) {
    return { label: WIND_META[id].badge, color: PALETTE.ink };
  }
  if (FLOWER_BADGES[id]) {
    return { label: FLOWER_BADGES[id], color: PALETTE.crimson };
  }
  if (SEASON_BADGES[id]) {
    return { label: SEASON_BADGES[id], color: PALETTE.cobalt };
  }
  if (tileObj && tileObj.shortBadge && !id.startsWith('dragon-')) {
    return { label: tileObj.shortBadge, color: PALETTE.ink };
  }
  return null;
}

function renderCornerIndex(id, tileObj) {
  const badge = getCornerBadgeInfo(id, tileObj);
  if (!badge) return '';
  return (
    `<text x="7.5" y="16.5" font-family="${SANS_FONT}" font-size="11.5" font-weight="800" ` +
    `letter-spacing="-0.3" fill="${badge.color}" stroke="${PALETTE.ivory}" stroke-width="2.6" paint-order="stroke">${badge.label}</text>`
  );
}

function renderTileArtwork(id) {
  if (id.startsWith('circle-')) {
    return renderCircles(Number(id.slice(7)));
  }
  if (id.startsWith('bamboo-')) {
    return renderBamboos(Number(id.slice(7)));
  }
  if (id.startsWith('char-')) {
    return renderCharacter(Number(id.slice(5)));
  }
  if (WIND_META[id]) {
    return renderWind(id);
  }
  if (id.startsWith('dragon-')) {
    return renderDragon(id);
  }
  if (FLOWER_BADGES[id]) {
    return renderFlower(id);
  }
  if (SEASON_BADGES[id]) {
    return renderSeason(id);
  }
  return '';
}

/**
 * Render a self-contained SVG string for a Mahjong tile face.
 * @param {string|{id:string,suit?:string,rank?:number,shortBadge?:string}} tileTypeOrId
 * @param {{showIndices?:boolean}} [options]
 * @returns {string}
 */
function renderTileFaceSvg(tileTypeOrId, { showIndices = true } = {}) {
  const tileObj = typeof tileTypeOrId === 'string' ? null : tileTypeOrId;
  const id = typeof tileTypeOrId === 'string' ? tileTypeOrId : tileObj?.id || '';
  const cacheKey = `${id}:${showIndices ? 1 : 0}:${tileObj?.shortBadge || ''}`;

  const cached = SVG_CACHE.get(cacheKey);
  if (cached) return cached;

  const artwork = renderTileArtwork(id);
  const indexEl = showIndices ? renderCornerIndex(id, tileObj) : '';

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 104" class="tile-face-svg" aria-hidden="true">` +
    artwork +
    indexEl +
    `</svg>`;

  SVG_CACHE.set(cacheKey, svg);
  return svg;
}

  const api = { renderTileFaceSvg };
  Mahjong.tilesSvg = api;
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
