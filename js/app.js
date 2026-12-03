(function (global) {
  'use strict';

  const Mahjong = (global.Mahjong = global.Mahjong || {});

  const { getTileType } = Mahjong.tilesData;
  const {
    LAYOUTS,
    DEFAULT_LAYOUT_ID,
    getLayoutById,
    renderLayoutPreviewSvg,
  } = Mahjong.layouts;
  const {
    createGame,
    applyMatch,
    undoMove,
    shuffleBoard,
    getHint,
    getBoardStats,
    canMatch,
    isTileFree,
    serializeGame,
    deserializeGame,
  } = Mahjong.engine;
  const {
    DEFAULT_SETTINGS,
    loadSettings,
    saveSettings,
    loadRecords,
    recordWin,
    loadSavedGame,
    saveActiveGame,
    clearSavedGame,
  } = Mahjong.storage;
  const { renderTileFaceSvg } = Mahjong.tilesSvg;
  const { MUSIC_TRACKS, createAudioEngine } = Mahjong.audio;

const THEME_COLORS = {
  jade: '#0F3D31',
  wood: '#32150E',
  night: '#111B2B',
};

const ZOOM_MIN_TILE_THRESHOLD = 34;
const ZOOM_FACTOR = 1.45;

const dom = {
  themeMeta: document.querySelector('meta[name="theme-color"]'),
  btnLayoutPill: document.getElementById('btn-layout-pill'),
  hudLayoutName: document.getElementById('hud-layout-name'),
  statTiles: document.getElementById('stat-tiles'),
  statPairs: document.getElementById('stat-pairs'),
  statTimer: document.getElementById('stat-timer'),
  btnMusicToggle: document.getElementById('btn-music-toggle'),
  iconMusicOn: document.getElementById('icon-music-on'),
  iconMusicOff: document.getElementById('icon-music-off'),
  btnInstall: document.getElementById('btn-install'),
  btnSettings: document.getElementById('btn-settings'),

  boardStage: document.getElementById('board-stage'),
  boardScroller: document.getElementById('board-scroller'),
  boardCanvas: document.getElementById('board-canvas'),
  tilesLayer: document.getElementById('tiles-layer'),
  fxLayer: document.getElementById('fx-layer'),
  btnZoom: document.getElementById('btn-zoom'),
  zoomLabel: document.getElementById('zoom-label'),
  onboardingPill: document.getElementById('onboarding-pill'),
  toastBanner: document.getElementById('toast-banner'),

  btnHint: document.getElementById('btn-hint'),
  btnUndo: document.getElementById('btn-undo'),
  btnShuffle: document.getElementById('btn-shuffle'),
  btnLayouts: document.getElementById('btn-layouts'),
  btnNewGame: document.getElementById('btn-new-game'),

  dialogLayouts: document.getElementById('dialog-layouts'),
  layoutsList: document.getElementById('layouts-list'),

  dialogSettings: document.getElementById('dialog-settings'),
  themeOptions: Array.from(document.querySelectorAll('[data-theme-option]')),
  toggleMusic: document.getElementById('toggle-music'),
  selectMusicTrack: document.getElementById('select-music-track'),
  rangeMusicVolume: document.getElementById('range-music-volume'),
  toggleSfx: document.getElementById('toggle-sfx'),
  rangeSfxVolume: document.getElementById('range-sfx-volume'),
  toggleHighlightFree: document.getElementById('toggle-highlight-free'),
  toggleShowIndices: document.getElementById('toggle-show-indices'),

  dialogVictory: document.getElementById('dialog-victory'),
  victorySubtitle: document.getElementById('victory-subtitle'),
  victoryRecordBadge: document.getElementById('victory-record-badge'),
  victoryTime: document.getElementById('victory-time'),
  victoryHints: document.getElementById('victory-hints'),
  victoryBest: document.getElementById('victory-best'),
  victoryWins: document.getElementById('victory-wins'),
  btnVictoryNew: document.getElementById('btn-victory-new'),
  btnVictoryLayouts: document.getElementById('btn-victory-layouts'),

  dialogNomoves: document.getElementById('dialog-nomoves'),
  btnNomovesShuffle: document.getElementById('btn-nomoves-shuffle'),
  btnNomovesUndo: document.getElementById('btn-nomoves-undo'),
  btnNomovesNew: document.getElementById('btn-nomoves-new'),

  dialogConfirmNew: document.getElementById('dialog-confirm-new'),
  confirmNewMessage: document.getElementById('confirm-new-message'),
  btnConfirmOk: document.getElementById('btn-confirm-ok'),
};

const appState = {
  settings: loadSettings(),
  game: null,
  selectedUid: null,
  hintUids: new Set(),
  zoomed: false,
  autoZoomEligible: false,
  tileElements: new Map(),
  tileRects: new Map(),
  audio: null,
  audioUnlocked: false,
  onboardingDismissed: false,
  blockedTapCount: 0,
  timerInterval: null,
  lastTickAt: 0,
  toastTimeout: null,
  pendingConfirmAction: null,
  deferredInstallPrompt: null,
  closingDialogs: new WeakMap(),
  flipTimers: new WeakMap(),
};

function formatTime(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function canTransitionDisplay() {
  return (
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('transition-behavior', 'allow-discrete') &&
    CSS.supports('overlay', 'auto')
  );
}

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function outside(e, dialog) {
  const r = dialog.getBoundingClientRect();
  return (
    e.clientX < r.left ||
    e.clientX > r.right ||
    e.clientY < r.top ||
    e.clientY > r.bottom
  );
}

function openDialog(dialog) {
  if (!dialog || dialog.open) return;
  delete dialog.dataset.closing;
  dialog.showModal();
}

function closeDialog(dialog, returnValue = '') {
  if (!dialog || !dialog.open) return;
  if (canTransitionDisplay() || prefersReducedMotion()) {
    dialog.close(returnValue);
    return;
  }

  if (dialog.dataset.closing === 'true') return;
  dialog.dataset.closing = 'true';

  const prevCleanup = appState.closingDialogs.get(dialog);
  if (prevCleanup) prevCleanup();

  let finished = false;
  const finishClose = () => {
    if (finished) return;
    finished = true;
    dialog.removeEventListener('transitionend', onTransitionEnd);
    clearTimeout(fallbackTimer);
    appState.closingDialogs.delete(dialog);
    delete dialog.dataset.closing;
    if (dialog.open) {
      dialog.close(returnValue);
    }
  };

  const onTransitionEnd = (event) => {
    if (event.target === dialog) {
      finishClose();
    }
  };

  const fallbackTimer = setTimeout(finishClose, 260);
  dialog.addEventListener('transitionend', onTransitionEnd);
  appState.closingDialogs.set(dialog, () => {
    dialog.removeEventListener('transitionend', onTransitionEnd);
    clearTimeout(fallbackTimer);
  });
}

function setupAllDialogs() {
  const dialogs = Array.from(document.querySelectorAll('dialog.app-dialog'));
  const supportsClosedBy =
    typeof HTMLDialogElement !== 'undefined' &&
    'closedBy' in HTMLDialogElement.prototype;

  for (const dialog of dialogs) {
    dialog.addEventListener('close', () => {
      delete dialog.dataset.closing;
      dialog.returnValue = '';
    });

    if (!canTransitionDisplay() && !prefersReducedMotion()) {
      dialog.addEventListener('cancel', (event) => {
        event.preventDefault();
        closeDialog(dialog);
      });
    }

    if (!supportsClosedBy) {
      let downOutside = false;
      dialog.addEventListener('pointerdown', (event) => {
        downOutside = event.target === dialog && outside(event, dialog);
      });
      dialog.addEventListener('pointerup', (event) => {
        if (downOutside && event.target === dialog && outside(event, dialog)) {
          closeDialog(dialog);
        }
        downOutside = false;
      });
    }

    const closeButtons = dialog.querySelectorAll('[data-dialog-close]');
    for (const btn of closeButtons) {
      btn.addEventListener('click', () => closeDialog(dialog));
    }
  }
}

function applyTheme(themeName) {
  const valid = THEME_COLORS[themeName] ? themeName : DEFAULT_SETTINGS.theme;
  document.documentElement.dataset.theme = valid;
  if (dom.themeMeta) {
    dom.themeMeta.content = THEME_COLORS[valid];
  }
  for (const chip of dom.themeOptions) {
    const active = chip.dataset.themeOption === valid;
    chip.setAttribute('aria-checked', String(active));
  }
}

function showToast(message, durationMs = 2600) {
  if (!dom.toastBanner) return;
  clearTimeout(appState.toastTimeout);
  dom.toastBanner.textContent = message;
  dom.toastBanner.hidden = false;
  appState.toastTimeout = setTimeout(() => {
    dom.toastBanner.hidden = true;
  }, durationMs);
}

function dismissOnboarding() {
  if (appState.onboardingDismissed || !dom.onboardingPill) return;
  appState.onboardingDismissed = true;
  dom.onboardingPill.classList.add('is-fading');
  setTimeout(() => {
    dom.onboardingPill.hidden = true;
  }, 320);
}

function unlockAudioOnGesture() {
  dismissOnboarding();
  if (!appState.audio || appState.audioUnlocked) return;
  appState.audioUnlocked = true;
  Promise.resolve(appState.audio.unlock()).catch(() => {});
}

function syncMusicButton() {
  const enabled = Boolean(appState.settings.musicEnabled);
  dom.btnMusicToggle.setAttribute('aria-pressed', String(enabled));
  dom.btnMusicToggle.setAttribute(
    'aria-label',
    enabled ? 'Desativar música ambiente' : 'Ativar música ambiente'
  );
  dom.iconMusicOn.hidden = !enabled;
  dom.iconMusicOff.hidden = enabled;
}

function syncSettingsDialogControls() {
  const s = appState.settings;
  applyTheme(s.theme);
  dom.toggleMusic.checked = Boolean(s.musicEnabled);
  dom.selectMusicTrack.value = s.musicTrack;
  dom.rangeMusicVolume.value = String(s.musicVolume);
  dom.toggleSfx.checked = Boolean(s.sfxEnabled);
  dom.rangeSfxVolume.value = String(s.sfxVolume);
  dom.toggleHighlightFree.checked = Boolean(s.highlightFree);
  dom.toggleShowIndices.checked = Boolean(s.showIndices);
  dom.boardCanvas.dataset.highlightFree = String(Boolean(s.highlightFree));
}

function populateMusicTracks() {
  dom.selectMusicTrack.innerHTML = '';
  for (const track of MUSIC_TRACKS) {
    const option = document.createElement('option');
    option.value = track.id;
    option.textContent = track.namePt;
    dom.selectMusicTrack.appendChild(option);
  }
}

function updateSettingsState(partial, { rebuildFaces = false } = {}) {
  appState.settings = saveSettings(partial);
  syncSettingsDialogControls();
  syncMusicButton();
  if (appState.audio) {
    appState.audio.updateSettings(appState.settings);
  }
  if (rebuildFaces) {
    rebuildTileFaces();
  }
  if (partial && 'highlightFree' in partial) {
    updateHudAndTileStates({ animateFlips: false });
  }
}

function startTimer() {
  stopTimer();
  if (!appState.game || appState.game.completed) return;
  appState.lastTickAt = Date.now();
  appState.timerInterval = setInterval(() => {
    if (!appState.game || appState.game.completed) {
      stopTimer();
      return;
    }
    if (document.hidden) {
      appState.lastTickAt = Date.now();
      return;
    }
    const now = Date.now();
    const deltaSec = Math.floor((now - appState.lastTickAt) / 1000);
    if (deltaSec >= 1) {
      appState.game.elapsedSec = (appState.game.elapsedSec || 0) + deltaSec;
      appState.lastTickAt += deltaSec * 1000;
      dom.statTimer.textContent = formatTime(appState.game.elapsedSec);
    }
  }, 500);
}

function stopTimer() {
  if (appState.timerInterval) {
    clearInterval(appState.timerInterval);
    appState.timerInterval = null;
  }
}

function persistCurrentGame() {
  if (!appState.game) return;
  if (appState.game.completed) {
    clearSavedGame();
  } else {
    saveActiveGame(serializeGame(appState.game));
  }
}

function scheduleFlipVisual(el, tile, delayMs) {
  const inner = el.querySelector('.tile-inner');
  const prevTimer = appState.flipTimers.get(el);
  if (prevTimer) {
    clearTimeout(prevTimer);
  }

  if (inner) {
    inner.style.transitionDelay = delayMs > 0 ? `${delayMs}ms` : '';
  }
  el.style.zIndex = String(tile.z * 1000 + 800 + tile.gy * 40 + tile.gx);
  el.classList.add('is-flipping');

  const timer = setTimeout(() => {
    appState.flipTimers.delete(el);
    el.classList.remove('is-flipping');
    el.style.zIndex = el.dataset.baseZ || String(tile.z * 1000 + tile.gy * 40 + tile.gx);
    if (inner) {
      inner.style.transitionDelay = '';
    }
  }, delayMs + 480);

  appState.flipTimers.set(el, timer);
}

function updateHudAndTileStates({ animateFlips = true } = {}) {
  const game = appState.game;
  if (!game) return;

  const layout = getLayoutById(game.layoutId);
  const stats = getBoardStats(game);

  dom.hudLayoutName.textContent = layout.namePt;
  dom.statTiles.textContent = String(stats.remainingTiles);
  dom.statPairs.textContent = String(stats.availablePairs);
  dom.statTimer.textContent = formatTime(game.elapsedSec || 0);
  dom.btnUndo.disabled = !game.history || game.history.length === 0;
  dom.btnShuffle.disabled = stats.remainingTiles < 2;
  dom.btnHint.disabled = stats.remainingTiles < 2;

  const activeTiles = game.tiles.filter((t) => !t.removed);
  const freeSet = new Set(
    activeTiles.filter((t) => isTileFree(t, activeTiles)).map((t) => t.uid)
  );
  const hideBlocked = Boolean(appState.settings.highlightFree);
  const shouldAnimateFlip = animateFlips && hideBlocked;

  let revealedCount = 0;
  let flipIndex = 0;

  for (const tile of game.tiles) {
    const el = appState.tileElements.get(tile.uid);
    if (!el) continue;

    if (tile.removed) {
      if (!el.classList.contains('is-matched')) {
        el.hidden = true;
      }
      el.classList.remove('is-selected', 'is-hint', 'is-blocked', 'is-flipping');
      el.setAttribute('aria-pressed', 'false');
      continue;
    }

    const wasHiddenOrNew = el.hidden;
    const wasBlocked = el.classList.contains('is-blocked');

    el.hidden = false;
    el.classList.remove('is-matched');

    const isFree = freeSet.has(tile.uid);
    const isSelected = appState.selectedUid === tile.uid;
    const isHint = appState.hintUids.has(tile.uid);

    if (shouldAnimateFlip && !wasHiddenOrNew && ((wasBlocked && isFree) || (!wasBlocked && !isFree))) {
      const delay = Math.min(flipIndex, 6) * 45;
      scheduleFlipVisual(el, tile, delay);
      flipIndex += 1;
      if (wasBlocked && isFree) {
        revealedCount += 1;
      }
    }

    el.classList.toggle('is-selected', isSelected);
    el.classList.toggle('is-hint', isHint);
    el.classList.toggle('is-blocked', !isFree);
    el.setAttribute('aria-pressed', String(isSelected));

    if (!isFree && hideBlocked) {
      el.setAttribute('aria-label', 'Peça oculta (bloqueada)');
    } else {
      const tileType = getTileType(tile.typeId);
      const baseName = tileType?.namePt || 'Peça';
      const stateSuffix = isSelected
        ? ' (selecionada)'
        : !isFree
          ? ' (presa)'
          : '';
      el.setAttribute('aria-label', `${baseName}${stateSuffix}`);
    }
  }

  if (revealedCount > 0 && appState.audio?.playFlip) {
    setTimeout(() => appState.audio.playFlip(revealedCount), 110);
  }
}

function renderAllTiles() {
  const game = appState.game;
  if (!game) return;

  dom.boardCanvas.classList.add('no-flip-anim');
  dom.tilesLayer.innerHTML = '';
  appState.tileElements.clear();

  const activeTiles = game.tiles.filter((t) => !t.removed);
  const freeSet = new Set(
    activeTiles.filter((t) => isTileFree(t, activeTiles)).map((t) => t.uid)
  );

  const sortedTiles = [...game.tiles].sort((a, b) => {
    if (a.z !== b.z) return a.z - b.z;
    if (a.gy !== b.gy) return a.gy - b.gy;
    return a.gx - b.gx;
  });

  const fragment = document.createDocumentFragment();

  for (const tile of sortedTiles) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mahjong-tile';
    btn.dataset.uid = tile.uid;

    const baseZ = String(tile.z * 1000 + tile.gy * 40 + tile.gx);
    btn.dataset.baseZ = baseZ;
    btn.style.zIndex = baseZ;

    if (!tile.removed && !freeSet.has(tile.uid)) {
      btn.classList.add('is-blocked');
    }

    const inner = document.createElement('span');
    inner.className = 'tile-inner';

    const front = document.createElement('span');
    front.className = 'tile-face tile-face-front';
    const tileType = getTileType(tile.typeId);
    front.innerHTML = renderTileFaceSvg(tileType || tile.typeId, {
      showIndices: appState.settings.showIndices,
    });

    const back = document.createElement('span');
    back.className = 'tile-face tile-face-back';
    back.setAttribute('aria-hidden', 'true');

    inner.appendChild(front);
    inner.appendChild(back);
    btn.appendChild(inner);

    if (tile.removed) {
      btn.hidden = true;
    }

    appState.tileElements.set(tile.uid, btn);
    fragment.appendChild(btn);
  }

  dom.tilesLayer.appendChild(fragment);
  layoutBoardGeometry();
  updateHudAndTileStates({ animateFlips: false });

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      dom.boardCanvas.classList.remove('no-flip-anim');
    });
  });
}

