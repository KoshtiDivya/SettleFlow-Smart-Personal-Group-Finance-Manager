import ApiError from '../utils/ApiError.js';

/**
 * 404 Middleware for unhandled API routes
 */
const notFound = (req, res, next) => {
  next(new ApiError(404, `Cannot ${req.method} ${req.originalUrl} - Route not found`));
};

/**
 * Centralized Error-Handling Middleware
 * Provides uniform JSON error responses across the entire application.
 */
const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  res.status(statusCode).json({
    success: false,
    message,
    errors: err.errors || [],
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
  });
};

export { notFound, errorHandler };
