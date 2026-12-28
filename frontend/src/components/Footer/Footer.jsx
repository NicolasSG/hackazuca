import { Link } from "react-router";
import { PATHS } from "../../utils/config";

// The year and the link to the page about how the events are checked.
function Footer() {
  return (
    <footer className="footer">
      <p className="footer__copyright">© {new Date().getFullYear()} Hackazuca</p>
      <Link className="footer__link" to={PATHS.howWeCheck}>Como conferimos os eventos</Link>
    </footer>
  );
}

export default Footer;
