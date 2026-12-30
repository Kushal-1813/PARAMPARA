const mongoose = require('mongoose');

const aiConversationSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
      default: 'New Project Chat',
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    collection: 'aiconversations',
  }
);

aiConversationSchema.index({ project: 1, user: 1, lastMessageAt: -1 });

const AIConversation = mongoose.model('AIConversation', aiConversationSchema);

module.exports = { AIConversation };
