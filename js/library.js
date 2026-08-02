import { yieldToMainThread } from "./animation.js?v=modular-105";
import { wait } from "./lifecycle.js?v=modular-105";

export const LIBRARY_LAYOUT_WIDTH = 1672;
export const LIBRARY_LAYOUT_HEIGHT = 941;

export const LIBRARY_RUNTIME_LAYOUT = Object.freeze([
  Object.freeze({
    id: "shelf-left",
    elementId: "library-shelf-light",
    x: 378.1660582549664,
    y: 270.5905251950559,
    width: 242.83029127483144,
    height: 387.2989455775792,
    rotation: 0,
    z: 10,
  }),
  Object.freeze({
    id: "shelf-center-target",
    elementId: "library-target-shelf",
    x: 709.6678834900674,
    y: 323.09886123315135,
    width: 248.49817476489878,
    height: 324.5690445908882,
    rotation: 0,
    z: 11,
  }),
  Object.freeze({
    id: "shelf-right",
    elementId: "library-shelf-shadow",
    x: 1053.6678834900674,
    y: 305.6530359355637,
    width: 260,
    height: 359,
    rotation: 0,
    z: 10,
  }),
  Object.freeze({
    id: "wooden-bird",
    elementId: "library-wooden-bird",
    x: 688.3350942321385,
    y: 673.162054213535,
    width: 101.38,
    height: 57.72,
    rotation: 0,
    z: 36,
  }),
  Object.freeze({
    id: "catalog-desk",
    elementId: "library-catalog-desk",
    x: 609.8339417450337,
    y: 708.5018587360595,
    width: 435,
    height: 229,
    rotation: 0,
    z: 30,
  }),
  Object.freeze({
    id: "reading-chair",
    elementId: "library-reading-chair",
    x: -0.9963495297976124,
    y: 511.9671720446429,
    width: 223.40100113708337,
    height: 289.3574871870794,
    rotation: 0,
    z: 22,
  }),
  Object.freeze({
    id: "reading-lamp-table",
    elementId: "library-reading-lamp",
    x: 198.88755724060448,
    y: 573.621223237068,
    width: 131.2173077765868,
    height: 228.20401352449878,
    rotation: 0,
    z: 23,
  }),
  Object.freeze({
    id: "window-fern",
    elementId: "library-window-fern",
    x: 289.84329581308526,
    y: 475.3185104272813,
    width: 87.20467333938645,
    height: 113.36607534120238,
    rotation: 0,
    z: 20,
  }),
  Object.freeze({
    id: "pressed-flower-table",
    elementId: "library-flower-book",
    x: 21,
    y: 767.1660470879801,
    width: 321,
    height: 175,
    rotation: 0,
    z: 32,
  }),
  Object.freeze({
    id: "return-book-cart",
    elementId: "library-return-cart",
    x: 1272.3357669801348,
    y: 639.0037174721189,
    width: 273,
    height: 279,
    rotation: 0,
    z: 26,
  }),
  Object.freeze({
    id: "rolling-ladder",
    elementId: "library-rolling-ladder",
    x: 1409.8527309483288,
    y: 272.8574933585323,
    width: 247.10969064508038,
    height: 428.9653071371309,
    rotation: 1.1065317457421553,
    z: 18,
  }),
  Object.freeze({
    id: "silent-wall-clock",
    elementId: "library-silent-clock",
    x: 1326,
    y: 331,
    width: 70,
    height: 111,
    rotation: 0,
    z: 16,
  }),
]);

// [row, index, panel, left%, top%, width%, height%, source width, source height, target]
// Generated from scene2_library_modular_v2/book-sequence-manifest.json.  Keeping
// the geometry here makes all 35 books move with their own shelf half while the
// secret passage opens, without an extra JSON request during startup.
export const LIBRARY_BOOK_SEQUENCE = Object.freeze([
  ["top", 1, "left", 21.370968, 13.407029, 14.487028, 15.759637, 125, 417, false],
  ["top", 2, "left", 34.722679, 14.427438, 14.487028, 14.739229, 128, 390, false],
  ["top", 3, "left", 48.370639, 15.63681, 14.487028, 13.529856, 89, 358, false],
  ["top", 4, "left", 58.16738, 14.314059, 14.487028, 14.852608, 124, 393, false],
  ["top", 5, "left", 71.420342, 12.726757, 14.487028, 16.439909, 130, 435, false],
  ["top", 6, "left", 85.2658, 14.616402, 14.487028, 14.550265, 108, 385, false],
  ["top", 7, "right", -3.061224, 14.843159, 14.487028, 14.323507, 119, 379, false],
  ["top", 8, "right", 9.697992, 14.314059, 14.487028, 14.852608, 125, 393, false],
  ["top", 9, "right", 23.049704, 15.069917, 14.487028, 14.09675, 92, 373, false],
  ["top", 10, "right", 33.142693, 14.616402, 14.487028, 14.550265, 119, 385, false],
  ["top", 11, "right", 45.901909, 14.314059, 14.487028, 14.852608, 111, 393, false],
  ["top", 12, "right", 57.871132, 15.447846, 14.487028, 13.718821, 83, 363, false],
  ["top", 13, "right", 67.075379, 12.726757, 14.487028, 16.439909, 117, 435, false],
  ["middle", 1, "left", 21.370968, 35.679623, 18.994976, 17.715439, 206, 502, false],
  ["middle", 2, "left", 41.374008, 36.985342, 14.487028, 16.409719, 157, 465, false],
  ["middle", 3, "left", 56.858826, 35.856071, 22.03786, 17.53899, 239, 497, true],
  ["middle", 4, "left", 79.099916, 37.091212, 14.487028, 16.30385, 120, 462, false],
  ["middle", 5, "right", -6.41248, 36.808894, 17.519638, 16.586168, 190, 470, false],
  ["middle", 6, "right", 10.505552, 36.03252, 17.980681, 17.362542, 195, 492, false],
  ["middle", 7, "right", 29.494298, 36.03252, 20.931357, 17.362542, 227, 492, false],
  ["middle", 8, "right", 51.433719, 37.26766, 14.487028, 16.127402, 131, 457, false],
  ["middle", 9, "right", 64.521113, 37.020632, 14.487028, 16.37443, 153, 464, false],
  ["bottom", 1, "left", 21.370968, 62.915405, 14.487028, 13.782126, 119, 355, false],
  ["bottom", 2, "left", 34.450446, 63.769509, 14.487028, 12.928022, 111, 333, false],
  ["bottom", 3, "left", 46.718401, 63.769509, 14.487028, 12.928022, 109, 333, false],
  ["bottom", 4, "left", 58.783475, 64.895372, 14.487028, 11.802159, 93, 304, false],
  ["bottom", 5, "left", 69.225502, 63.303634, 14.487028, 13.393897, 126, 345, false],
  ["bottom", 6, "left", 83.015064, 64.313029, 14.487028, 12.384502, 102, 319, false],
  ["bottom", 7, "right", -5.629945, 63.303634, 14.487028, 13.393897, 119, 345, false],
  ["bottom", 8, "right", 7.449533, 62.915405, 14.487028, 13.782126, 113, 355, false],
  ["bottom", 9, "right", 19.920369, 63.769509, 14.487028, 12.928022, 107, 333, false],
  ["bottom", 10, "right", 31.782562, 64.468321, 14.487028, 12.22921, 112, 315, false],
  ["bottom", 11, "right", 44.151958, 63.187165, 14.487028, 13.510366, 124, 348, false],
  ["bottom", 12, "right", 56.128969, 63.9248, 14.487028, 12.772731, 112, 329, false],
  ["bottom", 13, "right", 67.693529, 64.390675, 14.487028, 12.306856, 84, 317, false],
]);

function setSequenceBox(element, left, top, width, height) {
  element.style.left = `${left}%`;
  element.style.top = `${top}%`;
  element.style.width = `${width}%`;
  element.style.height = `${height}%`;
}

