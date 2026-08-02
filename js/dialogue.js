import { ASSETS } from "./preloader.js?v=modular-105";
import { createCharacterSequencePlayer } from "./character-sequence.js?v=modular-105";

const TYPEWRITER_MIN_PAINT_INTERVAL_MS = 64;

export function createDialogueController({ lifecycle }) {
  const scope = lifecycle.child("dialogue");
  const container = document.getElementById("dialogue-container");
  const box = document.getElementById("dialogue-box");
  const textElement = document.getElementById("dialogue-text");
  const prompt = document.querySelector(".dialogue-prompt");
  const blocker = document.getElementById("dialogue-blocker");
  const mica = document.getElementById("char-mica-animation");
  const micaPlayer = createCharacterSequencePlayer({
    lifecycle: scope,
    target: mica,
    packs: ASSETS.micaPacks,
    fps: 24,
    decodeConcurrency: 2,
    decodeAhead: 18,
    maxCachedFramesPerMode: 32,
  });

  let active = null;
  let typingTimer = null;
  let typingFrame = null;
  let micaStopTimer = null;
  let talking = false;

  function setMicaSource() {
    if (!mica) return;
    micaPlayer.play(talking ? "talk" : "idle");
  }

  function showMica() {
    if (!mica) return;
    scope.clearTimeout(micaStopTimer);
    micaStopTimer = null;
    mica.classList.remove("dialogue-hidden");
    setMicaSource();
  }

  function setTalking(nextTalking) {
    talking = Boolean(nextTalking);
    if (mica && !mica.classList.contains("dialogue-hidden")) setMicaSource();
  }

  function stopTyping() {
    scope.clearTimeout(typingTimer);
    scope.cancelAnimationFrame(typingFrame);
    typingTimer = null;
    typingFrame = null;
  }

  function completeTyping() {
    if (!active?.typing) return;
    stopTyping();
    textElement.textContent = active.text;
    active.typing = false;
    setTalking(false);
    if (prompt) prompt.style.display = "block";
  }

  function advance(event) {
    event?.preventDefault();
    event?.stopPropagation();
    if (!active) return;
    if (active.typing) {
      completeTyping();
      return;
    }
    const resolve = active.resolve;
    active = null;
    resolve();
  }

  function play(text, { speed = 40 } = {}) {
    if (!container || !textElement) return Promise.resolve();
    if (active) {
      stopTyping();
      active.resolve();
      active = null;
    }

    container.classList.remove("dialogue-hidden");
    blocker?.classList.add("active");
    textElement.textContent = "";
    if (prompt) prompt.style.display = "none";
    talking = true;
    showMica();

    return new Promise((resolve) => {
      active = {
        text,
        resolve,
        typing: true,
        index: 0,
        startedAt: performance.now(),
      };

      const typeNext = (timestamp = performance.now()) => {
        typingFrame = null;
        if (!active) return;
        const targetIndex = Math.min(
          active.text.length,
          Math.max(
            1,
            Math.floor((timestamp - active.startedAt) / speed) + 1,
          ),
        );
        if (targetIndex > active.index) {
          active.index = targetIndex;
          // Hindari membaca textContent lalu menambah satu karakter. Satu
          // assignment per paint mengurangi layout yang bertabrakan dengan
          // canvas Mica 24 FPS.
          textElement.textContent = active.text.slice(0, active.index);
        }
        if (active.index >= active.text.length) {
          active.typing = false;
          typingTimer = null;
          setTalking(false);
          if (prompt) prompt.style.display = "block";
          return;
        }
        typingTimer = scope.timeout(() => {
          typingTimer = null;
          typingFrame = scope.animationFrame(typeNext);
        }, Math.max(TYPEWRITER_MIN_PAINT_INTERVAL_MS, speed));
      };
      typeNext();
    });
  }

  async function sequence(lines, options) {
    for (const line of lines) await play(line, options);
  }

  function hide() {
    stopTyping();
    if (active) {
      active.resolve();
      active = null;
    }
    container?.classList.add("dialogue-hidden");
    blocker?.classList.remove("active");
    talking = false;
    if (mica) {
      mica.classList.add("dialogue-hidden");
      scope.clearTimeout(micaStopTimer);
      micaStopTimer = scope.timeout(() => {
        if (!mica.classList.contains("dialogue-hidden")) return;
        micaPlayer.pause();
        micaStopTimer = null;
      }, 550);
    }
  }

  function prepare() {
    return micaPlayer.prepare();
  }

  async function prewarm() {
    await micaPlayer.prewarm();
    if (mica) mica.dataset.prewarmed = "true";
  }

  function release(options = undefined) {
    const released = micaPlayer.release(options);
    if (mica) delete mica.dataset.prewarmed;
    return released;
  }

  function init() {
    scope.listen(box, "click", advance);
    scope.listen(blocker, "click", advance);
  }

  function dispose() {
    hide();
    micaPlayer.dispose();
    scope.dispose();
  }

  return {
    init,
    prepare,
    prewarm,
    play,
    sequence,
    hide,
    setTalking,
    release,
    dispose,
  };
}
