import Converter from "@/components/Converter";

const steps = [
  {
    title: "Drop a PDF",
    body: "Nothing is uploaded. The file stays on your device the whole time.",
  },
  {
    title: "Pick your ink",
    body: "Blue, brown, teal, violet or any color your printer still has.",
  },
  {
    title: "Print it",
    body: "You get a new PDF with crisp, ink-tinted pages at print resolution.",
  },
];

export default function Home() {
  return (
    <main className="shell">
      <header className="hero">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            A
          </span>
          InkFix
        </div>
        <h1>Print PDFs when the black cartridge is empty.</h1>
        <p className="lede">
          InkFix turns black text into blue, brown or any color you still have. Free,
          no sign-up, and the file never leaves your browser.
        </p>
      </header>

      <Converter />

      <section className="steps" aria-label="How it works">
        {steps.map((step, index) => (
          <div className="step" key={step.title}>
            <span className="step-number">{index + 1}</span>
            <h2>{step.title}</h2>
            <p>{step.body}</p>
          </div>
        ))}
      </section>

      <footer className="footer">
        <p>
          Built for the moment the black ink runs out. Everything runs locally with
          pdf.js and pdf-lib — no server, no uploads, no account.
        </p>
      </footer>
    </main>
  );
}