export function ensureLibraryCamera(documentRef = document) {
  if (typeof documentRef?.createElement !== "function") return null;
  const stage = documentRef.getElementById("library-stage");
  if (!stage) return null;
  const existing = documentRef.getElementById("library-camera");
  const camera = existing || documentRef.createElement("div");
  if (!existing) {
    camera.id = "library-camera";
    stage.insertBefore(camera, stage.firstChild);
  }
  [
    "library-background",
    "library-background-open",
    "library-atmosphere",
    "library-object-layer",
    "library-ambient-pages",
  ].forEach((id) => {
    const layer = documentRef.getElementById(id);
    if (layer && layer.parentElement !== camera) camera.appendChild(layer);
  });
  return camera;
}

export function ensureLibraryBookSequence(documentRef = document) {
  if (typeof documentRef?.createElement !== "function") return;
  const shelf = documentRef.getElementById("library-target-shelf");
  if (!shelf || shelf.dataset.bookSequenceVersion === "2") return;
  const panels = {
    left: shelf.querySelector(".library-split-shelf-left"),
    right: shelf.querySelector(".library-split-shelf-right"),
  };
  if (!panels.left || !panels.right) return;

  shelf
    .querySelectorAll(".library-shelf-item, .library-book-hotspot")
    .forEach((element) => element.remove());

  LIBRARY_BOOK_SEQUENCE.forEach(
    ([row, index, panel, left, top, width, height, pixelWidth, pixelHeight, target]) => {
      const number = String(index).padStart(2, "0");
      const sequenceId = `book-${row}-${number}`;
      const image = documentRef.createElement("img");
      image.id = target
        ? "library-target-book-visual"
        : `library-sequence-${row}-${number}`;
      image.className = target
        ? "library-shelf-item library-shelf-book library-sequence-book library-target-sequence-book"
        : "library-shelf-item library-shelf-book library-sequence-book library-interactive";
      image.dataset.librarySrc =
        `asset/scene2_library_modular_v2/runtime/books/book_${row}_${number}.png`;
      image.dataset.librarySequenceBook = sequenceId;
      image.dataset.libraryPanel = panel;
      image.dataset.librarySlot = `${row}-${number}`;
      image.width = pixelWidth;
      image.height = pixelHeight;
      image.draggable = false;
      setSequenceBox(image, left, top, width, height);

      if (target) {
        image.alt = "";
        image.setAttribute("aria-hidden", "true");
      } else {
        image.dataset.libraryItem = sequenceId;
        image.setAttribute("role", "button");
        image.alt = `Buku ke-${index} pada rak ${row}`;
        image.title = `Buku rak ${row} ${number}`;
      }
      panels[panel].appendChild(image);

      if (!target) return;
      const hotspot = documentRef.createElement("button");
      hotspot.id = "library-target-book";
      hotspot.className = "library-book-hotspot library-sequence-book-hotspot";
      hotspot.type = "button";
      hotspot.dataset.libraryPanel = panel;
      hotspot.dataset.librarySlot = `${row}-${number}`;
      hotspot.setAttribute(
        "aria-label",
        "Periksa buku gading tanpa judul pada rak tengah",
      );
      hotspot.title = "Buku tanpa judul";
      setSequenceBox(hotspot, left, top, width, height);
      panels[panel].appendChild(hotspot);
    },
  );
  shelf.dataset.bookSequenceVersion = "2";
}

function layoutPercent(value, total) {
  return `${(value / total) * 100}%`;
}

export function calculateLibraryStageFit(viewportWidth, viewportHeight) {
  const safeWidth =
    Number.isFinite(viewportWidth) && viewportWidth > 0
      ? viewportWidth
      : LIBRARY_LAYOUT_WIDTH;
  const safeHeight =
    Number.isFinite(viewportHeight) && viewportHeight > 0
      ? viewportHeight
      : LIBRARY_LAYOUT_HEIGHT;
  return {
    scaleX: safeWidth / LIBRARY_LAYOUT_WIDTH,
    scaleY: safeHeight / LIBRARY_LAYOUT_HEIGHT,
    left: 0,
    top: 0,
    renderedWidth: safeWidth,
    renderedHeight: safeHeight,
    adaptive: true,
  };
}

export function applyLibraryRuntimeLayout(documentRef = document) {
  ensureLibraryCamera(documentRef);
  ensureLibraryBookSequence(documentRef);
  LIBRARY_RUNTIME_LAYOUT.forEach((entry) => {
    const element = documentRef.getElementById(entry.elementId);
    if (!element) return;
    element.dataset.libraryLayoutId = entry.id;
    element.style.left = layoutPercent(entry.x, LIBRARY_LAYOUT_WIDTH);
    element.style.top = layoutPercent(entry.y, LIBRARY_LAYOUT_HEIGHT);
    element.style.width = layoutPercent(entry.width, LIBRARY_LAYOUT_WIDTH);
    element.style.height = layoutPercent(entry.height, LIBRARY_LAYOUT_HEIGHT);
    element.style.zIndex = String(entry.z);
    element.style.setProperty(
      "--library-object-rotation",
      `${entry.rotation}deg`,
    );
  });
}

export const LIBRARY_STATE = Object.freeze({
  ARRIVING: "arriving",
  SEARCHING_CATALOG: "searching-catalog",
  DECODING_LOCATION: "decoding-location",
  ARRANGING_SPINES: "arranging-spines",
  PASSAGE_OPEN: "passage-open",
  COMPLETE: "complete",
});

export const LIBRARY_EVENT = Object.freeze({
  ARRIVAL_BLEND_FINISHED: "arrival-blend-finished",
  INSPECT_CATALOG: "inspect-catalog",
  SELECT_CORRECT_BOOK: "select-correct-book",
  SELECT_WRONG_BOOK: "select-wrong-book",
  SUBMIT_WRONG_ORDER: "submit-wrong-order",
  SUBMIT_CORRECT_ORDER: "submit-correct-order",
  ENTER_PASSAGE: "enter-passage",
});

export const LIBRARY_SPINE_SOLUTION = Object.freeze([
  "valley",
  "river",
  "bridge",
  "path",
  "cabin",
]);

export const LIBRARY_GUIDANCE = Object.freeze({
  [LIBRARY_STATE.SEARCHING_CATALOG]: Object.freeze({
    step: "JEJAK 1 / 3",
    objective:
      "Sesuatu di atas meja tampak sengaja dibiarkan menghadap ke ruangan.",
    progress: 0,
  }),
  [LIBRARY_STATE.DECODING_LOCATION]: Object.freeze({
    step: "JEJAK 2 / 3",
    objective:
      "Cocokkan letak rak, tingkatnya, lalu urutan warna di dalamnya.",
    progress: 1,
  }),
  [LIBRARY_STATE.ARRANGING_SPINES]: Object.freeze({
    step: "JEJAK 3 / 3",
    objective:
      "Tentukan ujung perjalanan lebih dahulu, lalu rapikan hubungan di bagian tengah.",
    progress: 2,
  }),
  [LIBRARY_STATE.PASSAGE_OPEN]: Object.freeze({
    step: "JALAN TERBUKA",
    objective: "Rak telah membuka jalan baru ke bagian dalam perpustakaan.",
    progress: 3,
  }),
});

export const LIBRARY_HINTS = Object.freeze({
  [LIBRARY_STATE.DECODING_LOCATION]: Object.freeze([
    "Kartu itu memberi tiga batas: rak mana, tingkat yang mana, lalu tetangga bukunya. Aku perlu mencocokkan semuanya.",
    "Pintu tinggi ada di balkon. Rak yang dimaksud berdiri tepat di bawahnya, dan bukunya bukan di tingkat paling atas atau paling bawah.",
    "Di tingkat tengah rak itu ada dua buku hijau berdampingan. Periksa buku pucat tepat setelah keduanya.",
  ]),
  [LIBRARY_STATE.ARRANGING_SPINES]: Object.freeze([
    "Aku nggak perlu mencoba semua urutan. Cari dulu dua bagian yang tempatnya sudah pasti.",
    "Lembah membuka perjalanan, sedangkan kabin berada paling jauh dari jendela. Keduanya menjadi ujung susunan.",
    "Setelah lembah ada sungai. Sungai mencapai jembatan, lalu jembatan harus langsung bersentuhan dengan jalan sebelum kabin.",
  ]),
});

