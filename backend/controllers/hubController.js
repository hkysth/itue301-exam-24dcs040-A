const Hub = require('../models/Hub');
const cache = require('../utils/cache');

const HUBS_CACHE_KEY = 'hubs:all';

exports.getHubs = async (req, res, next) => {
  try {
    const cachedHubs = cache.get(HUBS_CACHE_KEY);
    if (cachedHubs) {
      res.set('X-Cache', 'HIT');
      return res.status(200).json({ success: true, hubs: cachedHubs });
    }

    const hubs = await Hub.find().sort({ name: 1 }).lean();
    cache.set(HUBS_CACHE_KEY, hubs, 60);
    res.set('X-Cache', 'MISS');
    return res.status(200).json({ success: true, hubs });
  } catch (err) {
    next(err);
  }
};

exports.createHub = async (req, res, next) => {
  try {
    const { name, city, pincode, isOperational } = req.body;
    const hub = await Hub.create({
      name,
      city,
      pincode,
      isOperational: isOperational !== undefined ? Boolean(isOperational) : true,
    });

    // Invalidate hubs cache so newly created hub appears on next GET /hubs
    cache.del(HUBS_CACHE_KEY);

    return res.status(201).json({ success: true, hub });
  } catch (err) {
    next(err);
  }
};

exports.toggleHubOperational = async (req, res, next) => {
  try {
    const hub = await Hub.findById(req.params.id);
    if (!hub) {
      return res.status(404).json({ success: false, message: 'Hub not found' });
    }

    hub.isOperational = !hub.isOperational;
    await hub.save();

    // Invalidate hubs cache so the next GET /hubs fetches fresh state from MongoDB
    cache.del(HUBS_CACHE_KEY);

    return res.status(200).json({ success: true, hub });
  } catch (err) {
    next(err);
  }
};
