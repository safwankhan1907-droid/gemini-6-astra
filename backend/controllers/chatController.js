const Session = require('../models/Session');
const Message = require('../models/Message');
const User = require('../models/User');
const { generateReply } = require('../services/aiService');

const getSessions = async (req, res) => {
  try {
    const sessions = await Session.find({ userId: req.userId }).sort({ updatedAt: -1 });
    return res.status(200).json({ sessions });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to load sessions.' });
  }
};

const getSessionMessages = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = await Session.findOne({ _id: sessionId, userId: req.userId });
    if (!session) {
      return res.status(404).json({ error: 'Session not found.' });
    }

    const messages = await Message.find({ sessionId }).sort({ createdAt: 1 });
    return res.status(200).json({ session, messages });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to load messages.' });
  }
};

const sendMessage = async (req, res) => {
  try {
    const { sessionId, message, category } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Message content is required.' });
    }

    const validModes = ['coding', 'study', 'financial', 'professional', 'bot'];
    const selectedMode = validModes.includes(category) ? category : 'bot';

    const user = await User.findById(req.userId);
    let session;

    if (sessionId) {
      session = await Session.findOne({ _id: sessionId, userId: req.userId });
      if (!session) {
        return res.status(404).json({ error: 'Chat session not found.' });
      }
      session.category = selectedMode;
    } else {
      session = await Session.create({
        userId: req.userId,
        title: message.trim().slice(0, 40),
        category: selectedMode,
      });
    }

    const userMessage = await Message.create({
      sessionId: session._id,
      sender: 'user',
      content: message.trim(),
    });

    const history = await Message.find({ sessionId: session._id })
      .sort({ createdAt: 1 })
      .limit(12);

    const replyText = await generateReply({
      prompt: message.trim(),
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

    return res.status(200).json({
      session,
      userMessage,
      aiMessage,
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Failed to send message.' });
  }
};

const rateMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { rating } = req.body;

    if (!['up', 'down', null].includes(rating)) {
      return res.status(400).json({ error: 'Invalid rating value.' });
    }

    const message = await Message.findById(messageId);
    if (!message || message.sender !== 'ai') {
      return res.status(404).json({ error: 'AI message not found.' });
    }

    const session = await Session.findOne({ _id: message.sessionId, userId: req.userId });
    if (!session) {
      return res.status(403).json({ error: 'Unauthorized to rate this message.' });
    }

    message.rating = message.rating === rating ? null : rating;
    await message.save();

    return res.status(200).json({ message });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to save message rating.' });
  }
};

module.exports = {
  getSessions,
  getSessionMessages,
  sendMessage,
  rateMessage,
};