const LIBRARY_DIALOGUE = Object.freeze({
  arrival: Object.freeze([
    "Eh—aku tadi cuma membuka pintu.",
    "Belum sempat melangkah, tapi tiba-tiba aku sudah ada di perpustakaan?",
    "Bau kertas lama, kayu hangat, dan udara dingin dari balkon... jadi pintu itu benar-benar memindahkanku ke sini.",
    "Tenang dulu. Kalau tempat ini punya aturan, pasti ada sesuatu yang sengaja ditaruh untuk kubaca.",
    "Juu... sekali saja bikin pintu yang cuma menuju ruangan sebelah, boleh nggak?",
  ]),
  afterCatalog: Object.freeze([
    "Rak, tingkat, lalu urutan warna. Oke... aku harus membaca tempatnya seperti satu kalimat.",
  ]),
  focusedShelf: Object.freeze([
    "Nah, dari dekat urutannya lebih jelas. Aku cari tingkat yang tidak terlalu tinggi dan tidak dekat lantai.",
  ]),
  wrongShelf: Object.freeze([
    "Rak ini punya sebagian cirinya, tapi letaknya nggak cocok dengan semua baris kartu.",
    "Kalau kupaksakan rak ini, petunjuk tentang tingkat bukunya jadi nggak masuk.",
    "Aku baru mencocokkan satu tanda. Lebih baik lihat hubungan lengkapnya dulu.",
  ]),
  correctBook: Object.freeze([
    "Dua hijau di kiri, warna tanah di kanan... dan yang ini benar-benar tanpa judul.",
    "Debunya terputus di tepinya. Buku ini memang sengaja dibuat untuk ditarik.",
    "Ada lima punggung tipis di belakangnya. Gambarnya seperti satu perjalanan yang dipotong-potong.",
  ]),
  wrongOrder: Object.freeze([
    "Belum. Ada bagian yang kelihatan benar, tapi hubungannya melanggar kalimat lain.",
    "Kalau cuma mengikuti warna, urutannya masih bisa menipu. Aku cek aturannya lagi.",
  ]),
  correctOrder: Object.freeze([
    "Lembah, sungai, jembatan, jalan batu... lalu kabin.",
    "Sekarang gambarnya menyambung. Ini jalur yang tadi tersembunyi di balik buku tanpa nama.",
    "Dengar... mekanismenya bergerak. Raknya terbelah ke dua sisi.",
  ]),
  passage: Object.freeze([
    "Ada jalan di balik rak. Jadi semua buku itu benar-benar sebuah kunci.",
    "Udara dari dalam lebih dingin... tapi jalurnya kelihatan aman.",
    "Baik, Juu. Aku lanjut. Tapi setelah ini, kasih aku waktu buat tarik napas dulu.",
  ]),
});

const PROP_DIALOGUE = Object.freeze({
  "rolling-ladder":
    "Rodanya masih hangat. Ada yang baru saja menggesernya, tapi debu di pegangannya belum berubah.",
  "return-cart":
    "Semua buku di kereta ini menghadap arah yang sama. Terlalu rapi untuk ditinggal terburu-buru.",
  "reading-chair":
    "Bantalnya empuk dan masih sedikit cekung. Menggoda, tapi aku belum selesai.",
  "reading-lamp":
    "Cahayanya hangat, tapi apinya nggak kelihatan. Setidaknya kali ini aku nggak perlu mendekatkan amplop ke mana-mana.",
  "silent-clock":
    "Jarumnya bergerak, tapi nggak ada bunyi detik. Waktu di sini sopan juga.",
  "flower-book":
    "Ada bunga kering di antara halamannya. Warnanya pudar, tapi bentuknya masih utuh.",
  "window-fern":
    "Daunnya condong ke arah jendela. Bahkan di tempat seperti ini, tanaman tetap tahu ke mana mencari cahaya.",
  "wooden-bird":
    "Burung kayunya ada di bawah sekarang. Paruhnya tetap mengarah ke rak, seolah takut aku melewatkannya.",
  "book-moss-green":
    "Sampulnya hijau lumut, dengan daun kecil di punggungnya. Cantik... tapi bukan buku yang dimaksud kartu tadi.",
  "book-rust-brown":
    "Buku cokelat ini bau kayu tua. Ada lambang daun juga, tapi judulnya masih terbaca samar.",
  "book-rain-blue":
    "Tetes air di punggungnya mengilap kalau kena cahaya. Rasanya seperti buku yang enak dibaca saat hujan.",
  "book-amber-ochre":
    "Ada bintang kecil di sampulnya. Hangat, tapi terlalu mencolok untuk disebut tanpa nama.",
  "book-burgundy-feather":
    "Bulu emasnya halus sekali. Buku ini kelihatan seperti ingin ditulis, bukan disembunyikan.",
  "book-teal-moon":
    "Bulan sabitnya hampir tenggelam dalam warna sampul. Tenang, tapi jelas masih punya tanda.",
  "book-charcoal-compass":
    "Kompas kecil di punggungnya menunjuk ke segala arah. Agak dramatis untuk buku setipis ini.",
  "book-lavender-flower":
    "Bunganya sederhana. Warnanya lembut, tapi lambangnya terlalu mudah dikenali.",
  "book-umber-river":
    "Dua garis bergelombang seperti aliran air. Cantik, tapi ini juga bukan buku tanpa penanda.",
  "book-navy-bridge":
    "Jembatan kecil dari kuningan. Aku jadi ingin tahu ke mana ujungnya, tapi bukan sekarang.",
  "book-olive-mountain":
    "Ada puncak gunung di sampulnya. Sudutnya sudah aus, sepertinya sering diambil orang.",
  "book-cream-sun":
    "Sampulnya terang sekali di antara buku lain. Mataharinya malah membuatnya sulit bersembunyi.",
  "small-wooden-chest":
    "Peti kecil ini ringan dan nggak dikunci. Kosong... mungkin memang disiapkan untuk menyimpan sesuatu nanti.",
  "potted-leaf-plant":
    "Tanamannya sehat meski jauh dari jendela. Entah siapa yang rajin memutarnya ke arah cahaya.",
  "horizontal-book-stack":
    "Tiga buku ditumpuk rapi, lalu sengaja menyisakan ruang di sebelahnya. Rak ini seperti belum selesai ditata.",
  "brass-armillary":
    "Lingkarannya bisa diputar, tapi selalu kembali menghadap jendela. Benda kecil yang keras kepala.",
  "brass-orb-clock":
    "Jam bulat ini berdetak pelan sekali. Nyaris nggak terdengar kalau aku nggak benar-benar diam.",
});

const WRONG_BOOK_ITEM_IDS = Object.freeze([
  "book-moss-green",
  "book-rust-brown",
  "book-rain-blue",
  "book-amber-ochre",
  "book-burgundy-feather",
  "book-teal-moon",
  "book-charcoal-compass",
  "book-lavender-flower",
  "book-umber-river",
  "book-navy-bridge",
  "book-olive-mountain",
  "book-cream-sun",
]);

