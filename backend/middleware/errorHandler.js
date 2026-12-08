/**
 * Centralized error handler. Always returns { success: false, message } with no stack trace.
 */
const errorHandler = (err, req, res, next) => {
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: errors[0] || 'Validation failed',
      errors,
    });
  }

  if (err.code === 11000) {
    const key = err.keyPattern ? Object.keys(err.keyPattern)[0] : '';
    const message = key === 'email' ? 'Email already registered' : 'Duplicate field value';
    return res.status(409).json({ success: false, message });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ success: false, message: 'Invalid id' });
  }

  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal server error',
  });
};

module.exports = errorHandler;
