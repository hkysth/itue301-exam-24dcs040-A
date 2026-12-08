require('dotenv').config();
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const Customer = require('./models/Customer');
const Hub = require('./models/Hub');
const Parcel = require('./models/Parcel');

const computeCharge = (weightKg, serviceType) =>
  Math.round((50 + 20 * weightKg) * (serviceType === 'express' ? 1.5 : 1));

const seed = async () => {
  await connectDB();

  await Parcel.deleteMany({});
  await Hub.deleteMany({});
  await Customer.deleteMany({});

  const hubs = await Hub.insertMany([
    { name: 'Ahmedabad Central Hub', city: 'Ahmedabad', pincode: '380001', isOperational: true },
    { name: 'Surat Diamond Hub', city: 'Surat', pincode: '395003', isOperational: true },
    { name: 'Vadodara Express Hub', city: 'Vadodara', pincode: '390001', isOperational: true },
    { name: 'Rajkot West Hub (Maintenance)', city: 'Rajkot', pincode: '360001', isOperational: false },
  ]);

  const agentPassword = await bcrypt.hash('Agent@123', 10);
  const customerPassword = await bcrypt.hash('Customer@123', 10);

  await Customer.create({
    name: 'SwiftParcel Agent',
    email: 'agent@swiftparcel.com',
    password: agentPassword,
    phone: '9876543210',
    role: 'agent',
  });

  const customer = await Customer.create({
    name: 'Demo Customer',
    email: 'customer@swiftparcel.com',
    password: customerPassword,
    phone: '9123456789',
    role: 'customer',
  });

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
      originHubId: hubs[1]._id,
      destinationCity: 'Pune',
      weightKg: 5,
      serviceType: 'standard',
      charge: computeCharge(5, 'standard'),
      status: 'in-transit',
    },
    {
      trackingId: `SP${now}1003`,
      customerId: customer._id,
      originHubId: hubs[2]._id,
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
      originHubId: hubs[1]._id,
      destinationCity: 'Jaipur',
      weightKg: 4,
      serviceType: 'express',
      charge: computeCharge(4, 'express'),
      status: 'cancelled',
    },
    {
      trackingId: `SP${now}1006`,
      customerId: customer._id,
      originHubId: hubs[2]._id,
      destinationCity: 'Hyderabad',
      weightKg: 1,
      serviceType: 'standard',
      charge: computeCharge(1, 'standard'),
      status: 'booked',
    },
  ];

  await Parcel.insertMany(demoParcels);

  console.log('Seeded 4 hubs, 1 agent, 1 customer, and 6 demo parcels.');
  await mongoose.disconnect();
};

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