const SEQUENCE_BOOK_DIALOGUE = Object.freeze({
  top: Object.freeze([
    "Sampul cokelat, garis emas, dan judul yang hampir hilang. Bukan yang tanpa nama.",
    "Yang ini terasa ringan. Sepertinya lebih sering dipajang daripada dibaca.",
    "Buku kecil ini bersembunyi rapi di antara dua buku besar. Tetap ada sisa judul di punggungnya.",
    "Biru kelabu... tenang, tapi bukan buku yang dimaksud kartu.",
    "Yang gelap ini lebih tinggi dari tetangganya. Ada tulisan tipis di dekat bawah.",
    "Warnanya seperti madu tua. Cantik, tapi masih punya tanda nama.",
    "Debunya tipis sekali. Seseorang sempat menyentuh buku ini belum lama.",
    "Punggungnya hangat kena cahaya. Tulisan emasnya masih terlihat jelas.",
    "Buku mungil ini rapat sekali terjepit. Bukan, judulnya masih ada.",
    "Warna birunya mengingatkanku pada hujan. Tapi petunjuknya bukan tentang warna.",
    "Satu lagi buku biru, lebih gelap. Ada bekas huruf di tengahnya.",
    "Nyaris tersembunyi, tapi garis namanya masih kelihatan.",
    "Buku paling ujung ini tinggi sekali. Terlalu mudah terlihat untuk jadi jawaban.",
  ]),
  middle: Object.freeze([
    "Hijau lumut. Ada pelat nama kecil di punggungnya, jadi pasti bukan ini.",
    "Hijau yang ini lebih redup. Tetap saja, tandanya masih lengkap.",
    "",
    "Buku oker ini sempit dan agak kaku. Ada tanda kecil di tengah.",
    "Sampul karatnya sudah lembut dimakan usia, tapi namanya belum benar-benar hilang.",
    "Yang cokelat lebar ini terasa berat. Bukan buku yang dicari, kurasa.",
    "Biru tua dengan pelat emas. Terlalu jelas punya identitas.",
    "Buku tipis ini gampang terlewat... tapi masih ada dua garis judul.",
    "Yang terakhir juga masih bernama. Berarti jawaban memang ada di antara mereka.",
  ]),
  bottom: Object.freeze([
    "Buku cokelat ini penuh debu di bagian atas. Tulisan emasnya masih utuh.",
    "Yang ini lebih pendek, seperti sering didorong terlalu dalam.",
    "Ada tiga guratan kecil di buku biru ini. Bukan buku tanpa tanda.",
    "Buku umber ini sederhana, tapi garis judulnya masih terbaca.",
    "Hijau lumut lagi. Lengkung emas di tengahnya terlalu khas.",
    "Buku tipis ini hangat warnanya. Bukan jawaban, meski hampir luput dari pandangan.",
    "Ada simbol kecil seperti ranting di punggungnya. Jadi bukan yang tanpa nama.",
    "Warna emasnya menangkap cahaya. Buku ini sama sekali tidak mencoba bersembunyi.",
    "Yang satu ini lebih kusam, tapi tetap punya penanda di punggung.",
    "Biru kelabu dan sunyi. Masih ada bekas huruf tepat di tengah.",
    "Buku karat ini agak longgar saat disentuh. Bukan mekanismenya.",
    "Sampul cokelat tua, dua garis nama. Masih bukan.",
    "Buku terakhir kecil sekali. Lucu, tapi jawabannya bukan di sini.",
  ]),
});

export function getLibrarySequenceBookDialogue(itemName) {
  const match = /^book-(top|middle|bottom)-(\d{2})$/.exec(itemName || "");
  if (!match) return null;
  return SEQUENCE_BOOK_DIALOGUE[match[1]]?.[Number(match[2]) - 1] || null;
}

export function isLibraryWrongBookItem(itemName) {
  return (
    WRONG_BOOK_ITEM_IDS.includes(itemName) ||
    /^book-(top|middle|bottom)-(\d{2})$/.test(itemName || "")
  );
}

const SPINE_PANORAMA =
  "asset/scene2_library/puzzle/spine_panorama_opening_v3.jpg";

const SPINES = Object.freeze({
  valley: Object.freeze({
    label: "Lembah",
    src: SPINE_PANORAMA,
    position: "0%",
  }),
  river: Object.freeze({
    label: "Sungai",
    src: SPINE_PANORAMA,
    position: "25%",
  }),
  bridge: Object.freeze({
    label: "Jembatan",
    src: SPINE_PANORAMA,
    position: "50%",
  }),
  path: Object.freeze({
    label: "Jalan Batu",
    src: SPINE_PANORAMA,
    position: "75%",
  }),
  cabin: Object.freeze({
    label: "Kabin",
    src: SPINE_PANORAMA,
    position: "100%",
  }),
});

const INITIAL_SPINE_ORDER = Object.freeze([
  "cabin",
  "bridge",
  "valley",
  "path",
  "river",
]);

const TRANSITIONS = Object.freeze({
  [LIBRARY_STATE.ARRIVING]: Object.freeze({
    [LIBRARY_EVENT.ARRIVAL_BLEND_FINISHED]:
      LIBRARY_STATE.SEARCHING_CATALOG,
  }),
  [LIBRARY_STATE.SEARCHING_CATALOG]: Object.freeze({
    [LIBRARY_EVENT.INSPECT_CATALOG]: LIBRARY_STATE.DECODING_LOCATION,
  }),
  [LIBRARY_STATE.DECODING_LOCATION]: Object.freeze({
    [LIBRARY_EVENT.SELECT_CORRECT_BOOK]: LIBRARY_STATE.ARRANGING_SPINES,
    [LIBRARY_EVENT.SELECT_WRONG_BOOK]: LIBRARY_STATE.DECODING_LOCATION,
  }),
  [LIBRARY_STATE.ARRANGING_SPINES]: Object.freeze({
    [LIBRARY_EVENT.SUBMIT_WRONG_ORDER]: LIBRARY_STATE.ARRANGING_SPINES,
    [LIBRARY_EVENT.SUBMIT_CORRECT_ORDER]: LIBRARY_STATE.PASSAGE_OPEN,
  }),
  [LIBRARY_STATE.PASSAGE_OPEN]: Object.freeze({
    [LIBRARY_EVENT.ENTER_PASSAGE]: LIBRARY_STATE.COMPLETE,
  }),
  [LIBRARY_STATE.COMPLETE]: Object.freeze({}),
});

export function createLibraryMachine({
  initialState = LIBRARY_STATE.ARRIVING,
  onTransition = () => {},
} = {}) {
  if (!TRANSITIONS[initialState]) {
    throw new Error(`State perpustakaan tidak dikenal: ${initialState}`);
  }

  let state = initialState;
  let transitionCount = 0;

  function send(event, detail = undefined) {
    const nextState = TRANSITIONS[state]?.[event];
    if (!nextState) return false;
    const previousState = state;
    state = nextState;
    transitionCount += 1;
    onTransition({
      event,
      detail,
      previousState,
      state,
      transitionCount,
    });
    return true;
  }

  return {
    send,
    get state() {
      return state;
    },
    get transitionCount() {
      return transitionCount;
    },
  };
}

export function countCorrectAdjacencies(order) {
  if (!Array.isArray(order)) return 0;
  let correct = 0;
  for (let index = 0; index < order.length - 1; index++) {
    const solutionIndex = LIBRARY_SPINE_SOLUTION.indexOf(order[index]);
    if (
      solutionIndex >= 0 &&
      LIBRARY_SPINE_SOLUTION[solutionIndex + 1] === order[index + 1]
    ) {
      correct += 1;
    }
  }
  return correct;
}

export function isCorrectSpineOrder(order) {
  return (
    Array.isArray(order) &&
    order.length === LIBRARY_SPINE_SOLUTION.length &&
    order.every((entry, index) => entry === LIBRARY_SPINE_SOLUTION[index])
  );
}

