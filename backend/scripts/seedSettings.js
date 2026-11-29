require('dotenv').config();
const mongoose = require('mongoose');
const SystemSetting = require('../src/models/SystemSetting');

// Default settings the admin can toggle. Existing settings are left unchanged.
const DEFAULTS = [
  { settingKey: 'enable_chatbot', description: 'Show the AI chatbot to users', isEnabled: true },
  { settingKey: 'enable_hospital_locator', description: 'Show the hospital locator', isEnabled: true },
  { settingKey: 'enable_first_aid_guides', description: 'Show the first aid guides', isEnabled: true },
  { settingKey: 'enable_emergency_sms', description: 'Allow SMS alerts to emergency contacts', isEnabled: true },
  { settingKey: 'enable_gps_sharing', description: 'Allow GPS location sharing', isEnabled: true },
  { settingKey: 'maintenance_mode', description: 'Show a maintenance message to users', isEnabled: false },
];

const run = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    let added = 0;
    for (const item of DEFAULTS) {
      const exists = await SystemSetting.findOne({ settingKey: item.settingKey });
      if (!exists) {
        await SystemSetting.create(item);
        added++;
        console.log(`Added: ${item.settingKey}`);
      }
    }

    console.log(added ? `Done. ${added} setting(s) added.` : 'Nothing to add. Settings already exist.');
  } catch (err) {
    console.error('Seed failed:', err.message);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
};

run();