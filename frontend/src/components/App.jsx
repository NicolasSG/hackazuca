import {
  useCallback, useEffect, useRef, useState,
} from "react";
import {
  Navigate, Route, Routes, useLocation, useNavigate,
} from "react-router";
import Header from "./Header/Header";
import Main from "./Main/Main";
import Favorites from "./Favorites/Favorites";
import Admin from "./Admin/Admin";
import HowWeCheck from "./HowWeCheck/HowWeCheck";
import Footer from "./Footer/Footer";
import Popup from "./Popup/Popup";
import Signin from "./Signin/Signin";
import Signup from "./Signup/Signup";
import ProtectedRoute from "./ProtectedRoute/ProtectedRoute";
import Notice from "./Notice/Notice";
import CurrentUserContext from "../contexts/CurrentUserContext";
import {
  addFavorite, getCurrentUser, getFavorites, getHackathons, getReviewList, removeFavorite,
  reviewHackathon, signin, signup,
} from "../utils/api";
import { getToken, removeToken, saveToken } from "../utils/token";
import { MESSAGES, PATHS } from "../utils/config";
import { getReviewTab } from "../utils/review";

function App() {
  const navigate = useNavigate();
  const location = useLocation();

  // The logged-in user, or null. Provided to every component by CurrentUserContext.
  const [currentUser, setCurrentUser] = useState(null);
  // A saved token counts only after the API accepts it (see the effect below).
  const [isCheckingToken, setIsCheckingToken] = useState(() => Boolean(getToken()));
  const [activePopup, setActivePopup] = useState(null); // "signin", "signup" or null
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  // The public list, loaded once when the site opens; the home page filters and sorts it.
  const [hackathons, setHackathons] = useState([]);
  const [isLoadingHackathons, setIsLoadingHackathons] = useState(true);
  const [hackathonsError, setHackathonsError] = useState("");
  // The logged-in user's favorites ({ _id, hackathon }), loaded each time someone logs in (see
  // the effect below). `favoritesOwnerId` says whose list is loaded: until it is the current
  // user's, the list is still loading.
  const [favorites, setFavorites] = useState([]);
  const [favoritesOwnerId, setFavoritesOwnerId] = useState(null);
  const [favoritesError, setFavoritesError] = useState("");
  const [favoritesAttempt, setFavoritesAttempt] = useState(0); // a new value loads the list again
  // Hackathons whose "Favoritar" request has not been answered yet: the cards show them as
  // waiting. The click handler checks the ref instead, which changes at once: two quick clicks
  // can both come before React draws the state again.
  const [pendingHackathonIds, setPendingHackathonIds] = useState([]);
  const requestedHackathonIds = useRef(new Set());
  // /admin: the events of the open tab, loaded each time a tab opens (see the effect below).
  // `reviewListKey` says which tab, and which attempt, the list belongs to: until it is the open
  // tab's, the list is still loading.
  const [reviewList, setReviewList] = useState([]);
  const [reviewListKey, setReviewListKey] = useState(null);
  const [reviewError, setReviewError] = useState("");
  const [reviewAttempt, setReviewAttempt] = useState(0); // a new value loads the tab again

  const isLoadingFavorites = Boolean(currentUser) && favoritesOwnerId !== currentUser._id;
  const savedHackathonIds = favorites.map((favorite) => favorite.hackathon._id);
  // The status whose events /admin needs now, or null when no admin is on that page.
  const reviewStatus = currentUser?.role === "admin" && location.pathname === PATHS.admin
    ? getReviewTab(new URLSearchParams(location.search)).status
    : null;
  const isLoadingReview = Boolean(reviewStatus) && reviewListKey !== `${reviewStatus}:${reviewAttempt}`;

  // A protected page sent a logged-out user here (ProtectedRoute): the signin popup opens, and
  // after signing in the user goes back to that page.
  const signinFrom = location.state?.signinFrom ?? null;
  const shownPopup = activePopup ?? (signinFrom && !currentUser ? "signin" : null);

  // When the site opens, a token saved by an earlier visit is checked with the API.
  useEffect(() => {
    const token = getToken();
    if (!token) return;
    getCurrentUser(token)
      .then((user) => setCurrentUser(user))
      .finally(() => setIsCheckingToken(false))
      .catch((err) => {
        // Expired or no longer valid: forget it. Any other failure (server down) keeps it for
        // the next visit; the user just sees the message.
        if (err.status === 401 || err.status === 404) {
          removeToken();
          setNotice(MESSAGES.sessionEnded);
        } else {
          setNotice(err.message);
        }
      });
  }, []);

  const loadHackathons = useCallback(() => {
    getHackathons()
      .then((list) => setHackathons(list))
      .finally(() => setIsLoadingHackathons(false))
      .catch((err) => setHackathonsError(err.message));
  }, []);

  useEffect(() => {
    loadHackathons();
  }, [loadHackathons]);

  function handleHackathonsRetry() {
    setIsLoadingHackathons(true);
    setHackathonsError("");
    loadHackathons();
  }

  // Someone logged in (signin, signup or a saved token): load their favorites. An answer that
  // arrives after they logged out, or after a newer request, is ignored.
  useEffect(() => {
    if (!currentUser) return undefined;
    let isCurrent = true;
    getFavorites(getToken())
      .then((list) => {
        if (isCurrent) setFavorites(list);
      })
      .finally(() => {
        if (isCurrent) setFavoritesOwnerId(currentUser._id);
      })
      .catch((err) => {
        if (isCurrent) setFavoritesError(err.message);
      });
    return () => {
      isCurrent = false;
    };
  }, [currentUser, favoritesAttempt]);

  function handleFavoritesRetry() {
    setFavoritesOwnerId(null);
    setFavoritesError("");
    setFavoritesAttempt((attempt) => attempt + 1);
  }

  // An admin opened a tab of /admin: load its events. An answer for a tab that is no longer open,
  // or that comes after a signout, is ignored.
  useEffect(() => {
    if (!reviewStatus) return undefined;
    let isCurrent = true;
    getReviewList(reviewStatus, getToken())
      .then((list) => {
        if (!isCurrent) return;
        setReviewList(list);
        setReviewError("");
      })
      .finally(() => {
        if (isCurrent) setReviewListKey(`${reviewStatus}:${reviewAttempt}`);
      })
      .catch((err) => {
        if (isCurrent) setReviewError(err.message);
      });
    return () => {
      isCurrent = false;
    };
  }, [reviewStatus, reviewAttempt]);

  function handleReviewRetry() {
    setReviewAttempt((attempt) => attempt + 1);
  }

  // A decision or a correction on /admin. Returns the request, so the event's own buttons can
  // show that it is saving, and its failure. An event whose status changed leaves the open tab.
  function handleReview(hackathon, changes) {
    return reviewHackathon(hackathon._id, changes, getToken()).then((updated) => {
      // The answer has the possible duplicate as a bare id: the list keeps the one it loaded,
      // with its name and link.
      const saved = { ...updated, possibleDuplicateOf: hackathon.possibleDuplicateOf };
      const statusChanged = saved.status !== hackathon.status;
      setReviewList((list) => (statusChanged
        ? list.filter((item) => item._id !== saved._id)
        : list.map((item) => (item._id === saved._id ? saved : item))));
      if (statusChanged) {
        setNotice(saved.status === "approved"
          ? MESSAGES.reviewApproved(saved.name)
          : MESSAGES.reviewRejected(saved.name));
      }
      // The home page shows approved events only: when one is involved, it loads again, to show
      // the decision and the corrections. The admin's own favorites load again only when they can
      // change: the event is one of them, or a rejected event comes back (a favorite saved while it
      // was approved shows again). Each request counts toward the API's rate limit.
      if (hackathon.status === "approved" || saved.status === "approved") loadHackathons();
      if (savedHackathonIds.includes(saved._id)
        || (hackathon.status === "rejected" && saved.status === "approved")) {
        setFavoritesAttempt((attempt) => attempt + 1);
      }
    });
  }

  // "Favoritar" on a card: saves the hackathon, or removes it when it is already saved. Logged
  // out, it opens the signin popup instead.
  function handleFavoriteClick(hackathon) {
    if (!currentUser) {
      openPopup("signin");
      return;
    }
    if (requestedHackathonIds.current.has(hackathon._id)) return;

    const token = getToken();
    // An answer that arrives after a signout must not touch the (now empty) list.
    const isSameSession = () => getToken() === token;
    const favorite = favorites.find((item) => item.hackathon._id === hackathon._id);
    const dropFavorite = () => setFavorites((list) => list.filter((item) => item._id !== favorite._id));

    requestedHackathonIds.current.add(hackathon._id);
    setPendingHackathonIds((ids) => [...ids, hackathon._id]);
    const request = favorite
      ? removeFavorite(favorite._id, token).then(() => {
        if (isSameSession()) dropFavorite();
      })
      : addFavorite(hackathon._id, token).then((saved) => {
        if (isSameSession()) setFavorites((list) => [saved, ...list]);
      });
    request
      .finally(() => {
        requestedHackathonIds.current.delete(hackathon._id);
        setPendingHackathonIds((ids) => ids.filter((id) => id !== hackathon._id));
      })
      .catch((err) => {
        if (!isSameSession()) return;
        if (favorite && err.status === 404) {
          dropFavorite(); // already removed, in another tab
        } else if (!favorite && err.status === 409) {
          setFavoritesAttempt((attempt) => attempt + 1); // already saved elsewhere: reload
        } else {
          setNotice(err.message);
        }
      });
  }

  const closePopup = useCallback(() => {
    setActivePopup(null);
    setFormError("");
    if (signinFrom) navigate(location.pathname, { replace: true, state: null });
  }, [signinFrom, navigate, location.pathname]);

  function openPopup(name) {
    setActivePopup(name);
    setFormError("");
  }

  // Saves the token and loads the user: the end of both signin and signup.
  function logIn({ email, password }) {
    return signin({ email, password })
      .then(({ token }) => {
        saveToken(token);
        return getCurrentUser(token);
      })
      .then((user) => {
        setCurrentUser(user);
        setActivePopup(null);
        if (signinFrom) navigate(signinFrom, { replace: true });
      });
  }

  function handleSignin(credentials) {
    setIsSubmitting(true);
    setFormError("");
    logIn(credentials)
      .finally(() => setIsSubmitting(false))
      .catch((err) => setFormError(err.message));
  }

  // The API answers a signup with the new user only, so signing in comes right after.
  function handleSignup({ name, email, password }) {
    setIsSubmitting(true);
    setFormError("");
    signup({ name, email, password })
      .then(() => logIn({ email, password }))
      .finally(() => setIsSubmitting(false))
      .catch((err) => setFormError(err.message));
  }

  function handleSignout() {
    removeToken();
    setCurrentUser(null);
    setFavorites([]);
    setFavoritesOwnerId(null);
    setFavoritesError("");
    setReviewList([]);
    setReviewListKey(null);
    setReviewError("");
    navigate(PATHS.home);
  }

  return (
    <CurrentUserContext.Provider value={currentUser}>
      <div className="page">
        <Header
          isCheckingToken={isCheckingToken}
          onSigninClick={() => openPopup("signin")}
          onSignout={handleSignout}
        />
        <Routes>
          <Route
            path={PATHS.home}
            element={(
              <Main
                hackathons={hackathons}
                isLoading={isLoadingHackathons}
                error={hackathonsError}
                onRetry={handleHackathonsRetry}
                savedHackathonIds={savedHackathonIds}
                pendingHackathonIds={pendingHackathonIds}
                onFavoriteClick={handleFavoriteClick}
              />
            )}
          />
          <Route
            path={PATHS.favorites}
            element={(
              <ProtectedRoute isCheckingToken={isCheckingToken}>
                <Favorites
                  favorites={favorites}
                  isLoading={isLoadingFavorites}
                  error={favoritesError}
                  onRetry={handleFavoritesRetry}
                  savedHackathonIds={savedHackathonIds}
                  pendingHackathonIds={pendingHackathonIds}
                  onFavoriteClick={handleFavoriteClick}
                />
              </ProtectedRoute>
            )}
          />
          <Route
            path={PATHS.admin}
            element={(
              <ProtectedRoute isCheckingToken={isCheckingToken} adminOnly>
                <Admin
                  reviewList={reviewList}
                  isLoading={isLoadingReview}
                  error={reviewError}
                  onRetry={handleReviewRetry}
                  onReview={handleReview}
                />
              </ProtectedRoute>
            )}
          />
          <Route path={PATHS.howWeCheck} element={<HowWeCheck />} />
          {/* Any other address goes back to the home page. */}
          <Route path="*" element={<Navigate to={PATHS.home} replace />} />
        </Routes>
        <Footer />

        {shownPopup === "signin" && (
          <Popup title="Entrar" onClose={closePopup}>
            <Signin
              onSubmit={handleSignin}
              onSwitchToSignup={() => openPopup("signup")}
              isSubmitting={isSubmitting}
              serverError={formError}
            />
          </Popup>
        )}
        {shownPopup === "signup" && (
          <Popup title="Criar conta" onClose={closePopup}>
            <Signup
              onSubmit={handleSignup}
              onSwitchToSignin={() => openPopup("signin")}
              isSubmitting={isSubmitting}
              serverError={formError}
            />
          </Popup>
        )}
        {notice && <Notice message={notice} onClose={() => setNotice("")} />}
      </div>
    </CurrentUserContext.Provider>
  );
}

export default App;
