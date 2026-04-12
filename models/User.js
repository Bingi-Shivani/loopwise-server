import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true
  },
  firebaseUid: {
    type: String,
    required: true,
    unique: true
  },
  profileImage: {
    type: String,
    default: ''
  },
  communityId: {
    type: String,
    default: 'bvrit'
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  },
  carbonPoints: {
    type: Number,
    default: 0
  },
  totalTransactions: {
    type: Number,
    default: 0
  },
  borrowPrivilege: {
    type: String,
    enum: ['active', 'restricted'],
    default: 'active'
  },
  badges: {
    type: [String],
    default: []
  },
  streak: {
    count: { type: Number, default: 0 },
    lastActive: { type: Date, default: Date.now }
  }
}, { timestamps: true })

export default mongoose.model('User', userSchema)