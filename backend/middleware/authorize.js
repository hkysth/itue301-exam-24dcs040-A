/**
 * Role-based authorization middleware factory.
 * Returns 403 Forbidden if req.user.role is not in the allowed roles list.
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Forbidden: insufficient permissions' });
    }
    next();
  };
};

module.exports = authorize;
