import Link from 'next/link';

export default function LandingPage() {
  return (
    <main className="landing-shell">
      <header className="landing-nav">
        <Link href="/" className="brand"><span className="brand-mark">M</span><span>MediTrack</span></Link>
        <nav aria-label="Main navigation"><a href="#platform">Platform</a><a href="#operations">Operations</a><Link className="button button-secondary" href="/login">Sign in</Link></nav>
      </header>
      <section className="landing-hero" id="platform">
        <div className="landing-copy">
          <div className="eyebrow">Hospital operations, with clarity</div>
          <h1>Make hospital equipment operations easier to see.</h1>
          <p>MediTrack centralizes equipment inventory and maintenance status for authorized hospital teams. Department, ward, and bed management are planned modules.</p>
          <div className="landing-actions"><Link className="button button-primary" href="/login">Sign in to MediTrack</Link><Link className="landing-secondary" href="#operations">Explore the platform <span aria-hidden="true">↓</span></Link></div>
          <p className="landing-note">Built for hospital operations. No patient medical records.</p>
        </div>
        <div className="landing-preview" aria-label="Illustrative preview of MediTrack operational sections">
          <div className="preview-top"><span className="preview-mark">M</span><div><strong>Operations workspace</strong><span>Hospital overview</span></div><span className="preview-live">Workspace</span></div>
          <div className="preview-stat-row"><div><span>Available now</span><b>Equipment</b></div><div><span>Available now</span><b>Due dates</b></div><div><span>Planned module</span><b>Wards & beds</b></div></div>
          <div className="preview-table"><div className="preview-table-head"><span>Operational areas</span><span>Modules</span></div><div><i>01</i><span>Equipment register</span><small>Track status and service dates</small></div><div><i>02</i><span>Ward capacity</span><small>View beds by availability</small></div><div><i>03</i><span>Maintenance</span><small>Follow scheduled work</small></div></div>
          <div className="preview-foot"><span>Access is scoped to your hospital membership.</span><b>Secure workspace</b></div>
        </div>
      </section>
      <section className="landing-features" id="operations">
        <div><span className="feature-number">01</span><h2>Know what is available</h2><p>Keep equipment records organized by category, department, location, and operational status.</p></div>
        <div><span className="feature-number">02</span><h2>Plan maintenance</h2><p>See overdue and upcoming service needs alongside the equipment they affect.</p></div>
          <div><span className="feature-number">03</span><h2>Grow into facilities</h2><p>Ward and bed management are planned next, with availability derived from real bed records.</p></div>
      </section>
      <footer className="landing-footer"><Link href="/" className="brand"><span className="brand-mark">M</span><span>MediTrack</span></Link><span>Hospital operations management</span><Link href="/login">Sign in</Link></footer>
    </main>
  );
}
