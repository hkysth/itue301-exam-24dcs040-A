require('dotenv').config();
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const Customer = require('./models/Customer');
const Hub = require('./models/Hub');
const Parcel = require('./models/Parcel');

const computeCharge = (weightKg, serviceType) =>
  Math.round((50 + 20 * weightKg) * (serviceType === 'express' ? 1.5 : 1));

const upsertAccount = async ({ name, email, password, phone, role }) => {
  const hashedPassword = await bcrypt.hash(password, 10);
  return Customer.findOneAndUpdate(
    { email },
    { $set: { name, email, password: hashedPassword, phone, role } },
    { upsert: true, new: true, runValidators: true }
  );
};

const seed = async () => {
  await connectDB();

  await Promise.all([Customer.syncIndexes(), Hub.syncIndexes(), Parcel.syncIndexes()]);

  await upsertAccount({
    name: 'SwiftParcel Admin',
    email: 'admin@swiftparcel.com',
    password: 'Admin@123',
    phone: '9998887776',
    role: 'admin',
  });

  await upsertAccount({
    name: 'SwiftParcel Agent',
    email: 'agent@swiftparcel.com',
    password: 'Agent@123',
    phone: '9876543210',
    role: 'agent',
  });

  const customer = await upsertAccount({
    name: 'Demo Customer',
    email: 'customer@swiftparcel.com',
    password: 'Customer@123',
    phone: '9123456789',
    role: 'customer',
  });

  let hubs = await Hub.find().sort({ name: 1 });
  if (hubs.length === 0) {
    hubs = await Hub.insertMany([
      { name: 'Ahmedabad Central Hub', city: 'Ahmedabad', pincode: '380001', isOperational: true },
      { name: 'Surat Diamond Hub', city: 'Surat', pincode: '395003', isOperational: true },
      { name: 'Vadodara Express Hub', city: 'Vadodara', pincode: '390001', isOperational: true },
      { name: 'Rajkot West Hub (Maintenance)', city: 'Rajkot', pincode: '360001', isOperational: false },
    ]);
  }

  const existingParcelCount = await Parcel.countDocuments({ customerId: customer._id });
  if (existingParcelCount === 0) {
    const now = Date.now();
    const demoParcels = [
      {
        trackingId: `SP${now}1001`,
        customerId: customer._id,
        originHubId: hubs[0]._id,
        destinationCity: 'Mumbai',
        weightKg: 2,
        serviceType: 'express',
        charge: computeCharge(2, 'express'),
        status: 'booked',
      },
      {
        trackingId: `SP${now}1002`,
        customerId: customer._id,
        originHubId: hubs[1 % hubs.length]._id,
        destinationCity: 'Pune',
        weightKg: 5,
        serviceType: 'standard',
        charge: computeCharge(5, 'standard'),
        status: 'in-transit',
      },
      {
        trackingId: `SP${now}1003`,
        customerId: customer._id,
        originHubId: hubs[2 % hubs.length]._id,
        destinationCity: 'Bengaluru',
        weightKg: 1.5,
        serviceType: 'express',
        charge: computeCharge(1.5, 'express'),
        status: 'out-for-delivery',
      },
      {
        trackingId: `SP${now}1004`,
        customerId: customer._id,
        originHubId: hubs[0]._id,
        destinationCity: 'Delhi',
        weightKg: 3.5,
        serviceType: 'standard',
        charge: computeCharge(3.5, 'standard'),
        status: 'delivered',
      },
      {
        trackingId: `SP${now}1005`,
        customerId: customer._id,
        originHubId: hubs[1 % hubs.length]._id,
        destinationCity: 'Jaipur',
        weightKg: 4,
        serviceType: 'express',
        charge: computeCharge(4, 'express'),
        status: 'cancelled',
      },
      {
        trackingId: `SP${now}1006`,
        customerId: customer._id,
        originHubId: hubs[2 % hubs.length]._id,
        destinationCity: 'Hyderabad',
        weightKg: 1,
        serviceType: 'standard',
        charge: computeCharge(1, 'standard'),
        status: 'booked',
      },
    ];
    await Parcel.insertMany(demoParcels);
  }

  console.log('Non-destructive seed complete (3 roles, hubs, demo parcels, indexes synced).');
  await mongoose.disconnect();
};

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
