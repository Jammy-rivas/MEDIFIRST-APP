// Usage (from the backend folder):
//   node scripts/setMaintenance.js on
//   node scripts/setMaintenance.js off
require('dotenv').config();
const mongoose = require('mongoose');
const SystemSetting = require('../src/models/SystemSetting');

const on = process.argv[2] === 'on';

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const r = await SystemSetting.findOneAndUpdate(
    { settingKey: 'maintenance_mode' },
    { isEnabled: on, updatedAt: new Date() },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  console.log('maintenance_mode isEnabled =', r.isEnabled);
  await mongoose.disconnect();
  process.exit(0);
})().catch((e) => {
  console.error('Failed:', e.message);
  process.exit(1);
});