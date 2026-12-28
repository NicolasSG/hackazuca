import { useContext } from "react";
import { Navigate, useLocation } from "react-router";
import CurrentUserContext from "../../contexts/CurrentUserContext";
import { ADMIN_ROLE, PATHS } from "../../utils/config";

// Wraps a page that needs login. Anyone not logged in goes to the home page with the signin
// popup open, and comes back to this page after signing in (App reads `signinFrom`). While a
// saved token is still being checked, nothing is shown yet, so a logged-in user is not sent away.
// With `adminOnly`, a logged-in user who is not an admin goes to the home page (the API refuses
// them anyway: this only spares them a page of errors).
function ProtectedRoute({ isCheckingToken, adminOnly = false, children }) {
  const currentUser = useContext(CurrentUserContext);
  const location = useLocation();

  if (isCheckingToken) return null;
  if (!currentUser) {
    return (
      <Navigate
        to={PATHS.home}
        replace
        state={{ signinFrom: `${location.pathname}${location.search}` }}
      />
    );
  }
  if (adminOnly && currentUser.role !== ADMIN_ROLE) return <Navigate to={PATHS.home} replace />;
  return children;
}

export default ProtectedRoute;
