export type Lang = "it" | "en";

export type InkOption = { name: string; hex: string };

type Copy = {
  documentTitle: string;
  language: string;
  tutorialButton: string;
  change: string;
  redo: string;
  choose: string;
  dropHint: string;
  sheetTitle: string;
  sheetText: string;
  ink: string;
  recolor: string;
  keepBlack: string;
  all: string;
  otherColor: string;
  chooseColor: string;
  convert: string;
  converting: string;
  convertingPage: (done: number, total: number) => string;
  actionsLabel: string;
  print: string;
  preview: string;
  share: string;
  download: string;
  close: string;
  pageOf: (total: number) => string;
  previewAlt: string;
  pages: (count: number) => string;
  pdfReady: (count: number) => string;
  fileSuffix: string;
  tutorialTitle: string;
  tutorialSteps: { title: string; body: string }[];
  next: string;
  start: string;
  skip: string;
  settings: string;
  effects: string;
  effectAuto: string;
  effectGlass: string;
  effectLight: string;
  animations: string;
  glassLevel: string;
  errors: {
    notPdf: string;
    tooBig: (size: string) => string;
    password: string;
    invalid: string;
    memory: string;
    generic: string;
    tooManyPages: (pages: number, max: number) => string;
    encode: string;
    canvas: string;
  };
  inks: InkOption[];
};

const it: Copy = {
  documentTitle: "InkFix — Stampa senza nero",
  language: "Lingua",
  tutorialButton: "Tutorial",
  change: "Cambia",
  redo: "Rifai",
  choose: "Scegli un PDF",
  dropHint: "Tocca o trascina un PDF",
  sheetTitle: "Stampa senza nero.",
  sheetText: "Il nero diventa il colore che hai ancora in cartuccia.",
  ink: "Inchiostro",
  recolor: "Ricolora",
  keepBlack: "Solo nero",
  all: "Tutto",
  otherColor: "Altro colore",
  chooseColor: "Scegli un altro colore",
  convert: "Converti",
  converting: "Conversione…",
  convertingPage: (done, total) => `Conversione ${done} di ${total}`,
  actionsLabel: "Azioni PDF",
  print: "Stampa",
  preview: "Anteprima",
  share: "Condividi",
  download: "Scarica PDF",
  close: "Chiudi",
  pageOf: (total) => (total > 1 ? `Pagina 1 di ${total}` : "Pagina 1"),
  previewAlt: "Prima pagina del PDF convertito",
  pages: (count) => `${count} ${count === 1 ? "pagina" : "pagine"}`,
  pdfReady: (count) =>
    `PDF pronto, ${count === 1 ? "1 pagina" : `${count} pagine`}`,
  fileSuffix: "-colore.pdf",
  tutorialTitle: "Come funziona",
  tutorialSteps: [
    {
      title: "Scegli un PDF",
      body: "Il file resta sul dispositivo. Niente upload.",
    },
    {
      title: "Scegli l'inchiostro",
      body: "Il nero diventa il colore che hai in cartuccia.",
    },
    {
      title: "Stampa o condividi",
      body: "Scarica il PDF, stampalo o condividilo.",
    },
  ],
  next: "Avanti",
  start: "Inizia",
  skip: "Salta",
  settings: "Impostazioni",
  effects: "Effetti",
  effectAuto: "Auto",
  effectGlass: "Vetro",
  effectLight: "Leggero",
  animations: "Animazioni",
  glassLevel: "Intensità vetro",
  errors: {
    notPdf: "Scegli un file PDF.",
    tooBig: (size) => `Il file pesa ${size}. Il limite è 50 MB.`,
    password: "Questo PDF è protetto da password. Rimuovila e riprova.",
    invalid: "Il file non sembra un PDF leggibile.",
    memory: "Memoria insufficiente. Prova con un PDF più leggero.",
    generic: "Conversione non riuscita. Riprova.",
    tooManyPages: (pages, max) =>
      `Questo PDF ha ${pages} pagine. Il limite è ${max}.`,
    encode: "Impossibile codificare la pagina.",
    canvas: "Impossibile creare il canvas.",
  },
  inks: [
    { name: "Blu", hex: "#1d4ed8" },
    { name: "Blu notte", hex: "#1e3a8a" },
    { name: "Marrone", hex: "#7c4a21" },
    { name: "Verde acqua", hex: "#0f766e" },
    { name: "Viola", hex: "#6d28d9" },
  ],
};

const en: Copy = {
  documentTitle: "InkFix — Print without black ink",
  language: "Language",
  tutorialButton: "Tutorial",
  change: "Change",
  redo: "Redo",
  choose: "Choose a PDF",
  dropHint: "Tap or drop a PDF",
  sheetTitle: "Print without black ink.",
  sheetText: "Black ink becomes whatever colour your cartridge still has.",
  ink: "Ink",
  recolor: "Recolor",
  keepBlack: "Black only",
  all: "Everything",
  otherColor: "Other colour",
  chooseColor: "Choose another colour",
  convert: "Convert",
  converting: "Converting…",
  convertingPage: (done, total) => `Converting ${done} of ${total}`,
  actionsLabel: "PDF actions",
  print: "Print",
  preview: "Preview",
  share: "Share",
  download: "Download PDF",
  close: "Close",
  pageOf: (total) => (total > 1 ? `Page 1 of ${total}` : "Page 1"),
  previewAlt: "First page of the converted PDF",
  pages: (count) => `${count} ${count === 1 ? "page" : "pages"}`,
  pdfReady: (count) =>
    `PDF ready, ${count === 1 ? "1 page" : `${count} pages`}`,
  fileSuffix: "-color.pdf",
  tutorialTitle: "How it works",
  tutorialSteps: [
    {
      title: "Choose a PDF",
      body: "The file stays on your device. Nothing is uploaded.",
    },
    {
      title: "Pick the ink",
      body: "Black turns into the colour you still have.",
    },
    {
      title: "Print or share",
      body: "Download the PDF, print it, or send it.",
    },
  ],
  next: "Next",
  start: "Start",
  skip: "Skip",
  settings: "Settings",
  effects: "Effects",
  effectAuto: "Auto",
  effectGlass: "Glass",
  effectLight: "Light",
  animations: "Animations",
  glassLevel: "Glass intensity",
  errors: {
    notPdf: "Choose a PDF file.",
    tooBig: (size) => `The file is ${size}. The limit is 50 MB.`,
    password:
      "This PDF is password protected. Remove the password and try again.",
    invalid: "This file does not look like a readable PDF.",
    memory: "Not enough memory. Try a lighter PDF.",
    generic: "Conversion failed. Try again.",
    tooManyPages: (pages, max) =>
      `This PDF has ${pages} pages. The limit is ${max}.`,
    encode: "Could not encode the page.",
    canvas: "Could not create the canvas.",
  },
  inks: [
    { name: "Blue", hex: "#1d4ed8" },
    { name: "Navy", hex: "#1e3a8a" },
    { name: "Brown", hex: "#7c4a21" },
    { name: "Teal", hex: "#0f766e" },
    { name: "Violet", hex: "#6d28d9" },
  ],
};

export const copy: Record<Lang, Copy> = { it, en };
