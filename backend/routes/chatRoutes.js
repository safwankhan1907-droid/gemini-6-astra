const express = require('express');
const authMiddleware = require('../middleware/auth');
const {
  getSessions,
  getSessionMessages,
  sendMessage,
  rateMessage,
} = require('../controllers/chatController');

const router = express.Router();

router.get('/sessions', authMiddleware, getSessions);
router.get('/sessions/:sessionId/messages', authMiddleware, getSessionMessages);
router.post('/chat', authMiddleware, sendMessage);
router.patch('/messages/:messageId/rate', authMiddleware, rateMessage);

module.exports = router;