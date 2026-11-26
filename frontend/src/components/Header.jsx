export default function Header({ activePage, onHome }) {
  return <header className="topbar">
    <button type="button" className="brand brand-button" onClick={onHome} aria-label="Oye-Tabiyat home"><span className="brand-mark">✚</span><span>Oye<span className="brand-accent">-Tabiyat</span></span></button>
    <nav aria-label="Main navigation"><button type="button" className={activePage === 'dashboard' ? 'active' : ''} onClick={onHome}>Home</button></nav>
    <div className="account-menu"><span className="account-email">Free access</span></div>
  </header>;
}
