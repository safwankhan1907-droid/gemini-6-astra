const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },
    preferences: {
      botName: {
        type: String,
        default: 'Gemini 6 Astra',
        trim: true,
      },
      defaultCategory: {
        type: String,
        enum: ['coding', 'study', 'financial', 'professional', 'bot'],
        default: 'bot',
      },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);