export const PUZZLE_STATE = Object.freeze({
  SEARCHING_LETTER: "searching-letter",
  LETTER_FOUND: "letter-found",
  CLUE_REVEALED: "clue-revealed",
  POTION_COLLECTED: "potion-collected",
  KEY_FOUND: "key-found",
  GAME_OVER: "game-over",
  COMPLETE: "complete",
});

export const PUZZLE_EVENT = Object.freeze({
  FIND_LETTER: "find-letter",
  REVEAL_CLUE: "reveal-clue",
  TAKE_POTION: "take-potion",
  GROW_PLANT: "grow-plant",
  UNLOCK_DOOR: "unlock-door",
  BURN_LETTER: "burn-letter",
  RETRY_LETTER: "retry-letter",
});

export const PUZZLE_TRANSITIONS = Object.freeze({
  [PUZZLE_STATE.SEARCHING_LETTER]: Object.freeze({
    [PUZZLE_EVENT.FIND_LETTER]: PUZZLE_STATE.LETTER_FOUND,
  }),
  [PUZZLE_STATE.LETTER_FOUND]: Object.freeze({
    [PUZZLE_EVENT.REVEAL_CLUE]: PUZZLE_STATE.CLUE_REVEALED,
    [PUZZLE_EVENT.BURN_LETTER]: PUZZLE_STATE.GAME_OVER,
  }),
  [PUZZLE_STATE.CLUE_REVEALED]: Object.freeze({
    [PUZZLE_EVENT.TAKE_POTION]: PUZZLE_STATE.POTION_COLLECTED,
  }),
  [PUZZLE_STATE.POTION_COLLECTED]: Object.freeze({
    [PUZZLE_EVENT.GROW_PLANT]: PUZZLE_STATE.KEY_FOUND,
  }),
  [PUZZLE_STATE.KEY_FOUND]: Object.freeze({
    [PUZZLE_EVENT.UNLOCK_DOOR]: PUZZLE_STATE.COMPLETE,
  }),
  [PUZZLE_STATE.GAME_OVER]: Object.freeze({
    [PUZZLE_EVENT.RETRY_LETTER]: PUZZLE_STATE.LETTER_FOUND,
  }),
  [PUZZLE_STATE.COMPLETE]: Object.freeze({}),
});

export const PUZZLE_GUIDANCE = Object.freeze({
  [PUZZLE_STATE.SEARCHING_LETTER]: Object.freeze({
    step: "JEJAK 1 / 5",
    objective:
      "Kamar ini terlalu rapi. Kalau Juu meninggalkan jejak, pasti ada satu pola yang sengaja ia ganggu.",
    clue: "",
  }),
  [PUZZLE_STATE.LETTER_FOUND]: Object.freeze({
    step: "JEJAK 2 / 5",
    objective:
      "Segel dingin itu meminta lawannya: hangat yang tenang, bukan nyala yang rakus.",
    clue: "",
  }),
  [PUZZLE_STATE.CLUE_REVEALED]: Object.freeze({
    step: "JEJAK 3 / 5",
    objective:
      "Cocokkan baris pertama surat dengan warna dan susunan benda di kamar.",
    clue: "",
  }),
  [PUZZLE_STATE.POTION_COLLECTED]: Object.freeze({
    step: "JEJAK 4 / 5",
    objective:
      "Baris kedua bicara tentang sesuatu yang tampak usai, padahal masih menyimpan hidup.",
    clue: "",
  }),
  [PUZZLE_STATE.KEY_FOUND]: Object.freeze({
    step: "JEJAK 5 / 5",
    objective:
      "Kunci ini pasti punya pasangan pada satu-satunya jalan keluar kamar.",
    clue: "",
  }),
  [PUZZLE_STATE.GAME_OVER]: Object.freeze({
    step: "SURAT TERBAKAR",
    objective: "Api perapian menghanguskan amplop beserta petunjuknya.",
    clue: "",
  }),
  [PUZZLE_STATE.COMPLETE]: Object.freeze({
    step: "JALAN TERBUKA",
    objective: "Pintu Kamar Senja akhirnya terbuka.",
    clue: "",
  }),
});

export const PUZZLE_HINTS = Object.freeze({
  [PUZZLE_STATE.SEARCHING_LETTER]: Object.freeze([
    "Jejak Juu tidak diletakkan di ruang kosong. Cari sesuatu yang terselip di antara cerita-cerita yang sudah tersusun.",
  ]),
  [PUZZLE_STATE.LETTER_FOUND]: Object.freeze([
    "Bandingkan dua nyala di kamar. Yang dicari bukan yang paling besar, melainkan yang dapat didekati kertas tanpa menyentuh api.",
  ]),
  [PUZZLE_STATE.CLUE_REVEALED]: Object.freeze([
    "Tiga ciri pada baris pertama harus cocok sekaligus: kaca, warna senja, dan posisi yang dapat memandang bara tanpa tersentuh.",
  ]),
  [PUZZLE_STATE.POTION_COLLECTED]: Object.freeze([
    "Cairan itu bukan bahan bakar. Baris kedua meminta sesuatu yang kering, tetapi masih menyimpan kemungkinan hidup.",
  ]),
  [PUZZLE_STATE.KEY_FOUND]: Object.freeze([]),
  [PUZZLE_STATE.GAME_OVER]: Object.freeze([]),
  [PUZZLE_STATE.COMPLETE]: Object.freeze([]),
});

