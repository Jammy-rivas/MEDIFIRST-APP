const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const path = require('path');

require('dotenv').config();

const groqChatRoutes = require('./routes/groqChatRoutes');
const logEventRoutes = require('./routes/logEventRoutes');
const publicSettingsRoutes = require('./routes/publicSettingsRoutes');
const chatbotResponseRoutes = require('./routes/chatbotResponseRoutes');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const firstAidRoutes = require('./routes/firstAidRoutes');
const adminRoutes = require('./routes/adminRoutes');
const hospitalRoutes = require('./routes/hospitalRoutes');
const chatbotRoutes = require('./routes/chatbotRoutes');
const callLogRoutes = require('./routes/callLogRoutes');
const settingsController = require('./controllers/settingsController');
const notificationController = require('./controllers/notificationController');
const errorHandler = require('./middlewares/errorHandler');
const { apiLimiter } = require('./middlewares/rateLimiter');

const app = express();

app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: '*',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(morgan('dev'));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.use('/api', apiLimiter);

app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'MediFirst API v1.0.0',
    status: 'healthy',
    endpoints: { auth: '/api/auth', user: '/api/user', firstAid: '/api/first-aid', ai: '/api/ai' },
  });
});

app.get('/health', (req, res) => {
  res.json({ success: true, status: 'healthy', timestamp: new Date().toISOString(), uptime: process.uptime() });
});

// AI chat (Groq). The key stays on the server in backend\.env.
app.use('/api/ai', groqChatRoutes);

// Activity events from registered users (guide opened, SMS opened, etc.).
app.use('/api/logs', logEventRoutes);

// Public settings the app reads on each screen (no login needed).
app.use('/api/settings', publicSettingsRoutes);

// Admin chatbot knowledge base. Must be above /api/admin so it is matched first.
app.use('/api/admin/chatbot-responses', chatbotResponseRoutes);

app.use('/api/call-logs', callLogRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/first-aid', firstAidRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/hospitals', hospitalRoutes);
app.use('/api/chatbot', chatbotRoutes);

app.use('/api/hotlines', (req, res, next) => { // public read of active hotlines (One-Tap Call)
  if (req.method === 'GET' && req.path === '/') return settingsController.getPublicHotlines(req, res, next);
  next();
});

app.use('/api/notifications/public', notificationController.getPublicNotifications);

// 404 handler must stay last.
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.path}` });
});

app.use(errorHandler);

module.exports = app;