function rebuildTileFaces() {
  if (!appState.game) return;
  for (const tile of appState.game.tiles) {
    const el = appState.tileElements.get(tile.uid);
    if (!el) continue;
    const front = el.querySelector('.tile-face-front');
    if (!front) continue;
    const tileType = getTileType(tile.typeId);
    front.innerHTML = renderTileFaceSvg(tileType || tile.typeId, {
      showIndices: appState.settings.showIndices,
    });
  }
}

function syncZoomButton() {
  const shouldShow = appState.autoZoomEligible || appState.zoomed;
  dom.btnZoom.hidden = !shouldShow;
  dom.btnZoom.setAttribute('aria-pressed', String(appState.zoomed));
  dom.btnZoom.setAttribute(
    'aria-label',
    appState.zoomed ? 'Voltar ao zoom normal' : 'Ampliar tabuleiro'
  );
  dom.zoomLabel.textContent = appState.zoomed ? '1,45×' : '1×';
  dom.boardScroller.dataset.zoomed = String(appState.zoomed);
}

function layoutBoardGeometry() {
  const game = appState.game;
  if (!game || !dom.boardScroller) return;

  const layout = getLayoutById(game.layoutId);
  const { bounds } = layout;

  const rect = dom.boardScroller.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const pad = 16;
  const edgePad = 6;
  const availW = Math.max(160, rect.width - pad);
  const availH = Math.max(160, rect.height - pad);

  const cols = bounds.width / 2;
  const rows = bounds.height / 2;
  const maxZ = bounds.maxZ;

  const maxWByWidth = (availW - edgePad) / (cols + maxZ * 0.085);
  const maxWByHeight = (availH - edgePad) / (rows * 1.3 + maxZ * 0.095);
  const baseTileW = Math.floor(Math.max(18, Math.min(74, maxWByWidth, maxWByHeight)));

  appState.autoZoomEligible = baseTileW < ZOOM_MIN_TILE_THRESHOLD;
  if (!appState.autoZoomEligible && appState.zoomed) {
    appState.zoomed = false;
  }
  syncZoomButton();

  const tileW = appState.zoomed
    ? Math.round(baseTileW * ZOOM_FACTOR)
    : baseTileW;
  const tileH = Math.round(tileW * 1.3);
  const depthX = Math.max(2, Math.round(tileW * 0.085));
  const depthY = Math.max(2, Math.round(tileW * 0.095));

  const originX = maxZ * depthX;
  const originY = maxZ * depthY;
  const canvasW = Math.ceil(cols * tileW + originX + edgePad);
  const canvasH = Math.ceil(rows * tileH + originY + edgePad);

  dom.boardCanvas.style.width = `${canvasW}px`;
  dom.boardCanvas.style.height = `${canvasH}px`;
  dom.boardCanvas.style.setProperty('--tile-w', `${tileW}px`);

  appState.tileRects.clear();

  for (const tile of game.tiles) {
    const el = appState.tileElements.get(tile.uid);
    const left = Math.round(originX + ((tile.gx - bounds.minX) / 2) * tileW - tile.z * depthX);
    const top = Math.round(originY + ((tile.gy - bounds.minY) / 2) * tileH - tile.z * depthY);

    appState.tileRects.set(tile.uid, { left, top, width: tileW, height: tileH });

    if (el) {
      el.style.left = `${left}px`;
      el.style.top = `${top}px`;
      el.style.width = `${tileW}px`;
      el.style.height = `${tileH}px`;
    }
  }
}

