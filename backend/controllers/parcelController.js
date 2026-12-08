const Parcel = require('../models/Parcel');
const Hub = require('../models/Hub');
const Customer = require('../models/Customer');
const parcelEvents = require('../events/parcelEvents');

const STATUS_FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];

const computeCharge = (weightKg, serviceType) => {
  return Math.round((50 + 20 * weightKg) * (serviceType === 'express' ? 1.5 : 1));
};

exports.createParcel = async (req, res, next) => {
  try {
    const { originHubId, destinationCity, weightKg } = req.body;
    const serviceType = req.body.serviceType || 'standard';
    const numericWeight = Number(weightKg);

    const hub = await Hub.findById(originHubId);
    if (!hub || !hub.isOperational) {
      return res.status(400).json({
        success: false,
        message: 'Origin hub is missing or not operational',
      });
    }

    // Server-side charge calculation; any client-sent charge is ignored
    const charge = computeCharge(numericWeight, serviceType);
    const randomDigits = Math.floor(1000 + Math.random() * 9000);
    const trackingId = `SP${Date.now()}${randomDigits}`;

    const parcel = await Parcel.create({
      trackingId,
      customerId: req.user.id,
      originHubId,
      destinationCity: destinationCity.trim(),
      weightKg: numericWeight,
      serviceType,
      charge,
      status: 'booked',
    });

    const customer = await Customer.findById(req.user.id).select('email').lean();
    const customerEmail = customer ? customer.email : 'customer@swiftparcel.com';

    // Send HTTP 201 response BEFORE emitting the async notification event
    res.status(201).json({ success: true, parcel });

    parcelEvents.emit('parcel-booked', {
      trackingId: parcel.trackingId,
      destinationCity: parcel.destinationCity,
      email: customerEmail,
    });
  } catch (err) {
    next(err);
  }
};

exports.getMyParcels = async (req, res, next) => {
  try {
    const parcels = await Parcel.find({ customerId: req.user.id })
      .sort({ createdAt: -1 })
      .populate('originHubId', 'name city');

    res.status(200).json({ success: true, parcels });
  } catch (err) {
    next(err);
  }
};

exports.getAllParcels = async (req, res, next) => {
  try {
    const parcels = await Parcel.find()
      .sort({ createdAt: -1 })
      .populate('customerId', 'name email')
      .populate('originHubId', 'name city');

    res.status(200).json({ success: true, parcels });
  } catch (err) {
    next(err);
  }
};

exports.cancelParcel = async (req, res, next) => {
  try {
    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) {
      return res.status(404).json({ success: false, message: 'Parcel not found' });
    }

    if (String(parcel.customerId) !== String(req.user.id)) {
      return res.status(403).json({ success: false, message: 'Forbidden: you do not own this parcel' });
    }

    if (parcel.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: 'Only parcels with status "booked" can be cancelled',
      });
    }

    parcel.status = 'cancelled';
    await parcel.save();
    await parcel.populate('originHubId', 'name city');

    res.status(200).json({ success: true, parcel });
  } catch (err) {
    next(err);
  }
};

exports.updateParcelStatus = async (req, res, next) => {
  try {
    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) {
      return res.status(404).json({ success: false, message: 'Parcel not found' });
    }

    if (parcel.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Cancelled parcels cannot change status',
      });
    }

    const currentIndex = STATUS_FLOW.indexOf(parcel.status);
    if (currentIndex === -1 || currentIndex === STATUS_FLOW.length - 1) {
      return res.status(400).json({
        success: false,
        message: `Parcel is already in terminal status "${parcel.status}"`,
      });
    }

    // Forward-only state machine: advance exactly one step in STATUS_FLOW
    const requestedStatus = req.body && req.body.status;
    const nextStatus = requestedStatus || STATUS_FLOW[currentIndex + 1];
    const newIndex = STATUS_FLOW.indexOf(nextStatus);

    if (newIndex !== currentIndex + 1) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from "${parcel.status}" to "${nextStatus}". Expected "${STATUS_FLOW[currentIndex + 1]}"`,
      });
    }

    parcel.status = nextStatus;
    await parcel.save();
    await parcel.populate('originHubId', 'name city');

    res.status(200).json({ success: true, parcel });
  } catch (err) {
    next(err);
  }
};