export function getLibraryHintAvailability(
  state,
  stats,
  now = globalThis.performance?.now?.() || Date.now(),
) {
  const hintsUsed = stats?.hintsUsedByState?.[state] || 0;
  if (hintsUsed >= 3) return null;

  const enteredFor = Math.max(0, now - (stats?.enteredStateAt || now));
  const inactiveFor = Math.max(
    0,
    now - (stats?.lastMeaningfulProgressAt || now),
  );
  const nextLevel = hintsUsed + 1;

  if (state === LIBRARY_STATE.DECODING_LOCATION) {
    const uniqueWrongTargets =
      stats?.uniqueWrongTargets instanceof Set
        ? stats.uniqueWrongTargets.size
        : Number(stats?.uniqueWrongTargets || 0);
    if (
      nextLevel === 1 &&
      ((uniqueWrongTargets >= 3 && inactiveFor >= 75_000) ||
        (uniqueWrongTargets >= 2 && enteredFor >= 180_000))
    ) {
      return 1;
    }
    if (
      nextLevel === 2 &&
      ((stats?.uniqueWrongSinceHint || 0) >= 2 || inactiveFor >= 60_000)
    ) {
      return 2;
    }
    if (nextLevel === 3 && (stats?.wrongBookSelections || 0) >= 3) {
      return 3;
    }
  }

  if (state === LIBRARY_STATE.ARRANGING_SPINES) {
    if (
      nextLevel === 1 &&
      (((stats?.wrongSubmissions || 0) >= 2 &&
        (stats?.stagnantSubmissions || 0) >= 2) ||
        (stats?.hasMovedSpine && enteredFor >= 150_000))
    ) {
      return 1;
    }
    if (nextLevel === 2 && (stats?.wrongSubmissions || 0) >= 4) {
      return 2;
    }
    if (
      nextLevel === 3 &&
      ((stats?.wrongSubmissions || 0) >= 6 || inactiveFor >= 150_000)
    ) {
      return 3;
    }
  }

  return null;
}

function waitForImage(image, lifecycle, signal = null) {
  if (!(image instanceof HTMLImageElement) || image.naturalWidth > 0) {
    return Promise.resolve();
  }
  if (signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    let timeoutId = null;
    let removeAbort = () => {};
    const finish = () => {
      removeLoad();
      removeError();
      removeAbort();
      lifecycle.clearTimeout(timeoutId);
      resolve();
    };
    const removeLoad = lifecycle.listen(image, "load", finish, { once: true });
    const removeError = lifecycle.listen(image, "error", finish, {
      once: true,
    });
    if (signal) {
      const abort = () => finish();
      signal.addEventListener("abort", abort, { once: true });
      removeAbort = () => signal.removeEventListener("abort", abort);
    }
    timeoutId = lifecycle.timeout(finish, 12_000);
  });
}

