/*import mongoose from 'mongoose'

const requestSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true
  },
  userName: {
    type: String,
    required: true
  },
  category: {
    type: String,
    enum: ['electronics', 'books', 'clothing', 'tools', 'furniture', 'other'],
    required: true
  },
  description: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'matched', 'fulfilled'],
    default: 'pending'
  },
  communityId: {
    type: String,
    default: 'bvrit'
  }
}, { timestamps: true })

export default mongoose.model('Request', requestSchema)*/

import mongoose from 'mongoose'

const requestSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  userName: { type: String, required: true },
  userEmail: { type: String, required: true },
  title: { type: String, required: true },
  category: {
    type: String,
    enum: ['electronics', 'books', 'clothing', 'tools', 'furniture', 'other'],
    required: true
  },
  description: { type: String, required: true },
  status: {
    type: String,
    enum: ['pending', 'matched', 'fulfilled'],
    default: 'pending'
  },
  communityId: { type: String, default: 'bvrit' }
}, { timestamps: true })

export default mongoose.model('Request', requestSchema)