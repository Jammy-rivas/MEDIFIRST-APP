// Seeds the 7 built-in guides on the server with the pictures from the app's assets folder.
// Run from the backend folder in Command Prompt:
//   set MONGODB_URI=your_atlas_connection_string
//   set API_URL=https://medifirst-app-production.up.railway.app
//   set ADMIN_EMAIL=your_admin_email
//   set ADMIN_PASSWORD=your_admin_password
//   set IMAGES_DIR=C:\Users\Admin\Desktop\Medifirst\mobile\assets\guides
//   node scripts/seedBuiltInGuides.js
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const FirstAidGuide = require('../src/models/FirstAidGuide');
const { GUIDES } = require('../src/data/guideAnswers');

const API = (process.env.API_URL || 'http://localhost:5000').replace(/\/$/, '');
const IMAGES_DIR = process.env.IMAGES_DIR;

// Where each guide's pictures live in assets/guides, and the picture file name prefix.
const SPECS = {
  cpr: {
    category: 'cpr',
    variants: {
      adult: { folder: 'cpr-adult', prefix: 'cpr', count: 11 },
      child: { folder: 'cpr-child', prefix: 'child', count: 10 },
      baby: { folder: 'cpr-baby', prefix: 'baby', count: 10 },
    },
  },
  choking: {
    category: 'choking',
    variants: {
      complete: { folder: 'chokingcomplete', prefix: 'chokingc', count: 5 },
      partial: { folder: 'chokingpartially', prefix: 'chokingp', count: 5 },
    },
  },
  burns: { category: 'burns', folder: 'burns', prefix: 'burns', count: 7 },
  bleeding: { category: 'bleeding', folder: 'bleeding', prefix: 'bleeding', count: 7 },
  fractures: { category: 'fractures', folder: 'fractures', prefix: 'fracture', count: 6 },
  seizure: { category: 'seizures', folder: 'seizure', prefix: 'seizure', count: 7 },
  stroke: { category: 'stroke', folder: 'stroke', prefix: 'stroke', count: 4 },
};

const findImage = (folder, base) => {
  for (const ext of ['.jpg', '.jpeg', '.png', '.webp']) {
    const p = path.join(IMAGES_DIR, folder, base + ext);
    if (fs.existsSync(p)) return p;
  }
  return null;
};

const login = async () => {
  const res = await fetch(`${API}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.token) throw new Error(data.message || `Login failed (HTTP ${res.status})`);
  return data.token;
};

// Uploads one picture through the same endpoint the admin uses, and returns its public URL.
const upload = async (token, filePath) => {
  const buf = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const type = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';

  const form = new FormData();
  form.append('image', new Blob([buf], { type }), path.basename(filePath));

  const res = await fetch(`${API}/api/first-aid/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) {
    throw new Error(`Upload failed for ${path.basename(filePath)}: ${data.message || res.status}`);
  }
  return data.url;
};

// Builds the steps with uploaded pictures. A missing picture file is reported and left empty.
const buildSteps = async (token, spec, rows) => {
  const steps = [];
  for (let i = 0; i < rows.length; i++) {
    const [title, description] = rows[i];
    let image = '';
    if (i < spec.count) {
      const file = findImage(spec.folder, `${spec.prefix}${i + 1}`);
      if (file) image = await upload(token, file);
      else console.warn(`No picture file: ${spec.folder}/${spec.prefix}${i + 1}`);
    }
    steps.push({ stepNumber: i + 1, title, description, image });
  }
  return steps;
};

// Saves one guide. Built-in copies are tagged "builtin", and variants also get their key (adult, child, ...).
const save = async ({ title, category, severity, description, tagKey, steps }) => {
  const tags = ['builtin'];
  if (tagKey) tags.push(tagKey);

  await FirstAidGuide.findOneAndUpdate(
    { category, tags: { $all: tags } },
    { title, category, severity, description, steps, tags, isOfflineAvailable: true },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  console.log(`Saved: ${title} (${steps.length} steps)`);
};

(async () => {
  if (!process.env.MONGODB_URI || !IMAGES_DIR || !process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
    console.error('Set MONGODB_URI, IMAGES_DIR, ADMIN_EMAIL and ADMIN_PASSWORD first.');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);
  const token = await login();

  for (const g of GUIDES) {
    const spec = SPECS[g.id];
    if (!spec) continue;

    if (g.variants) {
      const keys = Object.keys(spec.variants);
      for (let i = 0; i < g.variants.length; i++) {
        const v = g.variants[i];
        const key = keys[i];
        const steps = await buildSteps(token, spec.variants[key], v.steps);
        await save({
          title: v.title,
          category: spec.category,
          severity: g.severity,
          description: v.description,
          tagKey: key,
          steps,
        });
      }
    } else {
      const steps = await buildSteps(token, spec, g.steps);
      await save({
        title: g.title,
        category: spec.category,
        severity: g.severity,
        description: g.description,
        tagKey: null,
        steps,
      });
    }
  }

  await mongoose.disconnect();
  console.log('Done.');
  process.exit(0);
})().catch(async (e) => {
  console.error('Seed failed:', e.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});