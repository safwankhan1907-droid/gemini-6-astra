const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      default: 'New Chat',
      trim: true,
    },
    category: {
      type: String,
      enum: ['coding', 'study', 'financial', 'professional', 'bot'],
      default: 'bot',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Session', sessionSchema);