function spawnMatchFx(tileA, tileB, combo) {
  if (!dom.fxLayer) return;
  const rectA = appState.tileRects.get(tileA.uid);
  const rectB = appState.tileRects.get(tileB.uid);
  if (!rectA || !rectB) return;

  const cxA = rectA.left + rectA.width / 2;
  const cyA = rectA.top + rectA.height / 2;
  const cxB = rectB.left + rectB.width / 2;
  const cyB = rectB.top + rectB.height / 2;

  for (const [cx, cy] of [[cxA, cyA], [cxB, cyB]]) {
    const sparkle = document.createElement('div');
    sparkle.className = 'match-sparkle';
    sparkle.style.left = `${cx}px`;
    sparkle.style.top = `${cy}px`;
    dom.fxLayer.appendChild(sparkle);
    setTimeout(() => sparkle.remove(), 520);
  }

  if (combo >= 2) {
    const pill = document.createElement('div');
    pill.className = 'combo-pill';
    pill.textContent = `Combo ×${combo}!`;
    pill.style.left = `${Math.round((cxA + cxB) / 2)}px`;
    pill.style.top = `${Math.round(Math.min(cyA, cyB))}px`;
    dom.fxLayer.appendChild(pill);
    setTimeout(() => pill.remove(), 980);
  }
}

