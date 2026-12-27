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
