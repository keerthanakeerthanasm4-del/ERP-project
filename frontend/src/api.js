const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();

// In local development, use Vite's /api proxy so requests always reach the
// backend configured in vite.config.js. Set VITE_API_URL for deployed builds.
export const API_URL = configuredApiUrl || "";