function triggerShake(uid) {
  const el = appState.tileElements.get(uid);
  if (!el) return;
  el.classList.remove('is-shake');
  void el.offsetWidth;
  el.classList.add('is-shake');
  setTimeout(() => el.classList.remove('is-shake'), 380);
}

function handleVictory() {
  stopTimer();
  clearSavedGame();
  if (appState.audio) {
    appState.audio.playVictory();
  }

  const game = appState.game;
  const layout = getLayoutById(game.layoutId);
  const elapsedSec = game.elapsedSec || 0;
  const hintsUsed = game.hintsUsed || 0;
  const { isNewBest, layoutRecord } = recordWin(layout.id, elapsedSec, hintsUsed);

  dom.victorySubtitle.textContent = `Você concluiu o tabuleiro ${layout.namePt}!`;
  dom.victoryRecordBadge.hidden = !isNewBest;
  dom.victoryTime.textContent = formatTime(elapsedSec);
  dom.victoryHints.textContent = String(hintsUsed);
  dom.victoryBest.textContent = formatTime(layoutRecord.bestTimeSec ?? elapsedSec);
  dom.victoryWins.textContent = String(layoutRecord.wins);

  openDialog(dom.dialogVictory);
}

function checkNoMoves() {
  const stats = getBoardStats(appState.game);
  if (stats.isStuck) {
    dom.btnNomovesUndo.disabled = !appState.game.history || appState.game.history.length === 0;
    openDialog(dom.dialogNomoves);
  }
}