export const HINT_OBSERVATIONS_REQUIRED = 2;

export function getHintAvailability(state, observedCount = 0, used = 0) {
  const hints = PUZZLE_HINTS[state] || [];
  const normalizedObservedCount = Math.max(
    0,
    Number.isFinite(observedCount) ? Math.floor(observedCount) : 0,
  );
  const normalizedUsed = Math.max(
    0,
    Number.isFinite(used) ? Math.floor(used) : 0,
  );
  const remainingObservations = Math.max(
    0,
    HINT_OBSERVATIONS_REQUIRED - normalizedObservedCount,
  );
  const hasHint = hints.length > 0;
  const exhausted = !hasHint || normalizedUsed >= hints.length;
  const unlocked = hasHint && remainingObservations === 0;

  return Object.freeze({
    hasHint,
    exhausted,
    unlocked,
    available: unlocked && !exhausted,
    remainingObservations,
  });
}

export function addHintObservation(observationsByState, state, item) {
  if (!(observationsByState instanceof Map)) {
    throw new TypeError("Penyimpanan observasi hint harus berupa Map.");
  }
  if (!state || !item) {
    return observationsByState.get(state)?.size || 0;
  }

  let observations = observationsByState.get(state);
  if (!observations) {
    observations = new Set();
    observationsByState.set(state, observations);
  }
  observations.add(item);
  return observations.size;
}

export const PUZZLE_DIALOGUE = Object.freeze({
  intro: Object.freeze([
    "Ini jelas bukan kamarku. Bau kayu, cahaya senja, udaranya hangat... cantik, tapi tetap mencurigakan.",
    "Juu, ini pasti buatanmu. Semuanya terlalu rapi buat dibilang kebetulan.",
    "Jendelanya nggak bisa dibuka, pintunya juga terkunci. Tapi lubang kuncinya berkilau... berarti ada jalan keluar.",
    "Oke. Aku lihat dulu apa yang kamu siapkan. Jangan bikin aku muter terlalu lama, ya.",
  ]),
  letterFound: Object.freeze([
    "Eh, ada sesuatu di belakang buku ini.",
    "Amplop tanpa nama. Segelnya dingin banget... ini sengaja, kan, Juu?",
    "Nggak bisa dibuka paksa. Pinggir segelnya bereaksi sedikit waktu kena hangat dari jariku... berarti ada cara lain.",
  ]),
  booksAfterLetter:
    "Nggak ada apa-apa lagi di sini. Yang perlu kupahami sekarang amplopnya.",
  lanternWithLetter:
    "Bukan cahayanya. Api kecil di dalam lentera menghangatkan kaca—cukup untuk melunakkan segelnya.",
  lanternIdle:
    "Ada api kecil di balik kacanya. Hangatnya terasa sampai sini, tapi nyalanya tetap tenang.",
  potionTake: Object.freeze([
    "Jadi ini “senja yang disimpan”. Cairannya cokelat keemasan, mirip madu.",
    "Botolnya hangat. Aku bawa dulu.",
  ]),
  potionOwned:
    "Cairannya terus bergerak, seolah masih menunggu sesuatu.",
  potionInspect:
    "Botol kaca ini hangat padahal jauh dari api. Cairan warna madunya juga seperti bergerak sendiri.",
  plantGrow: Object.freeze([
    "Tanahnya kering banget. Oke, aku coba cairan ini, ya.",
    "Langsung meresap... eh, tunasnya mulai tumbuh!",
    "Wah, ada Kunci Emas di tengah bunganya. Kamu niat sekali menyembunyikannya, Juu.",
  ]),
  plantGrown:
    "Tanamannya sudah hidup lagi. Warnanya jauh lebih cerah sekarang.",
  plantInspect:
    "Potnya kering. Tapi akar kecil di dalamnya seperti belum benar-benar menyerah.",
  keyClaimed:
    "Dapat. Kunci Emasnya masih hangat. Bentuknya pasti punya pasangan di kamar ini.",
  doorOpen:
    "Kuncinya pas. Oke... aku buka pintunya—",
  doorLocked:
    "Masih terkunci. Lubang kuncinya besar, jadi kuncinya pasti ada di kamar ini.",
  unknown:
    "Nggak ada petunjuk di sini. Cuma... entah kenapa, tempat ini terasa familiar.",
});

export function createPuzzleMachine({
  initialState = PUZZLE_STATE.SEARCHING_LETTER,
  onTransition = () => {},
} = {}) {
  if (!Object.hasOwn(PUZZLE_TRANSITIONS, initialState)) {
    throw new Error(`Puzzle state tidak dikenal: ${initialState}`);
  }
  let state = initialState;

  function can(event) {
    return Boolean(PUZZLE_TRANSITIONS[state]?.[event]);
  }

  function send(event, payload) {
    const nextState = PUZZLE_TRANSITIONS[state]?.[event];
    if (!nextState) return false;
    const previousState = state;
    state = nextState;
    onTransition({ event, previousState, state, payload });
    return true;
  }

  function reset() {
    const previousState = state;
    state = initialState;
    onTransition({
      event: "reset",
      previousState,
      state,
      payload: undefined,
    });
  }

  return {
    can,
    send,
    reset,
    get state() {
      return state;
    },
  };
}

