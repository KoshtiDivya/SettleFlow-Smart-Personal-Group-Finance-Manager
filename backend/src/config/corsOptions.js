/**
 * CORS Configuration
 * Allows frontend origin specified in FRONTEND_URL or CLIENT_URL, with local dev fallbacks.
 * Enables credentials for HttpOnly refresh cookies across domains.
 */
/**
 * CORS Configuration
 * Allows frontend origin specified in FRONTEND_URL or CLIENT_URL, with local dev fallbacks.
 * Enables credentials for HttpOnly refresh cookies across domains.
 */

// Helper to sanitize origins (remove trailing slashes and split comma-separated values)
const parseOrigins = (val) => {
  if (!val) return [];
  return val
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

const defaultAllowedOrigins = [
  ...parseOrigins(process.env.FRONTEND_URL),
  ...parseOrigins(process.env.CLIENT_URL),
  'https://settleflow-finance.netlify.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
];

const allowedOrigins = [...new Set(defaultAllowedOrigins)];

const corsOptions = {
  origin: (origin, callback) => {
    // Allow server-to-server, curl, Postman, mobile apps, or health checks with no origin
    if (!origin) {
      return callback(null, true);
    }

    const normalizedOrigin = origin.trim().replace(/\/+$/, '');

    // Allow matching origins, production Netlify frontend, or Netlify deploy previews
    const isAllowed =
      allowedOrigins.includes(normalizedOrigin) ||
      /^https:\/\/settleflow-finance\.netlify\.app$/.test(normalizedOrigin) ||
      /^https:\/\/[a-zA-Z0-9-]+--settleflow-finance\.netlify\.app$/.test(normalizedOrigin);

    if (isAllowed) {
      callback(null, true);
    } else {
      callback(new Error(`Origin ${origin} not allowed by CORS`));
    }
  },
  credentials: true, // Required for HttpOnly refresh cookies
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  exposedHeaders: ['set-cookie'],
};

export default corsOptions;
