import mongoose from 'mongoose'

const itemSchema = new mongoose.Schema({
  ownerId: {
    type: String,
    required: true
  },
  ownerName: {
    type: String,
    required: true
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  category: {
    type: String,
    enum: ['electronics', 'books', 'clothing', 'tools', 'furniture', 'other'],
    required: true
  },
  condition: {
    type: String,
    enum: ['excellent', 'good', 'fair'],
    required: true
  },
  images: {
    type: [String],
    default: []
  },
  transactionType: {
    type: String,
    enum: ['sell', 'borrow', 'donate'],
    required: true
  },
  price: {
    type: Number,
    default: null
  },
  status: {
    type: String,
    enum: [
      'available', 'requested', 'approved',
      'borrowed', 'return_pending', 'returned',
      'sold', 'donated', 'under_review'
    ],
    default: 'available'
  },
  communityId: {
    type: String,
    default: 'bvrit'
  },
  carbonValue: {
    type: Number,
    default: 0
  },
  maxBorrowDays: {
  type: Number,
  default: 7
},
borrowPrice: {
  type: Number,
  default: 0
},
isFlagged: {
  type: Boolean,
  default: false,
},
flagReason: {
  type: String,
  default: '',
},
}, { timestamps: true })

export default mongoose.model('Item', itemSchema)