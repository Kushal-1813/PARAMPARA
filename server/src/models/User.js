const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const USER_ROLES = ['admin', 'outgoing_dev', 'incoming_dev'];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required'],
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: USER_ROLES,
        message: 'Role must be admin, outgoing_dev, or incoming_dev',
      },
      default: 'incoming_dev',
    },
    jobTitle: {
      type: String,
      trim: true,
      maxlength: [80, 'Job title cannot exceed 80 characters'],
      default: '',
    },
    department: {
      type: String,
      trim: true,
      maxlength: [80, 'Department cannot exceed 80 characters'],
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      maxlength: [24, 'Phone number cannot exceed 24 characters'],
      default: '',
    },
    organization: {
      type: String,
      trim: true,
      maxlength: [120, 'Organization / college cannot exceed 120 characters'],
      default: '',
    },
    graduationYear: {
      type: String,
      trim: true,
      maxlength: [12, 'Graduation year cannot exceed 12 characters'],
      default: '',
    },
    fieldsOfInterest: {
      type: [String],
      default: [],
    },
    onboardingCompleted: {
      type: Boolean,
      default: false,
    },
    bio: {
      type: String,
      trim: true,
      maxlength: [500, 'Bio cannot exceed 500 characters'],
      default: '',
    },
    skills: {
      type: [String],
      default: [],
    },
    bookmarkedProjects: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Project' }],
      default: [],
    },
    preferences: {
      emailNotifications: { type: Boolean, default: true },
      compactTables: { type: Boolean, default: false },
      theme: { type: String, enum: ['light', 'dark'], default: 'light' },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'users',
  }
);

userSchema.index({ role: 1, isActive: 1 });

userSchema.methods.comparePassword = async function comparePassword(plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    jobTitle: this.jobTitle,
    department: this.department,
    phone: this.phone,
    organization: this.organization,
    graduationYear: this.graduationYear || '',
    fieldsOfInterest: this.fieldsOfInterest || [],
    onboardingCompleted: Boolean(this.onboardingCompleted),
    bio: this.bio,
    skills: this.skills,
    bookmarkedProjects: (this.bookmarkedProjects || []).map((id) => id.toString()),
    preferences: this.preferences,
    isActive: this.isActive,
    lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

userSchema.statics.hashPassword = async function hashPassword(plainPassword) {
  const salt = await bcrypt.genSalt(12);
  return bcrypt.hash(plainPassword, salt);
};

const User = mongoose.model('User', userSchema);

module.exports = { User, USER_ROLES };
