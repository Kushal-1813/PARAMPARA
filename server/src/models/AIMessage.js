const mongoose = require('mongoose');

const sourceRefSchema = new mongoose.Schema(
  {
    sourceType: {
      type: String,
      enum: ['project', 'handover', 'document', 'module', 'issue', 'task'],
      required: true,
    },
    sourceId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    title: { type: String, default: '' },
    section: { type: String, default: '' },
    snippet: { type: String, default: '', maxlength: 500 },
  },
  { _id: false }
);

const aiMessageSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AIConversation',
      required: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    role: {
      type: String,
      enum: ['user', 'assistant', 'system'],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    sources: {
      type: [sourceRefSchema],
      default: [],
    },
    notDocumented: {
      type: Boolean,
      default: false,
    },
    aiMeta: {
      model: { type: String, default: '' },
      error: { type: String, default: '' },
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'aimessages',
  }
);

aiMessageSchema.index({ conversation: 1, createdAt: 1 });

const AIMessage = mongoose.model('AIMessage', aiMessageSchema);

module.exports = { AIMessage };
