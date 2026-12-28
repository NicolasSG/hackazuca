import { useContext } from "react";
import { Link, NavLink } from "react-router";
import logo from "../../images/logo.png";
import CurrentUserContext from "../../contexts/CurrentUserContext";
import { ADMIN_ROLE, PATHS } from "../../utils/config";

// Logged out: "Entrar". Logged in: the user's name, the favorites page and "Sair", plus the
// review page for an admin. While a saved login is being checked, neither shows, so "Entrar"
// does not flash before "Sair".
function Header({ isCheckingToken, onSigninClick, onSignout }) {
  const currentUser = useContext(CurrentUserContext);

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
        <img className="header__logo" src={logo} alt="Hackazuca" width="480" height="146" />
      </Link>
      {account}
    </header>
  );
}

export default Header;
