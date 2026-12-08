const express = require('express');
const {
  createParcel,
  getMyParcels,
  getAllParcels,
  cancelParcel,
  updateParcelStatus,
} = require('../controllers/parcelController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateParcel = require('../middleware/validateParcel');

const router = express.Router();

// Only customers can book parcels
router.post('/', authGuard, authorize('customer'), validateParcel, createParcel);
// Only customers can list their own parcels
router.get('/my', authGuard, authorize('customer'), getMyParcels);
// Agents and admins can list all parcels for operations
router.get('/', authGuard, authorize('agent', 'admin'), getAllParcels);
// Owner-only cancellation enforced inside controller
router.patch('/:id/cancel', authGuard, cancelParcel);
// Agents and admins can advance parcel status forward-only
router.patch('/:id/status', authGuard, authorize('agent', 'admin'), updateParcelStatus);

module.exports = router;