export function createLibraryController({
  lifecycle,
  machine,
  dialogue,
  audio,
  effects,
  onComplete = () => {},
}) {
  const scope = lifecycle.child("library");
  applyLibraryRuntimeLayout(document);
  const scene = document.getElementById("scene-2");
  const stage = document.getElementById("library-stage");
  const locationTitle = document.getElementById("library-location-title");
  const guide = document.getElementById("library-guide");
  const objectiveStep = document.getElementById("library-objective-step");
  const objectiveText = document.getElementById("library-objective-text");
  const hintButton = document.getElementById("library-hint-button");
  const rereadButton = document.getElementById("library-reread-card");
  const catalogPopup = document.getElementById("library-catalog-popup");
  const catalogClose = document.getElementById("library-catalog-close");
  const catalogCard = document.getElementById("library-catalog-card");
  const spinePopup = document.getElementById("library-spine-puzzle");
  const spineList = document.getElementById("library-spine-list");
  const spineClose = document.getElementById("library-spine-close");
  const spineLeft = document.getElementById("library-spine-left");
  const spineRight = document.getElementById("library-spine-right");
  const spineSubmit = document.getElementById("library-spine-submit");
  const spineStatus = document.getElementById("library-spine-status");
  const targetShelf = document.getElementById("library-target-shelf");
  const targetBook = document.getElementById("library-target-book");
  const targetBookVisual = document.getElementById("library-target-book-visual");
  const focusBack = document.getElementById("library-focus-back");
  const secretPassage = document.getElementById("library-secret-passage");
  const progressItems = [
    ...document.querySelectorAll("[data-library-progress]"),
  ];
  const interactiveItems = [
    ...document.querySelectorAll("[data-library-item]"),
  ];
  const startedAt = performance.now();
  const stats = {
    enteredStateAt: startedAt,
    lastMeaningfulProgressAt: startedAt,
    uniqueWrongTargets: new Set(),
    uniqueWrongSinceHint: 0,
    wrongBookSelections: 0,
    wrongSubmissions: 0,
    stagnantSubmissions: 0,
    bestCorrectAdjacencies: 0,
    hasMovedSpine: false,
    hintsUsedByState: {
      [LIBRARY_STATE.DECODING_LOCATION]: 0,
      [LIBRARY_STATE.ARRANGING_SPINES]: 0,
    },
  };

  let preparationPromise = null;
  let started = false;
  let busy = false;
  let interactionEnabled = false;
  let catalogRead = false;
  let hovered = null;
  let hoverFrame = null;
  let pendingPointer = null;
  let selectedSpine = null;
  let draggedSpine = null;
  let wrongDialogueIndex = 0;
  let wrongOrderDialogueIndex = 0;
  let spineOrder = [...INITIAL_SPINE_ORDER];
  let stageFitFrame = null;

  function fitStageToViewport() {
    if (!scene || !stage) return null;
    const bounds = scene.getBoundingClientRect();
    const viewportWidth = bounds.width || scene.clientWidth || window.innerWidth;
    const viewportHeight =
      bounds.height || scene.clientHeight || window.innerHeight;
    const fit = calculateLibraryStageFit(viewportWidth, viewportHeight);

    stage.dataset.libraryLayoutMode = "adaptive-percent-synchronized-stretch";
    stage.dataset.libraryObjectFit = "fill";
    stage.dataset.libraryScaleX = fit.scaleX.toFixed(6);
    stage.dataset.libraryScaleY = fit.scaleY.toFixed(6);
    stage.dataset.libraryViewport = `${Math.round(viewportWidth)}x${Math.round(
      viewportHeight,
    )}`;
    stage.dataset.libraryLetterbox = "none";
    return fit;
  }

  function scheduleStageFit() {
    if (stageFitFrame !== null) return;
    stageFitFrame = scope.animationFrame(() => {
      stageFitFrame = null;
      fitStageToViewport();
      setHovered(null);
    });
  }

  function now() {
    return performance.now();
  }

  function markMeaningfulProgress() {
    stats.lastMeaningfulProgressAt = now();
    stats.uniqueWrongSinceHint = 0;
    stats.stagnantSubmissions = 0;
  }

  function setState(nextState) {
    if (scene) scene.dataset.libraryState = nextState;
    if (document.body) document.body.dataset.libraryStage = nextState;
    stats.enteredStateAt = now();
    stats.lastMeaningfulProgressAt = now();
    stats.uniqueWrongSinceHint = 0;
    if (targetBook) {
      targetBook.disabled = nextState !== LIBRARY_STATE.DECODING_LOCATION;
    }
    if (catalogCard) {
      catalogCard.disabled =
        nextState === LIBRARY_STATE.ARRIVING ||
        nextState === LIBRARY_STATE.COMPLETE;
    }
    updateGuidance();
  }

  function send(event, detail = undefined) {
    const previousState = machine.state;
    const accepted = machine.send(event, detail);
    if (accepted && machine.state !== previousState) {
      setState(machine.state);
    }
    return accepted;
  }

  function updateGuidance() {
    const guidance = LIBRARY_GUIDANCE[machine.state];
    if (guidance) {
      if (objectiveStep) objectiveStep.textContent = guidance.step;
      if (objectiveText) objectiveText.textContent = guidance.objective;
      progressItems.forEach((item, index) => {
        item.classList.toggle("completed", index < guidance.progress);
        item.classList.toggle(
          "active",
          index === Math.min(guidance.progress, progressItems.length - 1),
        );
      });
    }
    if (rereadButton) {
      rereadButton.hidden =
        !catalogRead || machine.state === LIBRARY_STATE.SEARCHING_CATALOG;
    }
    updateHintButton();
  }

  function updateHintButton() {
    if (!hintButton) return;
    const level = getLibraryHintAvailability(machine.state, stats, now());
    const supportsHints = Boolean(LIBRARY_HINTS[machine.state]);
    hintButton.hidden = !supportsHints;
    hintButton.disabled = !level;
    hintButton.dataset.hintLevel = level ? String(level) : "";
    hintButton.classList.toggle("library-hint-ready", Boolean(level));
    if (level) {
      hintButton.textContent =
        level === 1
          ? "Lihat Petunjuk"
          : level === 2
            ? "Petunjuk Lebih Jelas"
            : "Petunjuk Terakhir";
      hintButton.setAttribute(
        "aria-label",
        `Petunjuk perpustakaan tingkat ${level} tersedia`,
      );
    } else {
      hintButton.textContent =
        (stats.hintsUsedByState[machine.state] || 0) >= 3
          ? "Petunjuk Dibaca"
          : "Coba Dulu";
      hintButton.setAttribute(
        "aria-label",
        "Petunjuk akan tersedia jika belum ada progres",
      );
    }
  }

  function setHovered(next) {
    if (hovered === next) return;
    hovered?.classList.remove("hovered");
    hovered = next;
    hovered?.classList.add("hovered");
    if (stage) {
      stage.style.cursor = hovered ? "pointer" : "";
    }
  }

  function isShelfFocused() {
    return Boolean(scene?.classList.contains("library-shelf-focused"));
  }

  function focusShelf() {
    if (
      !scene ||
      [LIBRARY_STATE.ARRIVING, LIBRARY_STATE.PASSAGE_OPEN, LIBRARY_STATE.COMPLETE].includes(
        machine.state,
      )
    ) {
      return false;
    }
    scene.classList.add("library-shelf-focused");
    targetShelf?.setAttribute("aria-expanded", "true");
    setHovered(null);
    return true;
  }

  function clearShelfFocus({ restoreFocus = false } = {}) {
    if (!scene?.classList.contains("library-shelf-focused")) return false;
    scene.classList.remove("library-shelf-focused");
    targetShelf?.setAttribute("aria-expanded", "false");
    setHovered(null);
    if (restoreFocus) targetShelf?.focus({ preventScroll: true });
    return true;
  }

  function activeInteractiveItems() {
    return interactiveItems
      .filter((item) => {
        if (!interactionEnabled) return false;
        if (
          machine.state === LIBRARY_STATE.PASSAGE_OPEN &&
          item !== secretPassage
        ) {
          return false;
        }
        if (
          item === secretPassage &&
          machine.state !== LIBRARY_STATE.PASSAGE_OPEN
        ) {
          return false;
        }
        return (
          item.offsetParent !== null &&
          getComputedStyle(item).visibility !== "hidden" &&
          Number.parseFloat(getComputedStyle(item).opacity || "1") > 0.05
        );
      })
      .sort(
        (left, right) =>
          Number.parseInt(getComputedStyle(right).zIndex || "0", 10) -
          Number.parseInt(getComputedStyle(left).zIndex || "0", 10),
      );
  }

  function findItemAt(clientX, clientY) {
    for (const item of activeInteractiveItems()) {
      const rect = item.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        continue;
      }
      if (!effects.isPixelTransparent(item, clientX, clientY, rect)) {
        return item;
      }
    }
    return null;
  }

  async function playDialogue(lines) {
    busy = true;
    setInteractionEnabled(false);
    setHovered(null);
    try {
      const sequence = Array.isArray(lines) ? lines : [lines];
      await dialogue.sequence(sequence);
      dialogue.hide();
    } finally {
      busy = false;
      setInteractionEnabled(
        machine.state !== LIBRARY_STATE.ARRIVING &&
          machine.state !== LIBRARY_STATE.COMPLETE,
      );
    }
  }

  function setInteractionEnabled(enabled) {
    interactionEnabled = Boolean(enabled);
    interactiveItems.forEach((item) => {
      const passageLocked =
        item === secretPassage &&
        machine.state !== LIBRARY_STATE.PASSAGE_OPEN;
      item.tabIndex = interactionEnabled && !passageLocked ? 0 : -1;
    });
    if (secretPassage) {
      secretPassage.disabled =
        !interactionEnabled || machine.state !== LIBRARY_STATE.PASSAGE_OPEN;
    }
    if (targetBook) {
      targetBook.tabIndex =
        interactionEnabled &&
        machine.state === LIBRARY_STATE.DECODING_LOCATION
          ? 0
          : -1;
    }
    if (catalogCard) {
      catalogCard.disabled = !interactionEnabled;
      catalogCard.tabIndex = interactionEnabled ? 0 : -1;
    }
    if (!interactionEnabled) setHovered(null);
  }

  function showPopup(popup) {
    popup?.classList.remove("library-popup-hidden");
    popup?.setAttribute("aria-hidden", "false");
    setInteractionEnabled(false);
  }

  function hidePopup(popup) {
    popup?.classList.add("library-popup-hidden");
    popup?.setAttribute("aria-hidden", "true");
    setInteractionEnabled(true);
  }

  function openCatalog() {
    if (
      busy ||
      [LIBRARY_STATE.ARRIVING, LIBRARY_STATE.COMPLETE].includes(machine.state)
    ) {
      return;
    }
    clearShelfFocus();
    showPopup(catalogPopup);
    catalogClose?.focus();
  }

  async function closeCatalog() {
    hidePopup(catalogPopup);
    if (!catalogRead && machine.state === LIBRARY_STATE.SEARCHING_CATALOG) {
      catalogRead = true;
      send(LIBRARY_EVENT.INSPECT_CATALOG);
      await playDialogue(LIBRARY_DIALOGUE.afterCatalog);
      updateGuidance();
    }
  }

  function renderSpines({ focusSelected = false } = {}) {
    if (!spineList) return;
    spineList.replaceChildren();
    spineOrder.forEach((key, index) => {
      const definition = SPINES[key];
      const button = document.createElement("button");
      const art = document.createElement("span");
      button.type = "button";
      button.className = "library-spine";
      button.dataset.spine = key;
      button.draggable = true;
      button.setAttribute("role", "listitem");
      button.setAttribute(
        "aria-label",
        `${definition.label}, posisi ${index + 1} dari ${spineOrder.length}`,
      );
      button.classList.toggle("selected", selectedSpine === key);
      art.className = "library-spine-art";
      art.setAttribute("aria-hidden", "true");
      art.style.setProperty("--library-spine-position", definition.position);
      button.appendChild(art);
      spineList.appendChild(button);
    });
    const selectedIndex = spineOrder.indexOf(selectedSpine);
    if (spineLeft) spineLeft.disabled = selectedIndex <= 0;
    if (spineRight) {
      spineRight.disabled =
        selectedIndex < 0 || selectedIndex >= spineOrder.length - 1;
    }
    if (focusSelected && selectedSpine) {
      spineList
        .querySelector(`[data-spine="${selectedSpine}"]`)
        ?.focus();
    }
  }

  function openSpinePuzzle() {
    renderSpines();
    showPopup(spinePopup);
    spineList?.querySelector(".library-spine")?.focus();
  }

  function selectSpine(key) {
    if (!SPINES[key]) return;
    selectedSpine = key;
    renderSpines({ focusSelected: true });
  }

  function moveSpine(key, nextIndex) {
    const currentIndex = spineOrder.indexOf(key);
    const safeIndex = Math.min(
      spineOrder.length - 1,
      Math.max(0, nextIndex),
    );
    if (currentIndex < 0 || currentIndex === safeIndex) return false;
    spineOrder.splice(currentIndex, 1);
    spineOrder.splice(safeIndex, 0, key);
    selectedSpine = key;
    stats.hasMovedSpine = true;
    if (spineStatus) {
      spineStatus.textContent =
        `${SPINES[key].label} sekarang di posisi ${safeIndex + 1}.`;
    }
    renderSpines({ focusSelected: true });
    updateHintButton();
    return true;
  }

  function moveSelected(delta) {
    if (!selectedSpine) return;
    const currentIndex = spineOrder.indexOf(selectedSpine);
    moveSpine(selectedSpine, currentIndex + delta);
  }

  async function submitSpines() {
    if (busy || machine.state !== LIBRARY_STATE.ARRANGING_SPINES) return;
    if (isCorrectSpineOrder(spineOrder)) {
      send(LIBRARY_EVENT.SUBMIT_CORRECT_ORDER);
      clearShelfFocus();
      audio.playKeyReveal();
      spinePopup?.classList.add("library-solved");
      if (spineStatus) {
        spineStatus.textContent =
          "Kelima gambar menyatu. Mekanisme rak mulai bergerak.";
      }
      await wait(scope, 700);
      hidePopup(spinePopup);
      if (scene) {
        scene.classList.remove("library-mechanism-settled");
        scene.classList.add("library-passage-open", "library-mechanism-moving");
        scope.timeout(() => {
          scene.classList.remove("library-mechanism-moving");
          scene.classList.add("library-mechanism-settled");
        }, 1250);
      }
      if (secretPassage) {
        secretPassage.classList.remove("library-passage-hidden");
        secretPassage.classList.add("library-passage-visible");
        secretPassage.setAttribute("aria-hidden", "false");
      }
      audio.playDoorUnlock();
      await playDialogue(LIBRARY_DIALOGUE.correctOrder);
      updateGuidance();
      secretPassage?.focus({ preventScroll: true });
      return;
    }

    send(LIBRARY_EVENT.SUBMIT_WRONG_ORDER, { order: [...spineOrder] });
    stats.wrongSubmissions += 1;
    const correctAdjacencies = countCorrectAdjacencies(spineOrder);
    if (correctAdjacencies > stats.bestCorrectAdjacencies) {
      stats.bestCorrectAdjacencies = correctAdjacencies;
      markMeaningfulProgress();
    } else {
      stats.stagnantSubmissions += 1;
    }
    spinePopup?.classList.add("library-order-wrong");
    scope.timeout(
      () => spinePopup?.classList.remove("library-order-wrong"),
      360,
    );
    const line =
      LIBRARY_DIALOGUE.wrongOrder[
        wrongOrderDialogueIndex % LIBRARY_DIALOGUE.wrongOrder.length
      ];
    wrongOrderDialogueIndex += 1;
    if (spineStatus) spineStatus.textContent = line;
    updateHintButton();
  }

  async function selectCorrectBook() {
    if (!isShelfFocused()) {
      focusShelf();
      return;
    }
    if (
      busy ||
      machine.state !== LIBRARY_STATE.DECODING_LOCATION ||
      !send(LIBRARY_EVENT.SELECT_CORRECT_BOOK)
    ) {
      return;
    }
    busy = true;
    setInteractionEnabled(false);
    try {
      scene?.classList.add("library-book-selected");
      audio.playKeyReveal();
      await dialogue.sequence(LIBRARY_DIALOGUE.correctBook);
      dialogue.hide();
      openSpinePuzzle();
    } finally {
      busy = false;
    }
  }

  function recordWrongBookInspection(itemName) {
    send(LIBRARY_EVENT.SELECT_WRONG_BOOK, { item: itemName });
    const before = stats.uniqueWrongTargets.size;
    stats.uniqueWrongTargets.add(itemName);
    if (stats.uniqueWrongTargets.size > before) {
      stats.uniqueWrongSinceHint += 1;
      stats.lastMeaningfulProgressAt = now();
    }
    stats.wrongBookSelections += 1;
  }

  async function inspectWrongShelf(itemName) {
    if (machine.state !== LIBRARY_STATE.DECODING_LOCATION) {
      await playDialogue(
        "Rak-raknya banyak, tapi meja di tengah terasa seperti awal yang paling sengaja.",
      );
      return;
    }
    recordWrongBookInspection(itemName);
    const line =
      LIBRARY_DIALOGUE.wrongShelf[
        wrongDialogueIndex % LIBRARY_DIALOGUE.wrongShelf.length
      ];
    wrongDialogueIndex += 1;
    await playDialogue(line);
    updateHintButton();
  }

  async function inspectWrongBook(itemName) {
    const line =
      PROP_DIALOGUE[itemName] || getLibrarySequenceBookDialogue(itemName);
    if (machine.state !== LIBRARY_STATE.DECODING_LOCATION) {
      if (line) await playDialogue(line);
      return;
    }
    recordWrongBookInspection(itemName);
    if (line) await playDialogue(line);
    updateHintButton();
  }

  async function handleItem(item) {
    if (!item || busy || !interactionEnabled) return;
    const itemName = item.dataset.libraryItem;
    if (itemName === "catalog-card" || itemName === "catalog-desk") {
      openCatalog();
      return;
    }
    if (isLibraryWrongBookItem(itemName)) {
      if (!isShelfFocused()) {
        focusShelf();
        return;
      }
      await inspectWrongBook(itemName);
      return;
    }
    if (
      ["shelf-light", "shelf-shadow", "target-shelf"].includes(itemName)
    ) {
      if (itemName === "target-shelf") {
        if (!isShelfFocused()) {
          focusShelf();
          return;
        }
        if (machine.state === LIBRARY_STATE.ARRANGING_SPINES) {
          openSpinePuzzle();
          return;
        }
        if (machine.state === LIBRARY_STATE.DECODING_LOCATION) {
          await playDialogue(LIBRARY_DIALOGUE.focusedShelf);
          return;
        }
      }
      await inspectWrongShelf(itemName);
      return;
    }
    if (itemName === "secret-passage") {
      if (
        machine.state === LIBRARY_STATE.PASSAGE_OPEN &&
        send(LIBRARY_EVENT.ENTER_PASSAGE)
      ) {
        setInteractionEnabled(false);
        await playDialogue(LIBRARY_DIALOGUE.passage);
        scene?.classList.add("library-entering-passage");
        await wait(scope, 1350);
        await Promise.resolve(onComplete({ fromLibraryPassage: true }));
      }
      return;
    }
    const line =
      PROP_DIALOGUE[itemName] || getLibrarySequenceBookDialogue(itemName);
    if (line) await playDialogue(line);
  }

  async function showHint() {
    if (busy) return;
    const state = machine.state;
    const level = getLibraryHintAvailability(state, stats, now());
    if (!level) return;
    stats.hintsUsedByState[state] = level;
    stats.uniqueWrongSinceHint = 0;
    stats.lastMeaningfulProgressAt = now();
    hintButton?.classList.remove("library-hint-ready");
    await playDialogue(LIBRARY_HINTS[state][level - 1]);
    updateHintButton();
  }

  function hydrateImage(image) {
    if (!(image instanceof HTMLImageElement)) return;
    const source = image.dataset.librarySrc;
    if (!source || image.getAttribute("src")) return;
    image.decoding = "async";
    image.loading = "eager";
    image.src = source;
  }

  function prepare({ signal = null } = {}) {
    if (preparationPromise) return preparationPromise;
    preparationPromise = (async () => {
      if (!scene || signal?.aborted) return;
      scene.classList.add("library-prewarm");
      const images = [...document.querySelectorAll("[data-library-src]")];
      images.forEach(hydrateImage);

      const critical = [
        "library-background",
        "library-background-open",
        "library-shelf-light",
        "library-target-shelf-left",
        "library-target-shelf-right",
        "library-shelf-shadow",
        "library-wooden-bird",
        "library-catalog-desk",
        "library-catalog-letter",
        "library-reading-chair",
        "library-reading-lamp",
        "library-window-fern",
        "library-flower-book",
        "library-return-cart",
        "library-rolling-ladder",
        "library-silent-clock",
        "library-target-book-pulled",
      ]
        .map((id) => document.getElementById(id))
        .filter(Boolean);

      for (let start = 0; start < critical.length; start += 2) {
        if (signal?.aborted || scope.disposed) return;
        await Promise.all(
          critical
            .slice(start, start + 2)
            .map((image) => waitForImage(image, scope, signal)),
        );
        await yieldToMainThread();
      }

      await effects.preparePixelMasks(interactiveItems, { signal });
      if (signal?.aborted || scope.disposed) return;
      scene.classList.remove("library-prewarm");
      scene.classList.add("library-ready");
    })().catch((error) => {
      preparationPromise = null;
      scene?.classList.remove("library-prewarm");
      throw error;
    });
    return preparationPromise;
  }

  async function start() {
    if (started || scope.disposed) return;
    started = true;
    fitStageToViewport();
    await prepare();
    setState(LIBRARY_STATE.ARRIVING);
    locationTitle?.classList.remove("library-location-hidden");
    await wait(scope, 280);
    send(LIBRARY_EVENT.ARRIVAL_BLEND_FINISHED);
    await wait(scope, 120);
    await dialogue.prewarm();
    await playDialogue(LIBRARY_DIALOGUE.arrival);
    locationTitle?.classList.add("library-location-hidden");
    guide?.classList.remove("library-guide-hidden");
    setInteractionEnabled(true);
    updateGuidance();
  }

  function init() {
    fitStageToViewport();
    interactiveItems.forEach((item) => {
      item.tabIndex = -1;
      scope.listen(item, "keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        void handleItem(item);
      });
    });

    scope.listen(stage, "pointermove", (event) => {
      if (!interactionEnabled || busy) return;
      if (event.target.closest("#library-guide")) {
        pendingPointer = null;
        setHovered(null);
        targetBookVisual?.classList.remove("hovered");
        return;
      }
      if (event.target.closest("#library-target-book")) {
        pendingPointer = null;
        setHovered(null);
        targetBookVisual?.classList.add("hovered");
        return;
      }
      targetBookVisual?.classList.remove("hovered");
      pendingPointer = { x: event.clientX, y: event.clientY };
      if (hoverFrame) return;
      hoverFrame = scope.animationFrame(() => {
        hoverFrame = null;
        if (!pendingPointer) return;
        setHovered(findItemAt(pendingPointer.x, pendingPointer.y));
      });
    });
    scope.listen(stage, "pointerleave", () => {
      targetBookVisual?.classList.remove("hovered");
      setHovered(null);
    });
    scope.listen(stage, "click", (event) => {
      if (busy || !interactionEnabled) return;
      if (event.target.closest("#library-guide, button")) return;
      const item = findItemAt(event.clientX, event.clientY);
      if (item) {
        event.preventDefault();
        event.stopPropagation();
        void handleItem(item);
      }
    });

    scope.listen(targetBook, "click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      targetBookVisual?.classList.remove("hovered");
      void selectCorrectBook();
    });
    scope.listen(targetBook, "pointerdown", (event) => event.stopPropagation());
    scope.listen(targetBook, "pointerup", (event) => event.stopPropagation());
    scope.listen(secretPassage, "click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      void handleItem(secretPassage);
    });
    scope.listen(targetBook, "keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      event.stopPropagation();
      void selectCorrectBook();
    });
    scope.listen(catalogCard, "click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      openCatalog();
    });

    scope.listen(catalogPopup, "click", (event) => event.stopPropagation());
    scope.listen(spinePopup, "click", (event) => event.stopPropagation());
    scope.listen(catalogClose, "click", () => void closeCatalog());
    scope.listen(rereadButton, "click", openCatalog);
    scope.listen(hintButton, "click", () => void showHint());
    scope.listen(focusBack, "click", () => clearShelfFocus({ restoreFocus: true }));

    scope.listen(spineList, "click", (event) => {
      const button = event.target.closest("[data-spine]");
      if (button) selectSpine(button.dataset.spine);
    });
    scope.listen(spineList, "keydown", (event) => {
      const button = event.target.closest("[data-spine]");
      if (!button) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        selectedSpine = button.dataset.spine;
        moveSelected(event.key === "ArrowLeft" ? -1 : 1);
      }
    });
    scope.listen(spineList, "dragstart", (event) => {
      const button = event.target.closest("[data-spine]");
      if (!button) return;
      draggedSpine = button.dataset.spine;
      selectedSpine = draggedSpine;
      button.classList.add("dragging");
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", draggedSpine);
    });
    scope.listen(spineList, "dragend", (event) => {
      event.target.closest("[data-spine]")?.classList.remove("dragging");
      draggedSpine = null;
    });
    scope.listen(spineList, "dragover", (event) => {
      if (!draggedSpine) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
    });
    scope.listen(spineList, "drop", (event) => {
      event.preventDefault();
      const target = event.target.closest("[data-spine]");
      if (!draggedSpine || !target) return;
      moveSpine(draggedSpine, spineOrder.indexOf(target.dataset.spine));
      draggedSpine = null;
    });
    scope.listen(spineLeft, "click", () => moveSelected(-1));
    scope.listen(spineRight, "click", () => moveSelected(1));
    scope.listen(spineSubmit, "click", () => void submitSpines());
    scope.listen(spineClose, "click", () => hidePopup(spinePopup));

    scope.listen(document, "keydown", (event) => {
      if (event.key !== "Escape") return;
      if (!catalogPopup?.classList.contains("library-popup-hidden")) {
        void closeCatalog();
      } else if (!spinePopup?.classList.contains("library-popup-hidden")) {
        hidePopup(spinePopup);
      } else {
        clearShelfFocus({ restoreFocus: true });
      }
    });
    scope.listen(window, "resize", scheduleStageFit, { passive: true });
    scope.listen(window, "orientationchange", scheduleStageFit, {
      passive: true,
    });
    scope.listen(document, "fullscreenchange", scheduleStageFit);
    if ("ResizeObserver" in window && scene) {
      const resizeObserver = new ResizeObserver(scheduleStageFit);
      resizeObserver.observe(scene);
      scope.add(() => resizeObserver.disconnect());
    }
    scope.interval(() => {
      if (document.visibilityState === "visible") updateHintButton();
    }, 5_000);

    setState(machine.state);
    renderSpines();
  }

  function dispose() {
    clearShelfFocus();
    setInteractionEnabled(false);
    setHovered(null);
    scope.cancelAnimationFrame(hoverFrame);
    scope.cancelAnimationFrame(stageFitFrame);
    hoverFrame = null;
    stageFitFrame = null;
    scope.dispose();
  }

  return {
    init,
    prepare,
    start,
    handleItem,
    dispose,
    getState: () => machine.state,
    getStats() {
      return {
        state: machine.state,
        enteredStateAt: stats.enteredStateAt,
        lastMeaningfulProgressAt: stats.lastMeaningfulProgressAt,
        uniqueWrongTargets: stats.uniqueWrongTargets.size,
        wrongBookSelections: stats.wrongBookSelections,
        wrongSubmissions: stats.wrongSubmissions,
        bestCorrectAdjacencies: stats.bestCorrectAdjacencies,
        hintsUsedByState: { ...stats.hintsUsedByState },
        spineOrder: [...spineOrder],
        arrivalTransition: {
          mode: "cinematic-left-to-right-paper-breeze-canvas",
          directionalMotion: true,
          characterTeleport: false,
          paperVariants: 5,
          paperLayers: 20,
          reveal: "left-to-right-paper-breeze-crossfade",
        },
      };
    },
  };
}
