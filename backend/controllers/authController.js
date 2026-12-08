const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const Customer = require('../models/Customer');

const PORTAL_LABELS = {
  customer: 'Customer',
  agent: 'Agent',
  admin: 'Admin',
};

const formatCustomer = (doc) => ({
  id: doc._id,
  name: doc.name,
  email: doc.email,
  role: doc.role,
});

exports.register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;
    if (!password || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password is required and must be at least 6 characters',
        errors: ['Password is required and must be at least 6 characters'],
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Role is ALWAYS forced to 'customer' regardless of client payload
    const customer = await Customer.create({
      name,
      email,
      password: hashedPassword,
      phone,
      role: 'customer',
    });

    res.status(201).json({
      success: true,
      customer: formatCustomer(customer),
    });
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password, portal } = req.body;
    if (!email || !password) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const customer = await Customer.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
    if (!customer) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const isMatch = await bcrypt.compare(password, customer.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    // Enforce portal role when the UI sends a portal tab
    if (portal && PORTAL_LABELS[portal] && customer.role !== portal) {
      return res.status(403).json({
        success: false,
        message: `This account cannot sign in through the ${PORTAL_LABELS[portal]} portal`,
      });
    }

    const token = jwt.sign(
      { id: customer._id, role: customer.role },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    res.status(200).json({
      success: true,
      token,
      customer: formatCustomer(customer),
    });
  } catch (err) {
    next(err);
  }
};
