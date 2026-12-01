import Converter from "@/components/Converter";

export default function Home() {
  return (
    <div className="page">
      <header className="masthead">
        <a className="wordmark" href="/">
          InkFix
          <span className="wordmark-dot" aria-hidden="true" />
        </a>
        <a
          className="source"
          href="https://github.com/Gcuore/inkfix"
          target="_blank"
          rel="noreferrer"
        >
          Source
        </a>
      </header>

      <main>
        <section className="intro">
          <h1>Print without black ink.</h1>
          <p>
            Recolor the black text in any PDF with the ink your printer still has.
            Free, no sign-up, and the file never leaves your browser.
          </p>
        </section>

        <Converter />
      </main>

      <footer className="footer">
        Runs entirely in your browser with pdf.js and pdf-lib. No uploads, no account.
      </footer>
    </div>
  );
}
