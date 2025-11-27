const mongoose = require('mongoose');

const organizationSchema = new mongoose.Schema({
  organization_name: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  collection_name: {
    type: String,
    required: true,
    unique: true
  },
  admin_user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  created_at: {
    type: Date,
    default: Date.now
  },
  updated_at: {
    type: Date,
    default: Date.now
  }
});

// Update the updated_at field before saving
organizationSchema.pre('save', function(next) {
  this.updated_at = Date.now();
  next();
});

module.exports = mongoose.model('Organization', organizationSchema);

