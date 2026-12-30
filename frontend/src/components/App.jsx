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
import ReviewEditForm from "./ReviewEditForm/ReviewEditForm";
import CurrentUserContext from "../contexts/CurrentUserContext";
import {
  addFavorite, getCurrentUser, getFavorites, getHackathons, getReviewList, removeFavorite,
  reviewHackathon, signIn, signUp,
} from "../utils/api";
import { getToken, removeToken, saveToken } from "../utils/token";
import {
  darkThemeMedia, getPageTheme, getSavedTheme, getSystemTheme, saveTheme, setPageTheme,
} from "../utils/theme";
import {
  ADMIN_ROLE, HTTP_STATUS, MESSAGES, PATHS, POPUPS, THEMES,
} from "../utils/config";
import { getPublicFields, getReviewTab } from "../utils/review";

function App() {
  const navigate = useNavigate();
  const location = useLocation();

  // The logged-in user, or null. Provided to every component by CurrentUserContext.
  const [currentUser, setCurrentUser] = useState(null);
  // A saved token counts only after the API accepts it (see the effect below).
  const [isCheckingToken, setIsCheckingToken] = useState(() => Boolean(getToken()));
  const [activePopup, setActivePopup] = useState(null); // a value of POPUPS, or null
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  // The color theme, a value of THEMES: it starts as the one index.html put on the page.
  const [theme, setTheme] = useState(getPageTheme);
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
  // The event an admin is correcting in the popup opened from its card on the home page.
  const [editingHackathon, setEditingHackathon] = useState(null);

  const isLoadingFavorites = Boolean(currentUser) && favoritesOwnerId !== currentUser._id;
  const savedHackathonIds = favorites.map((favorite) => favorite.hackathon._id);
  // The status whose events /admin needs now, or null when no admin is on that page.
  const reviewStatus = currentUser?.role === ADMIN_ROLE && location.pathname === PATHS.admin
    ? getReviewTab(new URLSearchParams(location.search)).status
    : null;
  const isLoadingReview = Boolean(reviewStatus) && reviewListKey !== `${reviewStatus}:${reviewAttempt}`;

  // A protected page sent a logged-out user here (ProtectedRoute): the signin popup opens, and
  // after signing in the user goes back to that page.
  const signinFrom = location.state?.signinFrom ?? null;
  const shownPopup = activePopup ?? (signinFrom && !currentUser ? POPUPS.signin : null);

  useEffect(() => {
    setPageTheme(theme);
  }, [theme]);

  // Until the header button is used, the site follows the system's theme, also when it changes
  // with the site open.
  useEffect(() => {
    const followSystem = () => {
      if (!getSavedTheme()) setTheme(getSystemTheme());
    };
    darkThemeMedia.addEventListener("change", followSystem);
    return () => darkThemeMedia.removeEventListener("change", followSystem);
  }, []);

  // When the site opens, a token saved by an earlier visit is checked with the API. If someone
  // signs in before the answer comes (the check can be slow), the answer is about a token that
  // is no longer the saved one, and is ignored: it must not log out the new session.
  useEffect(() => {
    const token = getToken();
    if (!token) return;
    const isSameToken = () => getToken() === token;
    getCurrentUser(token)
      .then((user) => {
        if (isSameToken()) setCurrentUser(user);
      })
      .finally(() => setIsCheckingToken(false))
      .catch((err) => {
        if (!isSameToken()) return;
        // Expired or no longer valid: forget it. Any other failure (server down) keeps it for
        // the next visit; the user just sees the message.
        if (err.status === HTTP_STATUS.unauthorized || err.status === HTTP_STATUS.notFound) {
          removeToken();
          setNotice(MESSAGES.sessionEnded);
        } else {
          setNotice(err.message);
        }
      });
  }, []);

  const loadHackathons = useCallback(() => {
    getHackathons()
      .then((list) => {
        setHackathons(list);
        setHackathonsError(""); // after a failed reload, the list is good again
      })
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
        if (!isCurrent) return;
        setFavorites(list);
        setFavoritesError(""); // after a failed load, the list is good again
      })
      .finally(() => {
        if (isCurrent) setFavoritesOwnerId(currentUser._id);
      })
      .catch((err) => {
        if (!isCurrent) return;
        // /favoritos shows it in place of the list; the notice tells the home page too, whose
        // stars would otherwise all look unsaved.
        setFavoritesError(err.message);
        setNotice(err.message);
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
    return reviewHackathon(hackathon._id, changes, getToken()).then((updatedHackathon) => {
      // The answer has the possible duplicate as a bare id: the list keeps the one it loaded,
      // with its name and link.
      const reviewedHackathon = {
        ...updatedHackathon,
        possibleDuplicateOf: hackathon.possibleDuplicateOf,
      };
      const isStatusChanged = reviewedHackathon.status !== hackathon.status;
      setReviewList((list) => (isStatusChanged
        ? list.filter((item) => item._id !== reviewedHackathon._id)
        : list.map((item) => (item._id === reviewedHackathon._id ? reviewedHackathon : item))));
      if (isStatusChanged) {
        setNotice(reviewedHackathon.status === "approved"
          ? MESSAGES.reviewApproved(reviewedHackathon.name)
          : MESSAGES.reviewRejected(reviewedHackathon.name));
      }
      // The home page shows approved events only: when one is involved, it loads again, to show
      // the decision and the corrections. The admin's own favorites load again only when they can
      // change: the event is one of them, or a rejected event comes back (a favorite saved while it
      // was approved shows again). Each request counts toward the API's rate limit.
      if (hackathon.status === "approved" || reviewedHackathon.status === "approved") loadHackathons();
      if (savedHackathonIds.includes(reviewedHackathon._id)
        || (hackathon.status === "rejected" && reviewedHackathon.status === "approved")) {
        setFavoritesAttempt((attempt) => attempt + 1);
      }
    });
  }

  // The pencil on a card (home page, admins only): the corrections form opens in a popup.
  function openEditPopup(hackathon) {
    setEditingHackathon(hackathon);
    openPopup(POPUPS.edit);
  }

  // Saves the corrections from that popup. The answer is the stored event with the admin's data
  // too: the home list and the favorites take only its public fields, in place, so no list has
  // to load again. A failure stays in the form, with the API's message.
  function handleCardEdit(changes) {
    const { _id: hackathonId } = editingHackathon;
    setIsSubmitting(true);
    setFormError("");
    reviewHackathon(hackathonId, changes, getToken())
      .then((updatedHackathon) => {
        const publicFields = getPublicFields(updatedHackathon);
        const update = (hackathon) => (hackathon._id === hackathonId
          ? { ...hackathon, ...publicFields }
          : hackathon);
        setHackathons((list) => list.map(update));
        setFavorites((list) => list.map((favorite) => ({ ...favorite, hackathon: update(favorite.hackathon) })));
        closePopup();
        setNotice(MESSAGES.editSaved(updatedHackathon.name));
      })
      .finally(() => setIsSubmitting(false))
      .catch((err) => setFormError(err.message));
  }

  // "Favoritar" on a card: saves the hackathon, or removes it when it is already saved. Logged
  // out, it opens the signin popup instead.
  function handleFavoriteClick(hackathon) {
    if (!currentUser) {
      openPopup(POPUPS.signin);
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
      : addFavorite(hackathon._id, token).then((savedFavorite) => {
        if (isSameSession()) setFavorites((list) => [savedFavorite, ...list]);
      });
    request
      .finally(() => {
        requestedHackathonIds.current.delete(hackathon._id);
        setPendingHackathonIds((ids) => ids.filter((id) => id !== hackathon._id));
      })
      .catch((err) => {
        if (!isSameSession()) return;
        if (favorite && err.status === HTTP_STATUS.notFound) {
          dropFavorite(); // already removed, in another tab
        } else if (!favorite && err.status === HTTP_STATUS.conflict) {
          setFavoritesAttempt((attempt) => attempt + 1); // already saved elsewhere: reload
        } else {
          setNotice(err.message);
        }
      });
  }

  const closePopup = useCallback(() => {
    setActivePopup(null);
    setEditingHackathon(null);
    setFormError("");
    if (signinFrom) navigate(location.pathname, { replace: true, state: null });
  }, [signinFrom, navigate, location.pathname]);

  function openPopup(name) {
    setActivePopup(name);
    setFormError("");
  }

  // Saves the token and loads the user: the end of both signin and signup.
  function logIn({ email, password }) {
    return signIn({ email, password })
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
    signUp({ name, email, password })
      .then(() => logIn({ email, password }))
      .finally(() => setIsSubmitting(false))
      .catch((err) => setFormError(err.message));
  }

  function handleSignout() {
    removeToken();
    setCurrentUser(null);
    setActivePopup(null); // an admin's corrections popup, if open
    setEditingHackathon(null);
    setFavorites([]);
    setFavoritesOwnerId(null);
    setFavoritesError("");
    setReviewList([]);
    setReviewListKey(null);
    setReviewError("");
    navigate(PATHS.home);
  }

  // The header button: the other theme, saved, so the next visits open with it too.
  function handleThemeToggle() {
    const nextTheme = theme === THEMES.dark ? THEMES.light : THEMES.dark;
    setTheme(nextTheme);
    saveTheme(nextTheme);
  }

  return (
    <CurrentUserContext.Provider value={currentUser}>
      <div className="page">
        <Header
          isCheckingToken={isCheckingToken}
          theme={theme}
          onSigninClick={() => openPopup(POPUPS.signin)}
          onSignout={handleSignout}
          onThemeToggle={handleThemeToggle}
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
                onEditClick={openEditPopup}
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

        {shownPopup === POPUPS.signin && (
          <Popup title="Entrar" onClose={closePopup}>
            <Signin
              onSubmit={handleSignin}
              onSwitchToSignup={() => openPopup(POPUPS.signup)}
              isSubmitting={isSubmitting}
              serverError={formError}
            />
          </Popup>
        )}
        {shownPopup === POPUPS.signup && (
          <Popup title="Criar conta" onClose={closePopup}>
            <Signup
              onSubmit={handleSignup}
              onSwitchToSignin={() => openPopup(POPUPS.signin)}
              isSubmitting={isSubmitting}
              serverError={formError}
            />
          </Popup>
        )}
        {shownPopup === POPUPS.edit && editingHackathon && (
          <Popup title="Editar evento" isWide onClose={closePopup}>
            <ReviewEditForm
              id="card-edit-form"
              hackathon={editingHackathon}
              isSaving={isSubmitting}
              serverError={formError}
              onSubmit={handleCardEdit}
              onCancel={closePopup}
              isInPopup
            />
          </Popup>
        )}
        {notice && <Notice message={notice} onClose={() => setNotice("")} />}
      </div>
    </CurrentUserContext.Provider>
  );
}

export default App;
