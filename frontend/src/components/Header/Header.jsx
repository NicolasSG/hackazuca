import { useContext } from "react";
import { Link, NavLink } from "react-router";
import logo from "../../images/logo.png";
import logoDark from "../../images/logo-dark.png";
import CurrentUserContext from "../../contexts/CurrentUserContext";
import { ADMIN_ROLE, PATHS, THEMES } from "../../utils/config";

// Logged out: "Entrar". Logged in: the user's name, the favorites page and "Sair", plus the
// review page for an admin. While a saved login is being checked, neither shows, so "Entrar"
// does not flash before "Sair". The theme button comes last, for everyone; the dark theme has a
// light version of the logo.
function Header({
  isCheckingToken, theme, onSigninClick, onSignout, onThemeToggle,
}) {
  const currentUser = useContext(CurrentUserContext);
  const isDark = theme === THEMES.dark;
  const themeAction = isDark ? "Ativar tema claro" : "Ativar tema escuro";

  const getLinkClassName = ({ isActive }) => `header__link${isActive ? " header__link_active" : ""}`;

  let account = null;
  if (currentUser) {
    account = (
      <nav className="header__nav" aria-label="Sua conta">
        <p className="header__user">Olá, {currentUser.name}</p>
        {currentUser.role === ADMIN_ROLE && (
          <NavLink to={PATHS.admin} className={getLinkClassName}>Revisão</NavLink>
        )}
        <NavLink to={PATHS.favorites} className={getLinkClassName}>Favoritos</NavLink>
        <button className="header__button" type="button" onClick={onSignout}>Sair</button>
      </nav>
    );
  } else if (!isCheckingToken) {
    account = <button className="header__button" type="button" onClick={onSigninClick}>Entrar</button>;
  }

  return (
    <header className="header">
      <Link to={PATHS.home} className="header__home-link">
        <img className="header__logo" src={isDark ? logoDark : logo} alt="Hackazuca" width="480" height="146" />
      </Link>
      {/* The account and the theme button stay together on the right, also when they wrap
          below the logo on a phone. */}
      <div className="header__controls">
        {account}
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
      </div>
    </header>
  );
}

export default Header;
