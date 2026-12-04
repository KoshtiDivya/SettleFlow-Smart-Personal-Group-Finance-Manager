import 'dotenv/config';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import connectDB from './src/config/db.js';
import corsOptions from './src/config/corsOptions.js';
import { errorHandler, notFound } from './src/middleware/errorMiddleware.js';
import authRoutes from './src/routes/authRoutes.js';
import personalRoutes from './src/routes/personalRoutes.js';
import groupRoutes from './src/routes/groupRoutes.js';
import fileRoutes from './src/routes/fileRoutes.js';

const app = express();
const PORT = process.env.PORT || 5000;

// Trust Render/Cloudflare reverse proxy for accurate client IPs and secure cookie detection
app.set('trust proxy', 1);

// Security & Parsing Middleware
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// Development Request Logger
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// Global API Rate Limiter (200 requests per 15 minutes)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again after 15 minutes.',
  },
});
app.use('/api', apiLimiter);

/**
 * Health Check API
 * GET /api/health
 * Returns server and dynamic database connectivity status.
 */
app.get('/api/health', (req, res) => {
  const isDbConnected = mongoose.connection.readyState === 1;
  const status = isDbConnected ? 'connected' : 'disconnected';
  const statusCode = isDbConnected ? 200 : 503;

  res.status(statusCode).json({
    success: isDbConnected,
    message: 'SettleFlow API is running',
    database: status,
  });
});

// Feature API Routes
app.use('/api/auth', authRoutes);
app.use('/api/personal', personalRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/files', fileRoutes);

// 404 Handler for undefined routes
app.use(notFound);

// Centralized Error-Handling Middleware
app.use(errorHandler);

/**
 * Start Server
 * Guarantees that the Express server listens ONLY after MongoDB connection succeeds.
 */
const startServer = async () => {
  try {
    console.log('⏳ Connecting to MongoDB Atlas...');
    await connectDB();

    app.listen(PORT, () => {
      console.log(`🚀 SettleFlow API server listening on http://localhost:${PORT}`);
      console.log(`📡 Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  } catch (error) {
    console.error('❌ Server startup aborted due to database connection failure:', error.message);
    process.exit(1);
  }
};

const isDirectExecution =
  process.argv[1] &&
  path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1]);

if (isDirectExecution) {
  startServer();
}

export { startServer };
export default app;
