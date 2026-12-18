# TripleTen rubric

Checklist from the rubric Nicolas pasted on 2026-12-09, in our own words. The project brief is not followed: it starts with the front end, and the tutors agreed that this project starts with the back end. Numbers are the rubric's points; stage 2 adds up to about 100. The items under "Rejected without review" have no points: if one fails, the project goes back without a review.

## Stage 2: back end

### Rejected without review
- Signup with valid data must create the user.
- `npm run dev` must start the app once the dependencies are installed.

### Performance criteria
- **Infrastructure files (3.64):**
  - `package.json`, `.editorconfig` and `.gitignore`, with at least `node_modules` in `.gitignore`.
  - `.eslintrc` extends `airbnb-base`, and its devDependencies are installed.
  - `.eslintrc` makes an exception for `_id`.
  - `eslint-disable`, `eslint-disable-line` and `eslint-disable-next-line` comments are forbidden.
- **No lint errors (3.64):** `npx eslint .` reports nothing.
- **Scripts (3.64):** `npm run start` serves on `localhost:3000`, and `npm run dev` does the same with hot reload.
- **Routes (21.81):**
  - `GET /users/me` returns the user's email and name.
  - `POST /signup` creates a user from the request body.
  - `POST /signin` returns a JWT for the right email and password.
  - A `GET` returns the data the user saved.
  - A `POST` creates a saved item from the body.
  - A `DELETE` removes a saved item by `_id`.
- **Ownership (3.64):** users cannot delete other users' saved items.
- **Authorization (3.64):** every route needs authorization except `/signin` and `/signup`. Here `GET /api/hackathons` is public too (read-only, approved events only), kept by Nicolas on 2026-12-18 and explained in `README.md`.
- **Route files (3.64):** user routes and data routes are in separate files.
- **Errors (7.28):**
  - The API uses status codes 400, 401, 403, 404, 409 and 500.
  - Every error response has a status and a message that match the error.
  - Async handlers end in `catch()`.
  - Raw database or Node.js errors never reach the client.
- **Passwords (3.64):** they are stored hashed, and the hash is never returned.
- **Validation (7.28):**
  - Requests are checked against schemas before the controller: the body, and the headers and params where they apply.
  - A request that fails never reaches the controller, and the client gets a validation error.
  - Data is also validated before it is saved.
- **Database address (7.28):** in production it comes from `process.env`.
- **HTTPS (3.64):** the server answers over HTTPS at the domain written in `README.md`.
- **JWT secret (7.28):** (on Vercel, see "Deploy on Vercel" below)
  - In production it is in a `.env` file that is not in git.
  - In development (`NODE_ENV !== 'production'`) the app works with no `.env` file.

### Good practices (2.14 each)
- `routes/index.js` connects all routes, and `app.js` uses it as the main route.
- Async code uses promises or async/await.
- Validation is in a separate module.
- **Logging:** (on Vercel, see "Deploy on Vercel" below)
  - Every request and response goes to `request.log`.
  - Every error goes to `error.log`.
  - Log files are not in git.
- Errors are handled by a centralized handler.
- That centralized handler is in a separate module.
- The API is under `/api` or an `api.` subdomain, not the bare domain.

### Recommendations (1 each)
- API errors are classes that extend `Error`.
- Helmet sets the security headers.
- **Configuration in separate files:**
  - A config file holds the Mongo address and the development JWT secret.
  - A constants file holds the response and error messages.
- A rate limiter caps the requests from one IP in a time window.
- The rate limiter is in its own file, imported in `app.js`.

### Deploy on Vercel (decided by Nicolas on 2026-12-18)

The API runs as a Vercel function (Express, Root Directory `backend`) with MongoDB Atlas. The criteria above stay as the rubric wrote them, since they are what the reviewer checks. This is how each one that the deploy touches is met:

| Criterion | On Vercel |
|---|---|
| Database address from `process.env` | `DB_URL` (Atlas) set in the Vercel project's Environment Variables |
| HTTPS at the domain in `README.md` | `https://<project>.vercel.app`, HTTPS by default |
| API under `/api` | Every route is under `/api` in the code: `https://<project>.vercel.app/api/...` |
| Rate limiter | Configured as before. `trust proxy` is on, so each client IP has its own count. The count lives in each instance's memory, so it is approximate when Vercel runs several instances. |
| JWT secret in a `.env` file, not in git | **Differs from the text:** a Vercel function has no `.env` file. `JWT_SECRET` is set in the Environment Variables, which are not in git, and the code reads it from `process.env` the same way. |
| Requests in `request.log`, errors in `error.log` | **Differs from the text:** Vercel's filesystem is read-only. Locally (`npm run dev`, which a reviewer runs) the two files are written; on Vercel the same JSON lines go to the console and show in the project's Logs tab. |

The two items that differ were also the setup of Nicolas's previous project (`web_project_api_full`, deployed on Vercel). Nicolas accepted both on 2026-12-18.

## Stage 3: React authorization (for later)

- **Rejected without review:**
  - no pull request sent for review;
  - API data not shown;
  - signup or signin broken;
  - build or run errors;
  - app not deployed.
- **Header:** it shows "Entrar" when logged out and "Sair" when logged in. Data is restored from `localStorage` when `App` mounts.
- **Signup and signin:**
  - They are popups.
  - A successful signup logs the user in, and a successful signin closes the popup.
  - Every form is validated on the client.
- **Routes:**
  - At least one route uses a `ProtectedRoute` HOC.
  - A logged-out user who opens it goes to `/` with the signin popup open.
  - `/` is not protected.
  - After signout the user goes to `/`.
- **Router:** React Router v5 API (`useHistory`, `<Switch />`, `<Route />`, `<Redirect />`). **Decided by Nicolas on 2026-12-18:** use the current React Router instead (`useNavigate`, `<Routes />`, `<Route />`, `<Navigate />`).
- **JWT:**
  - It is kept in `localStorage`.
  - It is checked by a request to the server, not only read from storage.
  - It is deleted on signout.
- **User state:**
  - A state variable in `App` holds the user.
  - `CurrentUserContext.Provider` wraps `App`, with that variable as its value.
  - Components that use profile data read the context.
- **Hooks:** never inside conditions or loops.
- **List keys:** unique keys, not array indexes.
- **Requests:**
  - `fetch` or `XMLHttpRequest` only, no axios.
  - All API calls are in one file and are described in `App`.
  - Promise chains end in `catch()`, and the first `then()` returns `res.json()`.
  - The user sees a message when a request fails.
- **Style:**
  - camelCase.
  - Variable names are nouns, and function names start with a verb.
  - Components and classes are capitalized nouns, and custom hooks start with `use`.
  - No unclear abbreviations.
  - Constants are in UPPER_CASE, in a config file.
  - No third-party libraries unless needed.
  - Event listeners are removed on unmount.
  - Internal links use react-router.
  - Semantic tags, no needless `<div>`.
