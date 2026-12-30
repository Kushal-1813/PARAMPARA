const mongoose = require('mongoose');

const handoverVersionSchema = new mongoose.Schema(
  {
    handover: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Handover',
      required: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    versionNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    previousStatus: {
      type: String,
      default: null,
    },
    newStatus: {
      type: String,
      required: true,
    },
    changedSections: {
      type: [String],
      default: [],
    },
    changeSummary: {
      type: String,
      default: '',
      maxlength: 500,
    },
    snapshot: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'handoverversions',
  }
);

handoverVersionSchema.index({ handover: 1, versionNumber: 1 }, { unique: true });
handoverVersionSchema.index({ project: 1, createdAt: -1 });

const HandoverVersion = mongoose.model('HandoverVersion', handoverVersionSchema);

module.exports = { HandoverVersion };
