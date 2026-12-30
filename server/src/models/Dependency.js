const mongoose = require('mongoose');

const RELATIONSHIP_TYPES = [
  'calls_api',
  'reads_writes',
  'authenticates_via',
  'depends_on',
  'notifies',
  'deploys_with',
];

const dependencySchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    sourceModule: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProjectModule',
      required: true,
    },
    targetModule: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProjectModule',
      required: true,
    },
    relationshipType: {
      type: String,
      enum: RELATIONSHIP_TYPES,
      default: 'depends_on',
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    isCritical: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'dependencies',
  }
);

dependencySchema.index(
  { project: 1, sourceModule: 1, targetModule: 1 },
  { unique: true }
);

dependencySchema.pre('validate', function preventSelfLoop(next) {
  if (
    this.sourceModule &&
    this.targetModule &&
    this.sourceModule.toString() === this.targetModule.toString()
  ) {
    return next(new Error('A module cannot depend on itself.'));
  }
  return next();
});

const Dependency = mongoose.model('Dependency', dependencySchema);

module.exports = { Dependency, RELATIONSHIP_TYPES };
