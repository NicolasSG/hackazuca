import {
  useContext, useEffect, useRef, useState,
} from "react";
import { Link, NavLink } from "react-router";
import logo from "../../images/logo.png";
import logoDark from "../../images/logo-dark.png";
import CurrentUserContext from "../../contexts/CurrentUserContext";
import { ADMIN_ROLE, PATHS, THEMES } from "../../utils/config";

// The theme button, then the account. Logged out: "Entrar". Logged in: the user's name, the
// favorites page and "Sair", plus the review page for an admin; on phones these are a menu opened
// by a button (header.css). While a saved login is being checked, neither shows, so "Entrar"
// does not flash before "Sair". The dark theme has a light version of the logo.
function Header({
  isCheckingToken, theme, onSigninClick, onSignout, onThemeToggle,
}) {
  const currentUser = useContext(CurrentUserContext);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const accountRef = useRef(null);
  const menuButtonRef = useRef(null);
  const isDark = theme === THEMES.dark;
  const themeAction = isDark ? "Ativar tema claro" : "Ativar tema escuro";

  // The open menu closes on a click anywhere outside it, or on Escape, which gives the focus
  // back to its button.
  useEffect(() => {
    if (!isMenuOpen) return undefined;
    const handlePointerDown = (event) => {
      if (!accountRef.current?.contains(event.target)) setIsMenuOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key !== "Escape") return;
      setIsMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMenuOpen]);

  const closeMenu = () => setIsMenuOpen(false);

  function handleSignoutClick() {
    setIsMenuOpen(false); // so it is not open at the next login
    onSignout();
  }

  const getLinkClassName = ({ isActive }) => `header__link${isActive ? " header__link_active" : ""}`;

  let account = null;
  if (currentUser) {
    account = (
      <div className="header__account" ref={accountRef}>
        {/* Phones only. Its name stays "Menu"; aria-expanded says whether it is open. */}
        <button
          className="header__menu-button"
          type="button"
          ref={menuButtonRef}
          aria-label="Menu"
          aria-expanded={isMenuOpen}
          aria-controls="header-menu"
          title={isMenuOpen ? "Fechar menu" : "Abrir menu"}
          onClick={() => setIsMenuOpen((open) => !open)}
        >
          {isMenuOpen ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
        <nav className={`header__nav${isMenuOpen ? " header__nav_open" : ""}`} id="header-menu" aria-label="Sua conta">
          <p className="header__user">Olá, {currentUser.name}</p>
          {currentUser.role === ADMIN_ROLE && (
            <NavLink to={PATHS.admin} className={getLinkClassName} onClick={closeMenu}>Revisão</NavLink>
          )}
          <NavLink to={PATHS.favorites} className={getLinkClassName} onClick={closeMenu}>Favoritos</NavLink>
          <button className="header__button" type="button" onClick={handleSignoutClick}>Sair</button>
        </nav>
      </div>
    );
  } else if (!isCheckingToken) {
    account = <button className="header__button" type="button" onClick={onSigninClick}>Entrar</button>;
  }

  return (
    <header className="header">
      <Link to={PATHS.home} className="header__home-link">
        <img className="header__logo" src={isDark ? logoDark : logo} alt="Hackazuca" width="480" height="146" />
      </Link>
      <div className="header__controls">
        {/* Its name says what a click does: a moon in the light theme, a sun in the dark one. */}
        <button className="header__theme" type="button" aria-label={themeAction} title={themeAction} onClick={onThemeToggle}>
          {isDark ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
            </svg>
          )}
        </button>
        {account}
      </div>
    </header>
  );
}

export default Header;