function handleTileClick(uid) {
  unlockAudioOnGesture();
  if (!appState.game || appState.game.completed) return;

  const activeTiles = appState.game.tiles.filter((t) => !t.removed);
  const clickedTile = activeTiles.find((t) => t.uid === uid);
  if (!clickedTile) return;

  if (!isTileFree(clickedTile, activeTiles)) {
    triggerShake(uid);
    if (appState.audio) appState.audio.playBlocked();
    appState.blockedTapCount += 1;
    if (appState.blockedTapCount <= 2) {
      showToast(
        appState.settings.highlightFree
          ? 'Peça oculta: libere as peças ao redor ou acima para virá-la.'
          : 'Peça presa: escolha uma peça livre nas bordas ou no topo.'
      );
    }
    return;
  }

  appState.hintUids.clear();

  if (appState.selectedUid === uid) {
    appState.selectedUid = null;
    updateHudAndTileStates();
    return;
  }

  if (!appState.selectedUid) {
    appState.selectedUid = uid;
    if (appState.audio) appState.audio.playSelect();
    updateHudAndTileStates();
    return;
  }

  const selectedTile = activeTiles.find((t) => t.uid === appState.selectedUid);
  if (!selectedTile) {
    appState.selectedUid = uid;
    if (appState.audio) appState.audio.playSelect();
    updateHudAndTileStates();
    return;
  }

  if (canMatch(selectedTile, clickedTile)) {
    const res = applyMatch(appState.game, selectedTile.uid, clickedTile.uid, Date.now());
    if (res.ok) {
      appState.game = res.state;
      appState.selectedUid = null;

      const elA = appState.tileElements.get(selectedTile.uid);
      const elB = appState.tileElements.get(clickedTile.uid);
      if (elA) elA.classList.add('is-matched');
      if (elB) elB.classList.add('is-matched');

      spawnMatchFx(selectedTile, clickedTile, res.combo);
      if (appState.audio) appState.audio.playMatch(res.combo);

      updateHudAndTileStates();
      persistCurrentGame();

      setTimeout(() => {
        if (elA && appState.game?.tiles.find((t) => t.uid === selectedTile.uid)?.removed) {
          elA.hidden = true;
          elA.classList.remove('is-matched');
        }
        if (elB && appState.game?.tiles.find((t) => t.uid === clickedTile.uid)?.removed) {
          elB.hidden = true;
          elB.classList.remove('is-matched');
        }
      }, 190);

      if (res.completed) {
        setTimeout(handleVictory, 260);
      } else {
        setTimeout(checkNoMoves, 220);
      }
      return;
    }
  }

  // Não combina: troca suavemente a seleção para a nova peça livre
  appState.selectedUid = uid;
  if (appState.audio) appState.audio.playSelect();
  updateHudAndTileStates();
}

