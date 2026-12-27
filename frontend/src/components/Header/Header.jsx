import { Link } from "react-router";
import logo from "../../images/logo.png";
import { PATHS } from "../../utils/config";

// Styled in step 2; "Entrar" opens the signin popup in step 3.
function Header() {
  return (
    <header className="header">
      <Link to={PATHS.home} className="header__home-link">
        <img className="header__logo" src={logo} alt="Hackazuca" width="480" height="146" />
      </Link>
      <button className="header__button" type="button">Entrar</button>
    </header>
  );
}

export default Header;
