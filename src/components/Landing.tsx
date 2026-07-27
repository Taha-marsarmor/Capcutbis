interface LandingProps {
  onStart: () => void
}

export function Landing({ onStart }: LandingProps) {
  return (
    <div className="landing">
      <div className="landing__atmosphere" aria-hidden />
      <nav className="landing__nav">
        <a className="brand" href="#top" onClick={(e) => e.preventDefault()}>
          <span className="brand__mark" aria-hidden />
          Cadence
        </a>
        <button type="button" className="btn btn--primary" onClick={onStart}>
          Ouvrir le studio
        </button>
      </nav>

      <header className="landing__hero" id="top">
        <div className="landing__copy">
          <p className="landing__kicker">Montage photo × rythme musical</p>
          <h1 className="brand-hero">Cadence</h1>
          <p className="landing__lead">
            Sélectionnez vos photos, choisissez une musique — l’IA cale chaque plan sur les beats
            pour un rendu stylé façon CapCut.
          </p>
          <div className="landing__cta">
            <button type="button" className="btn btn--primary btn--lg" onClick={onStart}>
              Créer mon montage
            </button>
            <span className="landing__note">100 % dans le navigateur · sans compte</span>
          </div>
        </div>
        <div className="landing__visual" aria-hidden>
          <div className="phone">
            <div className="phone__screen">
              <div className="phone__shot phone__shot--a" />
              <div className="phone__shot phone__shot--b" />
              <div className="phone__shot phone__shot--c" />
              <div className="phone__beat">
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
              </div>
            </div>
          </div>
        </div>
      </header>

      <section className="landing__steps">
        <h2>Trois gestes. Un film.</h2>
        <p className="landing__steps-lead">Le rythme de la musique dicte le montage — pas l’inverse.</p>
        <ol>
          <li>
            <strong>Photos</strong>
            <span>Importez une sélection, réordonnez-la.</span>
          </li>
          <li>
            <strong>Musique</strong>
            <span>Piste démo ou fichier audio personnel.</span>
          </li>
          <li>
            <strong>Style IA</strong>
            <span>Viral, ciné, pulse… sync automatique sur les beats.</span>
          </li>
        </ol>
      </section>
    </div>
  )
}