function handleHint() {
  unlockAudioOnGesture();
  if (!appState.game || appState.game.completed) return;

  const pair = getHint(appState.game.tiles);
  if (!pair) {
    checkNoMoves();
    return;
  }

  appState.selectedUid = null;
  appState.hintUids = new Set([pair[0].uid, pair[1].uid]);
  appState.game = {
    ...appState.game,
    hintsUsed: (appState.game.hintsUsed || 0) + 1,
  };

  if (appState.audio) appState.audio.playHint();
  updateHudAndTileStates();
  persistCurrentGame();
}

function handleUndo() {
  unlockAudioOnGesture();
  if (!appState.game) return;

  const res = undoMove(appState.game);
  if (!res.ok) return;

  appState.game = res.state;
  appState.selectedUid = null;
  appState.hintUids.clear();

  if (appState.audio) appState.audio.playUndo();
  updateHudAndTileStates();
  persistCurrentGame();

  if (dom.dialogNomoves.open) {
    closeDialog(dom.dialogNomoves);
  }
}

function handleShuffle() {
  unlockAudioOnGesture();
  if (!appState.game || appState.game.completed) return;

  const res = shuffleBoard(appState.game);
  if (!res.ok) return;

  appState.game = res.state;
  appState.selectedUid = null;
  appState.hintUids.clear();

  if (appState.audio) appState.audio.playShuffle();
  renderAllTiles();
  persistCurrentGame();
  showToast('Tabuleiro embaralhado!');

  if (dom.dialogNomoves.open) {
    closeDialog(dom.dialogNomoves);
  }
}

