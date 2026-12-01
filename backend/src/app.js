const path = require('path');
const express = require('express');
const cors = require('cors');

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// Logs every request so you can see what the phone calls
app.use((req, res, next) => {
  console.log(`${req.method} ${req.originalUrl}`);
  next();
});

app.get('/api/health', (req, res) => res.json({ ok: true, name: 'MediFirst API' }));

// ── Routes ──
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/first-aid', require('./routes/firstAidRoutes'));
app.use('/api/hospitals', require('./routes/hospitalRoutes'));
app.use('/api/chatbot', require('./routes/chatbotRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/user', require('./routes/userRoutes'));
app.use('/api/settings', require('./routes/publicSettingsRoutes'));
app.get('/api/hotlines', require('./controllers/settingsController').getPublicHotlines);
app.get('/api/notifications/public', require('./controllers/notificationController').getPublicNotifications);

// Routes not yet confirmed against the mobile app. Keep only the prefixes the app really calls.
app.use('/api/ai', require('./routes/groqChatRoutes'));
app.use('/api/chatbot-responses', require('./routes/chatbotResponseRoutes'));
app.use('/api/call-logs', require('./routes/callLogRoutes'));
app.use('/api/logs', require('./routes/logEventRoutes'));

app.use((req, res) => res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` }));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || 'Server error' });
});

module.exports = app;