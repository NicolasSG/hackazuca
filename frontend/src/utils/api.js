// Every call to the Hackazuca API is in this file. Each function returns a promise with the
// response's data; a failure rejects with an ApiError whose message is in Portuguese, ready to
// show to the user (the API's own message, or one of ours when the server cannot be reached).
import { API_URL, MESSAGES } from "./config";

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "ApiError";
    this.status = status; // 0 when the server could not be reached
  }
}

// The first then() of every request: the JSON data when the answer is ok, otherwise a rejection
// with the message the API sent ({ message }).
function checkResponse(res) {
  if (res.ok) return res.json();
  return res.json()
    .catch(() => ({}))
    .then((body) => Promise.reject(new ApiError(res.status, body.message || MESSAGES.unknown)));
}

function sendRequest(path, { method = "GET", body, token } = {}) {
  const headers = { Accept: "application/json" };
  if (body) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  return fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  }).then(checkResponse, () => Promise.reject(new ApiError(0, MESSAGES.network)));
}

// Creates an account. Answers the new user, without a token: signin comes next.
export const signup = ({ name, email, password }) => sendRequest("/signup", {
  method: "POST",
  body: { name, email, password },
});

// Answers { token }.
export const signin = ({ email, password }) => sendRequest("/signin", {
  method: "POST",
  body: { email, password },
});

// The logged-in user ({ _id, email, name, role }); also how a saved token is checked.
export const getCurrentUser = (token) => sendRequest("/users/me", { token });

// The approved hackathons, ended ones included (public, no login).
export const getHackathons = () => sendRequest("/hackathons");

// The user's favorites, newest first: [{ _id, hackathon: { _id, name, ... }, createdAt }].
export const getFavorites = (token) => sendRequest("/favorites", { token });

// Answers the new favorite, in the same shape. 409 if it was already saved.
export const addFavorite = (hackathonId, token) => sendRequest("/favorites", {
  method: "POST",
  body: { hackathonId },
  token,
});

// Takes the favorite's own _id, not the hackathon's. 404 if it is already gone.
export const removeFavorite = (favoriteId, token) => sendRequest(`/favorites/${favoriteId}`, {
  method: "DELETE",
  token,
});

// /admin (admins only; anyone else gets 403). The stored events with one status ("pending",
// "approved" or "rejected"), newest first, with the reviewer AI's verdict and quotes, the
// suggested date changes and the possible duplicate ({ _id, name, link, status }).
export const getReviewList = (status, token) => sendRequest(
  `/admin/hackathons?status=${encodeURIComponent(status)}`,
  { token },
);

// A decision ({ status: "approved" }, or { status: "rejected", rejectionReason }), corrections
// of the fields (null clears one), or both. Answers the updated event, with possibleDuplicateOf
// as a bare id.
export const reviewHackathon = (hackathonId, changes, token) => sendRequest(
  `/admin/hackathons/${hackathonId}`,
  { method: "PATCH", body: changes, token },
);
