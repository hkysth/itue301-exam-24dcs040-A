const Customer = require('../models/Customer');
const Hub = require('../models/Hub');
const Parcel = require('../models/Parcel');

exports.getOverview = async (req, res, next) => {
  try {
    const [usersAgg, parcelsAgg, hubStats] = await Promise.all([
      Customer.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      Parcel.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Hub.aggregate([
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            operational: { $sum: { $cond: ['$isOperational', 1, 0] } },
          },
        },
      ]),
    ]);

    const usersByRole = Object.fromEntries(usersAgg.map((r) => [r._id, r.count]));
    const parcelsByStatus = Object.fromEntries(parcelsAgg.map((r) => [r._id, r.count]));
    const hubs = hubStats[0]
      ? { total: hubStats[0].total, operational: hubStats[0].operational }
      : { total: 0, operational: 0 };

    res.status(200).json({
      success: true,
      usersByRole,
      parcelsByStatus,
      hubs,
    });
  } catch (err) {
    next(err);
  }
};