function startNewGame(layoutId) {
  const targetLayout = getLayoutById(layoutId || appState.game?.layoutId || DEFAULT_LAYOUT_ID);
  appState.game = createGame(targetLayout.id);
  appState.selectedUid = null;
  appState.hintUids.clear();
  appState.zoomed = false;
  appState.blockedTapCount = 0;

  renderAllTiles();
  startTimer();
  persistCurrentGame();
}

function requestNewGameOrLayout(layoutId, message) {
  const targetId = layoutId || appState.game?.layoutId || DEFAULT_LAYOUT_ID;
  const hasProgress =
    appState.game &&
    !appState.game.completed &&
    ((appState.game.moves || 0) > 0 || (appState.game.elapsedSec || 0) > 10);

  if (!hasProgress) {
    startNewGame(targetId);
    return;
  }

  dom.confirmNewMessage.textContent =
    message || 'O andamento da partida atual será substituído por um novo tabuleiro.';
  appState.pendingConfirmAction = () => startNewGame(targetId);
  openDialog(dom.dialogConfirmNew);
}

function renderLayoutsDialog() {
  const records = loadRecords();
  const activeId = appState.game?.layoutId || DEFAULT_LAYOUT_ID;
  dom.layoutsList.innerHTML = '';

  for (const layout of LAYOUTS) {
    const rec = records[layout.id];
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'layout-card';
    card.dataset.layoutId = layout.id;
    if (layout.id === activeId) {
      card.setAttribute('aria-current', 'true');
    }

    const bestLabel = rec?.bestTimeSec != null
      ? `Melhor: ${formatTime(rec.bestTimeSec)} • ${rec.wins} ${rec.wins === 1 ? 'vitória' : 'vitórias'}`
      : 'Sem vitórias ainda';

    const mobileBadge = layout.recommendedMobile
      ? '<span class="layout-badge layout-badge-mobile">Ideal no celular</span>'
      : '';

    card.innerHTML = `
      <div class="layout-card-preview" aria-hidden="true">
        ${renderLayoutPreviewSvg(layout)}
      </div>
      <div class="layout-card-info">
        <div class="layout-card-top">
          <span class="layout-card-name">${layout.namePt}</span>
          <span class="layout-card-count">${layout.tileCount} peças</span>
        </div>
        <span class="layout-card-subtitle">${layout.subtitle}</span>
        <div class="layout-card-meta">
          <span class="layout-badge">${layout.difficultyPt}</span>
          ${mobileBadge}
          <span class="layout-record-text">${bestLabel}</span>
        </div>
      </div>
    `;

    card.addEventListener('click', () => {
      unlockAudioOnGesture();
      closeDialog(dom.dialogLayouts);
      if (layout.id === appState.game?.layoutId && !appState.game?.completed) {
        return;
      }
      requestNewGameOrLayout(
        layout.id,
        `Trocar para o tabuleiro "${layout.namePt}"? A partida atual será substituída.`
      );
    });

    dom.layoutsList.appendChild(card);
  }
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (window.location.protocol === 'file:') return;
  navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
}

