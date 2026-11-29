// backend/scripts/createAdmin.js
// Run from the backend folder:
//   node scripts/createAdmin.js local
//   node scripts/createAdmin.js atlas
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../src/models/User');   // path matches backend/src/models/User.js

(async () => {
  try {
    // Choose the database
    const target = (process.argv[2] || '').toLowerCase();
    let MONGODB_URI;
    if (target === 'local') {
      MONGODB_URI = process.env.MONGO_URI_LOCAL || 'mongodb://127.0.0.1:27017/medifirst';
    } else if (target === 'atlas') {
      MONGODB_URI = process.env.MONGODB_URI;
    } else {
      throw new Error('Use: node scripts/createAdmin.js local   OR   node scripts/createAdmin.js atlas');
    }
    if (!MONGODB_URI) throw new Error('No connection string found for "' + target + '" in .env');
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to: ' + target);
    console.log('Host: ' + mongoose.connection.host);
    console.log('Database: ' + mongoose.connection.name);
    console.log('Collection: ' + User.collection.name);

    const email = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
    const password = process.env.ADMIN_PASSWORD;
    if (!email || !password) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD first.');

    // NOTE: User.js already hashes the password in its pre('save') hook,
    // so we pass the PLAIN password here (hashing it here too would hash it twice).
    const existing = await User.findOne({ email }).select('+password');

    if (existing) {
      existing.password = password;     // reset to the password in .env (hashed once by the model)
      existing.role = 'admin';
      existing.isActive = true;
      await existing.save();
      console.log('Admin already existed: password reset and role set to admin.');
    } else {
      await User.create({
        firstName: 'Admin',
        lastName: 'MediFirst',
        email,
        password,
        role: 'admin',
        authProvider: 'local',
      });
      console.log('Admin created.');
    }

    // Proof: show what is really saved in THIS database
    const admins = await User.find({ role: 'admin' }).select('email role isActive');
    const total = await User.countDocuments();
    console.log('Total users in this database: ' + total);
    console.log('Admins in this database:');
    admins.forEach((a) => console.log(' - ' + a.email + ' (role: ' + a.role + ', active: ' + a.isActive + ')'));

    process.exit(0);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
})();