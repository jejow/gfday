import { createLifecycle } from "./lifecycle.js?v=modular-105";
import { createAudioController } from "./audio.js?v=modular-107";
import { createPreloader } from "./preloader.js?v=modular-105";
import { createDialogueController } from "./dialogue.js?v=modular-105";
import { createEffectsController } from "./effects.js?v=modular-107";
import {
  createPuzzleController,
  createPuzzleMachine,
} from "./puzzle.js?v=modular-105";
import { createSceneController } from "./scene.js?v=modular-107";
import {
  createLibraryController,
  createLibraryMachine,
} from "./library.js?v=modular-105";
import { createFinalGiftController } from "./final-gift.js?v=modular-107";

async function bootstrap() {
  const lifecycle = createLifecycle("mica-game");
  const audio = createAudioController({ lifecycle });
  const preloader = createPreloader({ lifecycle });
  const effects = createEffectsController({ lifecycle });
  const dialogue = createDialogueController({ lifecycle });
  const finalGift = createFinalGiftController({ lifecycle, audio });
  const puzzleMachine = createPuzzleMachine({
    onTransition: ({ state }) => {
      document.body.dataset.puzzleStage = state;
    },
  });
  const libraryMachine = createLibraryMachine({
    onTransition: ({ state }) => {
      document.body.dataset.libraryStage = state;
    },
  });

  let scene = null;
  const library = createLibraryController({
    lifecycle,
    machine: libraryMachine,
    dialogue,
    audio,
    effects,
    onComplete: (options) => scene?.showEnding(options),
  });
  const puzzle = createPuzzleController({
    lifecycle,
    machine: puzzleMachine,
    dialogue,
    audio,
    effects,
    onComplete: () => scene?.enterLibrary(),
  });
  scene = createSceneController({
    lifecycle,
    audio,
    effects,
    onPrepareHome: () => dialogue.prewarm(),
    onHomePrepared: () => {
      if (disposed) return;
      // Byte WAV sudah berada di cache. Tunggu decode frame awal karakter
      // selesai, lalu decode SFX satu per satu tanpa memperpanjang transisi.
      void audio.prepare().catch((error) => {
        console.warn("Sebagian efek suara tidak dapat disiapkan:", error);
      });
    },
    onHomeMemoryReleased: async () => {
      await preloader.refreshInteractionImages();
      await puzzle.prepareVisualLayers();
    },
    onEnterHome: () => {
      puzzle.start();
      // Scene 2 dipanaskan ketika pemain sudah berada di puzzle kamar. Dengan
      // begitu klik pintu tidak perlu menunggu decode gambar dan pixel mask.
      lifecycle.timeout(() => {
        if (disposed) return;
        void library.prepare().catch((error) => {
          console.warn("Perpustakaan belum selesai disiapkan:", error);
        });
      }, 2200);
    },
    onPrepareLibrary: () => library.prepare(),
    onEnterLibrary: async () => {
      await library.start();
      if (!disposed) void finalGift.prepare();
    },
    onShowFinalGift: () => finalGift.show(),
  });

  audio.init();
  dialogue.init();
  puzzle.init();
  library.init();
  scene.init();
  finalGift.init();

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scene.dispose();
    library.dispose();
    puzzle.dispose();
    dialogue.dispose();
    effects.dispose();
    preloader.dispose();
    finalGift.dispose();
    audio.dispose();
    lifecycle.dispose();
  };
  lifecycle.listen(window, "pagehide", dispose, { once: true });

  await preloader.loadAll({
    prepareSteps: [
      {
        label: "Merangkai frame opening...",
        weight: 40,
        timeoutMs: 90000,
        run: (report, { signal }) =>
          scene.prepare(({ done, total }) => {
            report(
              done / total,
              `Merangkai frame opening ${done}/${total}...`,
            );
          }, { signal }),
      },
      {
        label: "Membaca bentuk benda di kamar...",
        weight: 4,
        timeoutMs: 15000,
        run: (_report, { signal }) => puzzle.prepare({ signal }),
      },
      {
        label: "Menjernihkan gambar kamar...",
        weight: 6,
        timeoutMs: 45000,
        run: (report, context) =>
          preloader.prepareStaticImages(report, context),
      },
      {
        label: "Menghangatkan lembar surat...",
        weight: 2,
        timeoutMs: 15000,
        run: (_report, { signal }) =>
          puzzle.prepareVisualLayers({ signal }),
      },
      {
        label: "Menyiapkan cahaya kamar...",
        weight: 2,
        timeoutMs: 15000,
        run: (_report, { signal }) =>
          scene.prepareHomeComposite({ signal }),
      },
    ],
  });
  if (!disposed) {
    void scene.startProlog();
  }
}

bootstrap().catch((error) => {
  console.error("A Letter for Mica gagal dimulai:", error);
  const status = document.getElementById("loading-status");
  if (status) {
    status.textContent =
      "Jalan menuju dunia mimpi belum terbuka. Muat ulang halaman untuk mencoba lagi.";
  }
});
