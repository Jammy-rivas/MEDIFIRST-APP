const path = require('path');
const express = require('express');
const cors = require('cors');

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// Shows every request in the terminal so you can see what the phone calls
app.use((req, res, next) => {
  console.log(`${req.method} ${req.originalUrl}`);
  next();
});

app.get('/api/health', (req, res) => res.json({ ok: true, name: 'MediFirst API' }));

// ── Paths we know ──
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/first-aid', require('./routes/firstAidRoutes'));
app.use('/api/hospitals', require('./routes/hospitalRoutes'));
app.use('/api/chatbot', require('./routes/chatbotRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/user', require('./routes/userRoutes'));

// ── Paths I had to guess: try a few likely prefixes for each ──
const guessed = [
  ['./routes/groqChatRoutes',         ['/api/ai', '/api/ai/chat']],
  ['./routes/publicSettingsRoutes',   ['/api/settings', '/api/settings/public']],
  ['./routes/chatbotResponseRoutes',  ['/api/chatbot-responses']],
  ['./routes/callLogRoutes',          ['/api/call-logs']],
  ['./routes/logEventRoutes',         ['/api/log-event']],
];
const loaded = guessed.map(([file, prefixes]) => [require(file), prefixes]);
loaded.forEach(([router, prefixes]) => prefixes.forEach((p) => app.use(p, router)));

// Last resort: in case the route file already contains the full path (like '/ai/chat').
// These go after everything else, so they never block the routes above.
loaded.forEach(([router]) => app.use('/api', router));

app.use((req, res) => res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || 'Server error' });
});

module.exports = app;