function setupEventListeners() {
  dom.tilesLayer.addEventListener('click', (event) => {
    const tileBtn = event.target.closest('.mahjong-tile');
    if (!tileBtn || !tileBtn.dataset.uid) return;
    handleTileClick(tileBtn.dataset.uid);
  });

  dom.btnZoom.addEventListener('click', () => {
    unlockAudioOnGesture();
    appState.zoomed = !appState.zoomed;
    layoutBoardGeometry();
    if (appState.zoomed) {
      const scroller = dom.boardScroller;
      scroller.scrollLeft = Math.max(0, (scroller.scrollWidth - scroller.clientWidth) / 2);
      scroller.scrollTop = Math.max(0, (scroller.scrollHeight - scroller.clientHeight) / 2);
    }
  });

  dom.btnMusicToggle.addEventListener('click', () => {
    unlockAudioOnGesture();
    updateSettingsState({ musicEnabled: !appState.settings.musicEnabled });
  });

  dom.btnSettings.addEventListener('click', () => {
    unlockAudioOnGesture();
    syncSettingsDialogControls();
    openDialog(dom.dialogSettings);
  });

  const openLayoutsPicker = () => {
    unlockAudioOnGesture();
    renderLayoutsDialog();
    openDialog(dom.dialogLayouts);
  };

  dom.btnLayoutPill.addEventListener('click', openLayoutsPicker);
  dom.btnLayouts.addEventListener('click', openLayoutsPicker);

  dom.btnHint.addEventListener('click', handleHint);
  dom.btnUndo.addEventListener('click', handleUndo);
  dom.btnShuffle.addEventListener('click', handleShuffle);
  dom.btnNewGame.addEventListener('click', () => {
    unlockAudioOnGesture();
    requestNewGameOrLayout(appState.game?.layoutId);
  });

  dom.btnConfirmOk.addEventListener('click', () => {
    const action = appState.pendingConfirmAction;
    appState.pendingConfirmAction = null;
    closeDialog(dom.dialogConfirmNew);
    if (typeof action === 'function') {
      action();
    }
  });

  dom.btnVictoryNew.addEventListener('click', () => {
    closeDialog(dom.dialogVictory);
    startNewGame(appState.game?.layoutId);
  });

  dom.btnVictoryLayouts.addEventListener('click', () => {
    closeDialog(dom.dialogVictory);
    renderLayoutsDialog();
    openDialog(dom.dialogLayouts);
  });

  dom.btnNomovesShuffle.addEventListener('click', handleShuffle);
  dom.btnNomovesUndo.addEventListener('click', handleUndo);
  dom.btnNomovesNew.addEventListener('click', () => {
    closeDialog(dom.dialogNomoves);
    startNewGame(appState.game?.layoutId);
  });

  // Ajustes em tempo real
  for (const chip of dom.themeOptions) {
    chip.addEventListener('click', () => {
      updateSettingsState({ theme: chip.dataset.themeOption });
    });
  }

  dom.toggleMusic.addEventListener('change', () => {
    unlockAudioOnGesture();
    updateSettingsState({ musicEnabled: dom.toggleMusic.checked });
  });

  dom.selectMusicTrack.addEventListener('change', () => {
    unlockAudioOnGesture();
    updateSettingsState({ musicTrack: dom.selectMusicTrack.value });
  });

  dom.rangeMusicVolume.addEventListener('input', () => {
    updateSettingsState({ musicVolume: Number(dom.rangeMusicVolume.value) });
  });

  dom.toggleSfx.addEventListener('change', () => {
    unlockAudioOnGesture();
    updateSettingsState({ sfxEnabled: dom.toggleSfx.checked });
  });

  dom.rangeSfxVolume.addEventListener('input', () => {
    updateSettingsState({ sfxVolume: Number(dom.rangeSfxVolume.value) });
  });

  dom.toggleHighlightFree.addEventListener('change', () => {
    updateSettingsState({ highlightFree: dom.toggleHighlightFree.checked });
  });

  dom.toggleShowIndices.addEventListener('change', () => {
    updateSettingsState({ showIndices: dom.toggleShowIndices.checked }, { rebuildFaces: true });
  });

  // PWA install prompt
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    appState.deferredInstallPrompt = event;
    dom.btnInstall.hidden = false;
  });

  dom.btnInstall.addEventListener('click', async () => {
    const promptEvent = appState.deferredInstallPrompt;
    if (!promptEvent) return;
    dom.btnInstall.hidden = true;
    appState.deferredInstallPrompt = null;
    try {
      await promptEvent.prompt();
      await promptEvent.userChoice;
    } catch {
      // Ignorado se o navegador cancelar a instalação
    }
  });

  window.addEventListener('appinstalled', () => {
    appState.deferredInstallPrompt = null;
    dom.btnInstall.hidden = true;
    showToast('Mahjong Clássico instalado com sucesso!');
  });

  // Salva progresso ao sair/minimizar e mantém o relógio preciso
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      persistCurrentGame();
    } else {
      appState.lastTickAt = Date.now();
    }
  });

  window.addEventListener('pagehide', persistCurrentGame);

  // Redimensionamento responsivo com ResizeObserver
  if (typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(() => layoutBoardGeometry());
    observer.observe(dom.boardScroller);
  } else {
    window.addEventListener('resize', layoutBoardGeometry);
  }
}

function init() {
  populateMusicTracks();
  syncSettingsDialogControls();
  syncMusicButton();
  setupAllDialogs();

  appState.audio = createAudioEngine(appState.settings);

  const savedRaw = loadSavedGame();
  const restored = savedRaw ? deserializeGame(savedRaw) : null;
  if (restored && !restored.completed && restored.tiles.some((t) => !t.removed)) {
    appState.game = restored;
  } else {
    appState.game = createGame(DEFAULT_LAYOUT_ID);
  }

  renderAllTiles();
  startTimer();
  setupEventListeners();
  registerServiceWorker();
}

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
