// Settings shared by the whole site.

// The API address, without a trailing slash. In production it comes from VITE_API_URL (set in
// the site's Vercel project); in development it is the local API (backend/, npm run dev).
export const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:3000/api").replace(/\/+$/, "");

// The site's pages.
export const PATHS = {
  home: "/",
  favorites: "/favoritos",
  howWeCheck: "/como-conferimos",
};

// Where the login token (JWT) is kept in localStorage.
export const TOKEN_STORAGE_KEY = "hackazuca-token";

// The API's own limits (backend/middlewares/validation.js), checked in the forms too, so most
// mistakes are shown before anything is sent.
export const NAME_LENGTH = { min: 2, max: 30 };
export const PASSWORD_LENGTH = { min: 8, max: 72 };
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Texts the site shows. Errors the API describes come with the API's own message instead.
export const MESSAGES = {
  emailRequired: "Informe seu e-mail.",
  emailInvalid: "Digite um e-mail válido, como nome@exemplo.com.",
  passwordRequired: "Informe sua senha.",
  passwordLength: `A senha precisa ter de ${PASSWORD_LENGTH.min} a ${PASSWORD_LENGTH.max} caracteres.`,
  passwordTooLong: `A senha tem no máximo ${PASSWORD_LENGTH.max} caracteres.`,
  nameRequired: "Informe seu nome.",
  nameLength: `O nome precisa ter de ${NAME_LENGTH.min} a ${NAME_LENGTH.max} caracteres.`,
  network: "Não foi possível falar com o servidor. Confira sua conexão e tente de novo.",
  unknown: "Algo deu errado. Tente de novo em instantes.",
  sessionEnded: "Sua sessão terminou. Entre de novo para ver seus favoritos.",
};
