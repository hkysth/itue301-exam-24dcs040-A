/**
 * Pre-database input validation for POST /api/v1/parcels.
 * Rejects malformed payloads with 400 before hitting MongoDB.
 */
const validateParcel = (req, res, next) => {
  const { destinationCity, weightKg, serviceType, originHubId } = req.body;
  const errors = [];

  if (typeof destinationCity !== 'string' || destinationCity.trim().length === 0) {
    errors.push('destinationCity must be a non-empty string');
  }

  const numericWeight = Number(weightKg);
  if (weightKg === undefined || weightKg === null || weightKg === '' || !Number.isFinite(numericWeight)) {
    errors.push('weightKg must be a valid number');
  }

  if (serviceType !== undefined && !['standard', 'express'].includes(serviceType)) {
    errors.push('serviceType must be either standard or express');
  }

  if (!originHubId || typeof originHubId !== 'string' || originHubId.trim().length === 0) {
    errors.push('originHubId is required');
  }

  if (errors.length > 0) {
    return res.status(400).json({ success: false, message: errors[0], errors });
  }

  next();
};

module.exports = validateParcel;
