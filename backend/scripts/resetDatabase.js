require('dotenv').config();
const mongoose = require('mongoose');
const readline = require('readline');
const User = require('../src/models/User');

const ask = (q) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(q, (ans) => {
      rl.close();
      resolve(ans.trim());
    });
  });

const run = async () => {
  const email = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD || '';

  if (!email || !password) {
    console.error('ADMIN_EMAIL and ADMIN_PASSWORD must be set in backend\\.env');
    process.exit(1);
  }

  const answer = await ask('This permanently deletes ALL app data. Type RESET to continue: ');
  if (answer !== 'RESET') {
    console.log('Cancelled. Nothing was deleted.');
    process.exit(0);
  }

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    const db = mongoose.connection.db;
    const collections = await db.listCollections().toArray();

    for (const c of collections) {
      if (c.name.startsWith('system.')) continue;
      await db.collection(c.name).deleteMany({});
      console.log(`Cleared: ${c.name}`);
    }

    await User.create({
      firstName: 'System',
      lastName: 'Admin',
      email,
      password,
      role: 'admin',
      authProvider: 'local',
      isActive: true,
    });

    console.log(`Fresh admin created: ${email}`);
    console.log('Done. The database now has only the new admin account.');
  } catch (err) {
    console.error('Reset failed:', err.message);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
};

run();