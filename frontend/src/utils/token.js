// The login token (JWT) in localStorage: saved at signin, checked with the API when the site
// opens, removed at signout.
import { TOKEN_STORAGE_KEY } from "./config";

export const getToken = () => localStorage.getItem(TOKEN_STORAGE_KEY);

export const saveToken = (token) => localStorage.setItem(TOKEN_STORAGE_KEY, token);

export const removeToken = () => localStorage.removeItem(TOKEN_STORAGE_KEY);
