require('dotenv').config();

const path = require('path');
const fs = require('fs');
const http = require('http');
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const chatRoutes = require('./routes/chatRoutes');
const Session = require('./models/Session');
const Message = require('./models/Message');
const User = require('./models/User');
const { generateReply } = require('./services/aiService');

connectDB();

const app = express();
const httpServer = http.createServer(app);

// Trust Render's reverse proxy so rate-limit reads real client IPs accurately
app.set('trust proxy', 1);

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:3000')
  .split(',')
  .map((o) => o.trim());

const io = new Server(httpServer, {
  cors: {
    origin: process.env.NODE_ENV === 'production' ? true : allowedOrigins,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    credentials: true,
  },
});

app.set('io', io);

app.use(
  cors({
    origin: process.env.NODE_ENV === 'production' ? true : allowedOrigins,
    credentials: true,
  })
);
app.use(express.json());

// Rate limiters
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again in 15 minutes.' },
});

const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Rate limit exceeded. Please slow down and try again shortly.' },
});

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', service: 'Gemini 6 Astra API' });
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api', apiLimiter, chatRoutes);

// Single-platform production build: serve Next.js static export if present
const frontendExportDir = path.join(__dirname, '..', 'frontend', 'out');
if (process.env.NODE_ENV === 'production' && fs.existsSync(frontendExportDir)) {
  app.use(express.static(frontendExportDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      return next();
    }
    return res.sendFile(path.join(frontendExportDir, 'index.html'));
  });
}

// Socket.io JWT Authentication
io.use((socket, next) => {
  const token =
    socket.handshake.auth?.token ||
    socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, '');

  if (!token) {
    return next(new Error('Authentication token required for WebSocket.'));
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.userId = decoded.userId || decoded.id;
    return next();
  } catch {
    return next(new Error('Invalid or expired WebSocket token.'));
  }
});

const VALID_MODES = ['coding', 'study', 'financial', 'professional', 'bot'];

io.on('connection', (socket) => {
  const userRoom = `user:${socket.userId}`;
  socket.join(userRoom);

  socket.on('session:join', async ({ sessionId }) => {
    if (!sessionId) return;
    const session = await Session.findOne({ _id: sessionId, userId: socket.userId });
    if (session) {
      socket.join(`session:${session._id}`);
    }
  });

  socket.on('chat:send', async ({ sessionId, message, category }) => {
    try {
      const trimmed = typeof message === 'string' ? message.trim() : '';
      if (!trimmed) {
        socket.emit('chat:error', { error: 'Message content is required.' });
        return;
      }

      const selectedMode = VALID_MODES.includes(category) ? category : 'bot';
      const user = await User.findById(socket.userId);

      let session;
      if (sessionId) {
        session = await Session.findOne({ _id: sessionId, userId: socket.userId });
        if (!session) {
          socket.emit('chat:error', { error: 'Chat session not found.' });
          return;
        }
        session.category = selectedMode;
      } else {
        session = await Session.create({
          userId: socket.userId,
          title: trimmed.slice(0, 40),
          category: selectedMode,
        });
      }

      socket.join(`session:${session._id}`);

      const userMessage = await Message.create({
        sessionId: session._id,
        sender: 'user',
        content: trimmed,
      });

      io.to(userRoom).emit('chat:user_message', {
        session,
        userMessage,
      });

      io.to(userRoom).emit('chat:thinking', {
        sessionId: session._id,
        thinking: true,
      });

      const history = await Message.find({ sessionId: session._id })
        .sort({ createdAt: 1 })
        .limit(12);

      const replyText = await generateReply({
        prompt: trimmed,
        category: selectedMode,
        history,
        botName: user?.preferences?.botName || 'Gemini 6 Astra',
      });

      const aiMessage = await Message.create({
        sessionId: session._id,
        sender: 'ai',
        content: replyText,
        rating: null,
      });

      session.updatedAt = new Date();
      await session.save();

      const sessions = await Session.find({ userId: socket.userId }).sort({ updatedAt: -1 });

      io.to(userRoom).emit('chat:thinking', {
        sessionId: session._id,
        thinking: false,
      });

      io.to(userRoom).emit('chat:reply', {
        session,
        userMessage,
        aiMessage,
        sessions,
      });
    } catch (err) {
      io.to(userRoom).emit('chat:thinking', {
        sessionId: sessionId || null,
        thinking: false,
      });
      io.to(userRoom).emit('chat:error', {
        error: err.message || 'Failed to process real-time message.',
      });
    }
  });
});

const PORT = process.env.PORT || 5000;
httpServer.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});