const SEARCH_HINTS = Object.freeze({
  armchair:
    "Kursinya masih hangat, seperti baru dipakai. Tapi cuma ada bau buku tua di sini.",
  cat:
    "Tidurnya nyenyak banget. Ya sudah, aku nggak akan ganggu.",
  boots:
    "Ada tanah kering di solnya, tapi nggak ada jejak ke luar. Aneh.",
  painting:
    "Bukit di lukisan ini terasa familiar. Sapuan cahayanya lembut banget.",
  table:
    "Kopinya sudah dingin. Lingkaran cangkirnya masih baru, tapi nggak ada pesan di meja.",
  fireplace:
    "Api perapiannya terbuka dan panas. Kertas pasti nggak akan bertahan kalau didekatkan.",
  bird:
    "Burung kayu ini menghadap ke kiri. Tepat ke tumpukan yang sedikit bergeser... itu sengaja, kan, Juu?",
});

export function createPuzzleController({
  lifecycle,
  machine,
  dialogue,
  audio,
  effects,
  onComplete,
}) {
  const scope = lifecycle.child("puzzle");
  const scene = document.getElementById("scene-1");
  const furnished = document.getElementById("home-bg-furnished");
  const searchPrompt = document.getElementById("search-prompt");
  const objectiveStep = document.getElementById("puzzle-objective-step");
  const objectiveText = document.getElementById("puzzle-objective-text");
  const clueText = document.getElementById("puzzle-clue-text");
  const hintButton = document.getElementById("puzzle-hint-button");
  const rereadButton = document.getElementById("puzzle-reread-button");
  const progressDots = Array.from(
    document.querySelectorAll("[data-puzzle-progress-index]"),
  );
  const letter = document.getElementById("draggable-letter");
  const lantern = document.getElementById("item-lantern");
  const fireplaceFlame = document.getElementById("item-fireplace-flame");
  const books = document.getElementById("item-books");
  const bottle = document.getElementById("item-bottle");
  const plant = document.getElementById("item-plant");
  const door = document.getElementById("item-door");
  const popup = document.getElementById("letter-popup");
  const popupClose = document.querySelector(".letter-close-btn");
  const popupBackground = document.querySelector(".letter-popup-bg");
  const reward = document.getElementById("key-reward-container");
  const gameOver = document.getElementById("game-over-overlay");
  const gameOverRetry = document.getElementById("game-over-retry");
  const items = Array.from(document.querySelectorAll(".interactive-decor")).sort(
    (left, right) =>
      (Number.parseInt(right.style.zIndex, 10) || 2) -
      (Number.parseInt(left.style.zIndex, 10) || 2),
  );

  let searchEnabled = false;
  let interactionBusy = false;
  let hovered = null;
  let hitTestFrame = null;
  let pendingPointer = null;
  let dragFrame = null;
  let revealFrame = null;
  let burnOverlayTimer = null;
  let pendingDrag = null;
  let dragging = false;
  let dragOffset = null;
  let dragSceneRect = null;
  let dragLanternRect = null;
  let dragFireplaceRect = null;
  let dragLetterWidth = 0;
  let dragLetterHeight = 0;
  let dragLayoutLeft = 0;
  let dragLayoutTop = 0;
  let dragCurrentLeft = 0;
  let dragCurrentTop = 0;
  let dragOverLantern = false;
  let dragOverFireplace = false;
  let lastDragSparkle = 0;
  const itemRects = new Map();
  const itemHitPolygons = new Map();
  const hintUsage = new Map();
  const hintObservations = new Map();
  let itemRectsDirty = true;

  const stateProgress = Object.freeze({
    [PUZZLE_STATE.SEARCHING_LETTER]: 0,
    [PUZZLE_STATE.LETTER_FOUND]: 1,
    [PUZZLE_STATE.CLUE_REVEALED]: 2,
    [PUZZLE_STATE.POTION_COLLECTED]: 3,
    [PUZZLE_STATE.KEY_FOUND]: 4,
    [PUZZLE_STATE.GAME_OVER]: 1,
    [PUZZLE_STATE.COMPLETE]: 5,
  });

  function updateSceneFeedback() {
    const progress = stateProgress[machine.state] || 0;
    books?.classList.toggle("puzzle-resolved", progress >= 1);
    lantern?.classList.toggle("puzzle-resolved", progress >= 2);
    bottle?.classList.toggle("puzzle-resolved", progress >= 3);
    plant?.classList.toggle("puzzle-grown", progress >= 4);
    door?.classList.toggle("puzzle-unlocked", progress >= 5);
  }

  function updateHintButton() {
    if (!hintButton) return;
    const used = hintUsage.get(machine.state) || 0;
    const observedCount = hintObservations.get(machine.state)?.size || 0;
    const hint = getHintAvailability(machine.state, observedCount, used);
    hintButton.hidden = !hint.hasHint;

    if (hint.exhausted) {
      hintButton.textContent = "Petunjuk Dibaca";
      hintButton.setAttribute(
        "aria-label",
        "Petunjuk untuk jejak ini sudah dibaca",
      );
    } else if (!hint.unlocked) {
      hintButton.textContent = `Amati ${hint.remainingObservations} Benda`;
      hintButton.setAttribute(
        "aria-label",
        `Amati ${hint.remainingObservations} benda berbeda lagi untuk membuka petunjuk`,
      );
    } else {
      hintButton.textContent = "Lihat Petunjuk";
      hintButton.setAttribute(
        "aria-label",
        "Lihat satu petunjuk untuk jejak ini",
      );
    }

    hintButton.disabled =
      !searchEnabled ||
      machine.state === PUZZLE_STATE.COMPLETE ||
      !hint.available;
  }

  function canRereadLetter() {
    return (
      machine.state === PUZZLE_STATE.CLUE_REVEALED ||
      machine.state === PUZZLE_STATE.POTION_COLLECTED
    );
  }

  function updateRereadButton() {
    if (!rereadButton) return;
    const available = canRereadLetter();
    rereadButton.hidden = !available;
    rereadButton.disabled = !available || !searchEnabled;
  }

  function recordObservation(item) {
    const hints = PUZZLE_HINTS[machine.state] || [];
    if (!item || hints.length === 0) return;

    const previousSize = hintObservations.get(machine.state)?.size || 0;
    const observedCount = addHintObservation(
      hintObservations,
      machine.state,
      item,
    );
    if (observedCount !== previousSize) updateHintButton();
  }

  function updateGuide() {
    const guidance = PUZZLE_GUIDANCE[machine.state];
    if (!guidance) return;
    if (objectiveStep) objectiveStep.textContent = guidance.step;
    if (objectiveText) objectiveText.textContent = guidance.objective;
    if (clueText) {
      clueText.textContent = guidance.clue;
      clueText.classList.toggle("puzzle-clue-hidden", !guidance.clue);
    }
    const progress = stateProgress[machine.state] || 0;
    progressDots.forEach((dot, index) => {
      dot.classList.toggle("completed", index < progress);
      dot.classList.toggle(
        "active",
        machine.state !== PUZZLE_STATE.COMPLETE &&
          index === Math.min(progress, progressDots.length - 1),
      );
    });
    if (searchPrompt) searchPrompt.dataset.stage = machine.state;
    updateHintButton();
    updateRereadButton();
    updateSceneFeedback();
  }

  function advanceState(event, payload) {
    const changed = machine.send(event, payload);
    if (changed) updateGuide();
    return changed;
  }

  function setSearchEnabled(enabled) {
    searchEnabled = Boolean(enabled);
    furnished?.classList.toggle("search-active", searchEnabled);
    searchPrompt?.classList.toggle("search-prompt-hidden", !searchEnabled);
    updateHintButton();
    updateRereadButton();
    updateSceneFeedback();
  }

  function finishDialogue() {
    dialogue.hide();
    if (machine.state !== PUZZLE_STATE.COMPLETE) setSearchEnabled(true);
  }

  async function say(lines) {
    await dialogue.sequence(Array.isArray(lines) ? lines : [lines]);
    finishDialogue();
  }

  async function showHint(event) {
    event?.preventDefault();
    event?.stopPropagation();
    if (!searchEnabled || interactionBusy) return;
    const hints = PUZZLE_HINTS[machine.state] || [];
    if (!hints.length) return;
    const used = hintUsage.get(machine.state) || 0;
    const observedCount = hintObservations.get(machine.state)?.size || 0;
    const availability = getHintAvailability(
      machine.state,
      observedCount,
      used,
    );
    if (!availability.available) return;
    const hint = hints[used];
    hintUsage.set(machine.state, used + 1);
    interactionBusy = true;
    setSearchEnabled(false);
    try {
      await say(hint);
    } finally {
      interactionBusy = false;
    }
  }

  function refreshItemRects() {
    itemRects.clear();
    items.forEach((item) => {
      if (item.style.display !== "none") {
        itemRects.set(item, item.getBoundingClientRect());
      }
    });
    itemRectsDirty = false;
  }

  function readHitPolygon(item) {
    const source = item?.dataset?.hitPolygon?.trim();
    if (!source) return null;
    const points = source
      .split(/\s+/)
      .map((pair) => pair.split(",").map(Number))
      .filter(
        (point) =>
          point.length === 2 &&
          Number.isFinite(point[0]) &&
          Number.isFinite(point[1]),
      );
    return points.length >= 3 ? points : null;
  }

  function isInsideHitPolygon(item, clientX, clientY, rect) {
    const polygon = itemHitPolygons.get(item);
    if (!polygon) return true;
    if (rect.width <= 0 || rect.height <= 0) return false;

    const x = (clientX - rect.left) / rect.width;
    const y = (clientY - rect.top) / rect.height;
    let inside = false;

    for (
      let current = 0, previous = polygon.length - 1;
      current < polygon.length;
      previous = current++
    ) {
      const [currentX, currentY] = polygon[current];
      const [previousX, previousY] = polygon[previous];
      const crosses =
        currentY > y !== previousY > y &&
        x <
          ((previousX - currentX) * (y - currentY)) /
            (previousY - currentY) +
            currentX;
      if (crosses) inside = !inside;
    }

    return inside;
  }

  function findTarget(clientX, clientY) {
    if (itemRectsDirty) refreshItemRects();
    for (const item of items) {
      if (item.style.display === "none") continue;
      const rect = itemRects.get(item);
      if (!rect) continue;
      if (
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom &&
        isInsideHitPolygon(item, clientX, clientY, rect) &&
        !effects.isPixelTransparent(item, clientX, clientY, rect)
      ) {
        return item;
      }
    }
    return null;
  }

  function setHovered(target) {
    if (target === hovered) return;
    hovered?.classList.remove("hovered");
    target?.classList.add("hovered");
    hovered = target;
    if (scene) {
      scene.style.cursor = target ? "pointer" : "default";
    }
  }

  function queueHitTest(clientX, clientY) {
    pendingPointer = { clientX, clientY };
    if (hitTestFrame !== null) return;
    hitTestFrame = scope.animationFrame(() => {
      hitTestFrame = null;
      if (!searchEnabled || !pendingPointer) {
        setHovered(null);
        return;
      }
      setHovered(findTarget(pendingPointer.clientX, pendingPointer.clientY));
    });
  }

  function revealLetter() {
    if (!advanceState(PUZZLE_EVENT.REVEAL_CLUE)) return false;
    setSearchEnabled(false);
    showLetterPopup();
    letter?.classList.add("draggable-letter-hidden");
    if (letter) {
      // Keep the pointer-capture element in the layout until the pointer event
      // has completely returned. Removing it synchronously during pointerup
      // can cause an expensive retarget/layout cycle in Chromium.
      letter.style.pointerEvents = "none";
      letter.style.removeProperty("opacity");
      letter.tabIndex = -1;
      letter.setAttribute("aria-hidden", "true");
    }
    audio.playEnvelopeOpen();
    return true;
  }

  function showLetterPopup() {
    popup?.classList.remove("letter-popup-hidden");
    popup?.setAttribute("aria-hidden", "false");
    if (popupClose) {
      popupClose.tabIndex = 0;
      focusAfterPaint(popupClose, () =>
        popup?.getAttribute("aria-hidden") === "false",
      );
    }
  }

  function focusAfterPaint(element, isStillVisible = () => true) {
    scope.animationFrame(() => {
      scope.animationFrame(() => {
        if (
          scope.disposed ||
          !element?.isConnected ||
          !isStillVisible()
        ) {
          return;
        }
        element.focus({ preventScroll: true });
      });
    });
  }

  function nextRenderFrame() {
    if (scope.disposed || document.visibilityState === "hidden") {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      let settled = false;
      let frameId = null;
      let removeDisposeCleanup = () => {};
      const finish = () => {
        if (settled) return;
        settled = true;
        scope.cancelAnimationFrame(frameId);
        removeDisposeCleanup();
        resolve();
      };
      removeDisposeCleanup = scope.add(finish);
      frameId = scope.animationFrame(finish);
    });
  }

  function rereadLetter(event) {
    event?.preventDefault();
    event?.stopPropagation();
    if (!searchEnabled || interactionBusy || !canRereadLetter()) return;
    setSearchEnabled(false);
    showLetterPopup();
  }

  function closeLetterPopup(event) {
    event?.preventDefault();
    event?.stopPropagation();
    popup?.classList.add("letter-popup-hidden");
    popup?.setAttribute("aria-hidden", "true");
    if (popupClose) popupClose.tabIndex = -1;
    if (machine.state !== PUZZLE_STATE.COMPLETE) setSearchEnabled(true);
  }

  async function growPlantVisual() {
    if (!plant) return;
    const grownSource = plant.dataset.grownSrc;
    if (!grownSource || plant.getAttribute("src") === grownSource) return;

    plant.classList.add("plant-awakening");
    await new Promise((resolve) => scope.timeout(resolve, 280));
    plant.src = grownSource;
    try {
      await plant.decode?.();
    } catch (error) {
      // refreshPixelMask also waits for the image load when decode is rejected.
    }
    plant.classList.remove("plant-awakening");
    plant.classList.add("plant-growth-reveal");
    plant.title = "Tanaman yang Tumbuh";
    plant.setAttribute("aria-label", "Tanaman yang Tumbuh");
    await effects.refreshPixelMask(plant);
    itemRectsDirty = true;
    scope.timeout(() => plant.classList.remove("plant-growth-reveal"), 1100);
  }

  function onceActivate(element) {
    return new Promise((resolve) => {
      let settled = false;
      let removeClick = () => {};
      let removeKeydown = () => {};
      const finish = (event) => {
        if (
          event.type === "keydown" &&
          event.key !== "Enter" &&
          event.key !== " "
        ) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        if (settled) return;
        settled = true;
        removeClick();
        removeKeydown();
        resolve();
      };
      removeClick = scope.listen(element, "click", finish);
      removeKeydown = scope.listen(element, "keydown", finish);
    });
  }

  async function handleItem(item) {
    if (!searchEnabled || interactionBusy) return;
    interactionBusy = true;
    setSearchEnabled(false);
    recordObservation(item);

    try {
      if (item === "books") {
        if (machine.state === PUZZLE_STATE.SEARCHING_LETTER) {
          audio.playEnvelopeFly();
          await effects.animateEnvelope();
          advanceState(PUZZLE_EVENT.FIND_LETTER);
          await say(PUZZLE_DIALOGUE.letterFound);
        } else {
          await say(PUZZLE_DIALOGUE.booksAfterLetter);
        }
      } else if (item === "lantern") {
        if (machine.state === PUZZLE_STATE.LETTER_FOUND) {
          await say(PUZZLE_DIALOGUE.lanternWithLetter);
        } else {
          await say(PUZZLE_DIALOGUE.lanternIdle);
        }
      } else if (item === "bottle") {
        if (machine.state === PUZZLE_STATE.CLUE_REVEALED) {
          await dialogue.sequence(PUZZLE_DIALOGUE.potionTake);
          advanceState(PUZZLE_EVENT.TAKE_POTION);
          audio.playPotionTake();
          if (bottle) {
            bottle.style.transition = "opacity .5s";
            bottle.style.opacity = "0";
            scope.timeout(() => {
              bottle.style.display = "none";
              itemRects.delete(bottle);
            }, 500);
          }
          finishDialogue();
        } else if (
          machine.state === PUZZLE_STATE.POTION_COLLECTED ||
          machine.state === PUZZLE_STATE.KEY_FOUND
        ) {
          await say(PUZZLE_DIALOGUE.potionOwned);
        } else {
          await say(PUZZLE_DIALOGUE.potionInspect);
        }
      } else if (item === "plant") {
        if (machine.state === PUZZLE_STATE.POTION_COLLECTED) {
          await dialogue.play(PUZZLE_DIALOGUE.plantGrow[0]);
          audio.playPlantGrowth();
          await growPlantVisual();
          await dialogue.sequence(PUZZLE_DIALOGUE.plantGrow.slice(1));
          advanceState(PUZZLE_EVENT.GROW_PLANT);
          dialogue.hide();
          if (reward) reward.dataset.revealPhase = "preparing";
          // State/UI, overlay, dan sparkle sengaja dipisah menjadi tiga paint.
          // Ini mencegah raster PNG HD, komposisi overlay, dan node partikel
          // bertumpuk pada frame yang sama ketika kunci ditemukan.
          await nextRenderFrame();
          if (scope.disposed) return;
          audio.playKeyReveal();
          reward?.classList.remove("key-reward-hidden");
          if (reward) {
            reward.tabIndex = 0;
            reward.setAttribute("aria-hidden", "false");
            reward.dataset.revealPhase = "visible";
            focusAfterPaint(
              reward,
              () => reward.getAttribute("aria-hidden") === "false",
            );
            const rewardActivation = onceActivate(reward);
            await nextRenderFrame();
            if (scope.disposed) return;
            effects.spawnGoldSparkles();
            await rewardActivation;
            reward.classList.add("key-reward-hidden");
            reward.tabIndex = -1;
            reward.setAttribute("aria-hidden", "true");
            reward.dataset.revealPhase = "claimed";
          } else {
            effects.spawnGoldSparkles();
          }
          await say(PUZZLE_DIALOGUE.keyClaimed);
        } else if (machine.state === PUZZLE_STATE.KEY_FOUND) {
          await say(PUZZLE_DIALOGUE.plantGrown);
        } else {
          await say(PUZZLE_DIALOGUE.plantInspect);
        }
      } else if (item === "door") {
        if (machine.state === PUZZLE_STATE.KEY_FOUND) {
          advanceState(PUZZLE_EVENT.UNLOCK_DOOR);
          audio.playDoorUnlock();
          await dialogue.play(PUZZLE_DIALOGUE.doorOpen);
          dialogue.hide();
          await Promise.all([
            dialogue.release({ gradual: true }),
            onComplete?.(),
          ]);
        } else {
          await say(PUZZLE_DIALOGUE.doorLocked);
        }
      } else {
        await say(SEARCH_HINTS[item] || PUZZLE_DIALOGUE.unknown);
      }
    } finally {
      interactionBusy = false;
    }
  }

  function itemName(element) {
    return (
      element?.getAttribute("data-item") ||
      element?.id?.replace("item-", "") ||
      ""
    );
  }

  function eventCameFromLetter(event) {
    return Boolean(letter && event.target && letter.contains(event.target));
  }

  function isOverPixelTarget(target, rect, clientX, clientY) {
    return Boolean(
      target &&
        rect &&
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom &&
        !effects.isPixelTransparent(target, clientX, clientY, rect),
    );
  }

  function burnLetter() {
    recordObservation("fireplace");
    if (!advanceState(PUZZLE_EVENT.BURN_LETTER)) return false;
    audio.playLetterBurn();
    setSearchEnabled(false);
    setHovered(null);
    document.body.dataset.gameState = "game-over";
    letter?.classList.add("draggable-letter-burning");
    letter?.setAttribute("aria-hidden", "true");
    if (letter) letter.tabIndex = -1;
    fireplaceFlame?.classList.add("fire-consuming-letter");

    scope.clearTimeout(burnOverlayTimer);
    burnOverlayTimer = scope.timeout(() => {
      burnOverlayTimer = null;
      letter?.classList.add("draggable-letter-hidden");
      gameOver?.classList.remove("game-over-hidden");
      gameOver?.setAttribute("aria-hidden", "false");
      if (gameOverRetry) {
        gameOverRetry.tabIndex = 0;
        gameOverRetry.focus();
      }
    }, 720);
    return true;
  }

  function retryBurnedLetter(event) {
    event?.preventDefault();
    event?.stopPropagation();
    scope.clearTimeout(burnOverlayTimer);
    burnOverlayTimer = null;
    if (!advanceState(PUZZLE_EVENT.RETRY_LETTER)) return;

    gameOver?.classList.add("game-over-hidden");
    gameOver?.setAttribute("aria-hidden", "true");
    if (gameOverRetry) gameOverRetry.tabIndex = -1;
    fireplaceFlame?.classList.remove(
      "fire-consuming-letter",
      "letter-danger-target",
    );
    if (letter) {
      letter.classList.remove(
        "draggable-letter-burning",
        "draggable-letter-hidden",
      );
      letter.style.removeProperty("left");
      letter.style.removeProperty("top");
      letter.style.removeProperty("bottom");
      letter.style.removeProperty("opacity");
      letter.style.removeProperty("transform");
      letter.style.removeProperty("transition");
      letter.style.removeProperty("pointer-events");
      letter.style.cursor = "grab";
      letter.tabIndex = 0;
      letter.setAttribute("aria-hidden", "false");
    }
    document.body.dataset.gameState = "playing";
    setSearchEnabled(true);
  }

  function renderDrag(timestamp) {
    dragFrame = null;
    if (!dragging || !pendingDrag || !dragSceneRect || !letter) return;
    const { clientX, clientY } = pendingDrag;
    let left = clientX - dragSceneRect.left - dragOffset.x;
    let top = clientY - dragSceneRect.top - dragOffset.y;
    left = Math.max(0, Math.min(left, dragSceneRect.width - dragLetterWidth));
    top = Math.max(0, Math.min(top, dragSceneRect.height - dragLetterHeight));
    dragCurrentLeft = left;
    dragCurrentTop = top;
    letter.style.transform =
      `translate3d(${left - dragLayoutLeft}px, ${top - dragLayoutTop}px, 0) ` +
      "scale(1.1) rotate(5deg)";

    if (timestamp - lastDragSparkle >= 70) {
      lastDragSparkle = timestamp;
      effects.spawnDragSparkle(
        left + dragLetterWidth / 2,
        top + dragLetterHeight / 2,
      );
    }

    const overLantern = isOverPixelTarget(
      lantern,
      dragLanternRect,
      clientX,
      clientY,
    );
    const overFireplace = isOverPixelTarget(
      fireplaceFlame,
      dragFireplaceRect,
      clientX,
      clientY,
    );
    if (lantern && overLantern !== dragOverLantern) {
      dragOverLantern = overLantern;
      lantern.style.filter = overLantern
        ? "brightness(1.5) drop-shadow(0 0 15px #ffd700)"
        : "";
    }
    if (overFireplace !== dragOverFireplace) {
      dragOverFireplace = overFireplace;
      fireplaceFlame?.classList.toggle(
        "letter-danger-target",
        overFireplace,
      );
    }
  }

  function queueDrag(event) {
    if (!dragging) return;
    pendingDrag = { clientX: event.clientX, clientY: event.clientY };
    if (dragFrame === null) dragFrame = scope.animationFrame(renderDrag);
  }

  function endDrag(event) {
    event.preventDefault();
    event.stopPropagation();
    if (!dragging || !letter) return;
    dragging = false;
    scope.cancelAnimationFrame(dragFrame);
    dragFrame = null;
    pendingDrag = null;
    letter.releasePointerCapture?.(event.pointerId);
    letter.style.cursor = "grab";
    letter.style.opacity = "1";
    letter.style.transition = "";
    const image = letter.querySelector("img");
    if (image) image.style.filter = "";
    if (dragOverLantern && lantern) lantern.style.filter = "";
    if (dragOverFireplace) {
      fireplaceFlame?.classList.remove("letter-danger-target");
    }
    dragOverLantern = false;
    dragOverFireplace = false;

    const burned = isOverPixelTarget(
      fireplaceFlame,
      dragFireplaceRect || fireplaceFlame?.getBoundingClientRect(),
      event.clientX,
      event.clientY,
    );
    const dropped = isOverPixelTarget(
      lantern,
      dragLanternRect || lantern?.getBoundingClientRect(),
      event.clientX,
      event.clientY,
    );
    if (burned || dropped) {
      letter.style.left = `${dragCurrentLeft}px`;
      letter.style.top = `${dragCurrentTop}px`;
    }
    letter.style.removeProperty("transform");
    letter.classList.remove("draggable-letter-dragging");
    if (burned) {
      letter.style.pointerEvents = "none";
      burnLetter();
    } else if (dropped) {
      // End pointer capture first, then reveal on the next paint. Blocking
      // search immediately also prevents the synthetic click after pointerup
      // from activating the lantern or another hotspot underneath.
      setSearchEnabled(false);
      letter.style.pointerEvents = "none";
      revealFrame = scope.animationFrame(() => {
        revealFrame = null;
        revealLetter();
      });
    } else {
      letter.style.removeProperty("left");
      letter.style.removeProperty("top");
      letter.style.removeProperty("bottom");
    }
    dragOffset = null;
    dragSceneRect = null;
    dragLanternRect = null;
    dragFireplaceRect = null;
    dragLetterWidth = 0;
    dragLetterHeight = 0;
  }

  function initDrag() {
    if (!letter || !scene || !lantern) return;
    letter.style.touchAction = "none";

    const isolateLetterHover = (event) => {
      event.stopPropagation();
      setHovered(null);
    };

    scope.listen(letter, "pointerover", isolateLetterHover);
    scope.listen(letter, "mouseover", isolateLetterHover);
    scope.listen(letter, "mousemove", isolateLetterHover);
    scope.listen(letter, "pointerdown", (event) => {
      event.preventDefault();
      event.stopPropagation();
      setHovered(null);
      if (machine.state !== PUZZLE_STATE.LETTER_FOUND) return;
      dragging = true;
      const rect = letter.getBoundingClientRect();
      dragSceneRect = scene.getBoundingClientRect();
      dragLanternRect = lantern.getBoundingClientRect();
      dragFireplaceRect = fireplaceFlame?.getBoundingClientRect() || null;
      dragOffset = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      dragLetterWidth = rect.width;
      dragLetterHeight = rect.height;
      dragLayoutLeft = rect.left - dragSceneRect.left;
      dragLayoutTop = rect.top - dragSceneRect.top;
      dragCurrentLeft = dragLayoutLeft;
      dragCurrentTop = dragLayoutTop;
      dragOverLantern = false;
      dragOverFireplace = false;
      lastDragSparkle = 0;
      letter.setPointerCapture?.(event.pointerId);
      letter.style.left = `${dragLayoutLeft}px`;
      letter.style.top = `${dragLayoutTop}px`;
      letter.style.bottom = "auto";
      letter.style.opacity = "0.9";
      letter.style.cursor = "grabbing";
      letter.style.transition = "none";
      letter.classList.add("draggable-letter-dragging");
    });
    scope.listen(letter, "pointermove", (event) => {
      event.stopPropagation();
      setHovered(null);
      if (!dragging) return;
      event.preventDefault();
      queueDrag(event);
    });
    scope.listen(letter, "pointerup", endDrag);
    scope.listen(letter, "pointercancel", endDrag);
    scope.listen(letter, "click", (event) => {
      event.preventDefault();
      event.stopPropagation();
    });
  }

  function init() {
    document.body.dataset.puzzleStage = machine.state;
    document.body.dataset.gameState = "playing";
    updateGuide();
    reward?.setAttribute("aria-hidden", "true");
    gameOver?.setAttribute("aria-hidden", "true");
    for (const item of items) {
      const hitPolygon = readHitPolygon(item);
      if (hitPolygon) itemHitPolygons.set(item, hitPolygon);
      item.style.pointerEvents = "none";
      item.tabIndex = 0;
      item.setAttribute("role", "button");
      item.setAttribute(
        "aria-label",
        item.getAttribute("title") || "Periksa benda",
      );
      scope.listen(item, "keydown", (event) => {
        if (
          !searchEnabled ||
          (event.key !== "Enter" && event.key !== " ")
        ) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        handleItem(itemName(item));
      });
    }

    scope.listen(scene, "mousemove", (event) => {
      if (eventCameFromLetter(event)) {
        setHovered(null);
        return;
      }
      queueHitTest(event.clientX, event.clientY);
    });
    scope.listen(scene, "click", (event) => {
      if (eventCameFromLetter(event)) return;
      if (!searchEnabled || event.defaultPrevented) return;
      const target = findTarget(event.clientX, event.clientY);
      if (target) handleItem(itemName(target));
    });
    scope.listen(scene, "mouseleave", () => setHovered(null));
    scope.listen(window, "resize", () => {
      itemRectsDirty = true;
    });

    const stopPopupBubbling = (event) => event.stopPropagation();
    scope.listen(popup, "click", stopPopupBubbling);
    scope.listen(popup, "pointerdown", stopPopupBubbling);
    scope.listen(popupBackground, "click", closeLetterPopup);
    scope.listen(popupClose, "click", closeLetterPopup);
    scope.listen(popupClose, "keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") closeLetterPopup(event);
    });
    scope.listen(popup, "keydown", (event) => {
      if (event.key === "Escape") closeLetterPopup(event);
    });
    scope.listen(hintButton, "pointerdown", (event) => {
      event.stopPropagation();
    });
    scope.listen(hintButton, "click", showHint);
    scope.listen(rereadButton, "pointerdown", (event) => {
      event.stopPropagation();
    });
    scope.listen(rereadButton, "click", rereadLetter);
    const stopGameOverBubbling = (event) => event.stopPropagation();
    scope.listen(gameOver, "pointerdown", stopGameOverBubbling);
    scope.listen(gameOver, "click", stopGameOverBubbling);
    scope.listen(gameOverRetry, "click", retryBurnedLetter);
    initDrag();
  }

  async function prepare({ signal = null } = {}) {
    await effects.preparePixelMasks(items, { signal });
  }

  async function prepareVisualLayers({ signal = null } = {}) {
    // Popup surat memiliki background parchment yang terbukti menimbulkan
    // first-use spike. Overlay key sengaja tidak dipaint di sini karena
    // backdrop-filter layar penuhnya dapat meninggalkan layer GPU mahal.
    const layers = [popup].filter(Boolean);
    if (!layers.length || signal?.aborted) return;
    layers.forEach((layer) => layer.classList.add("puzzle-layer-prewarm"));
    try {
      await new Promise((resolve) => {
        let settled = false;
        let firstFrame = null;
        let secondFrame = null;
        const finish = () => {
          if (settled) return;
          settled = true;
          scope.cancelAnimationFrame(firstFrame);
          scope.cancelAnimationFrame(secondFrame);
          signal?.removeEventListener("abort", finish);
          resolve();
        };
        signal?.addEventListener("abort", finish, { once: true });
        firstFrame = scope.animationFrame(() => {
          if (signal?.aborted) return finish();
          secondFrame = scope.animationFrame(finish);
        });
      });
    } finally {
      layers.forEach((layer) =>
        layer.classList.remove("puzzle-layer-prewarm"),
      );
    }
  }

  async function start() {
    itemRectsDirty = true;
    await dialogue.sequence(PUZZLE_DIALOGUE.intro);
    dialogue.hide();
    setSearchEnabled(true);
  }

  function dispose() {
    setSearchEnabled(false);
    setHovered(null);
    scope.cancelAnimationFrame(revealFrame);
    revealFrame = null;
    scope.clearTimeout(burnOverlayTimer);
    burnOverlayTimer = null;
    scope.dispose();
  }

  return {
    init,
    prepare,
    prepareVisualLayers,
    start,
    handleItem,
    dispose,
  };
}
