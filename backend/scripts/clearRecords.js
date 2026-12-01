// Deletes documents only. Collections, indexes, and the database stay in place.
// Usage:
//   node scripts/clearRecords.js all
//   node scripts/clearRecords.js users reports
require('dotenv').config();
const mongoose = require('mongoose');
const readline = require('readline');

const ask = (q) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(q, (ans) => { rl.close(); resolve(ans.trim()); });
  });

(async () => {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.log('Usage: node scripts/clearRecords.js all   OR   node scripts/clearRecords.js users reports');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  const existing = (await db.listCollections().toArray())
    .map((c) => c.name)
    .filter((n) => !n.startsWith('system.'));

  const targets = args[0] === 'all' ? existing : args;
  const missing = targets.filter((n) => !existing.includes(n));
  if (missing.length) console.log('Not found (skipped):', missing.join(', '));

  const toClear = targets.filter((n) => existing.includes(n));
  console.log('Will delete ALL records in:', toClear.join(', ') || '(nothing)');
  const answer = await ask('Type CLEAR to continue: ');
  if (answer !== 'CLEAR') {
    console.log('Cancelled. Nothing was deleted.');
    await mongoose.disconnect();
    process.exit(0);
  }

  for (const name of toClear) {
    const r = await db.collection(name).deleteMany({});
    console.log(`Cleared ${name}: ${r.deletedCount} records removed`);
  }

  await mongoose.disconnect();
  console.log('Done. Collections are still there and empty.');
  process.exit(0);
})().catch((e) => {
  console.error('Failed:', e.message);
  process.exit(1);
});