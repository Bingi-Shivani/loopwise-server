import mongoose from 'mongoose'

const transactionSchema = new mongoose.Schema({
  itemId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Item',
    required: true
  },
  itemOwnerId: {
    type: String,
    required: true
  },
  requesterId: {
    type: String,
    required: true
  },
  transactionType: {
    type: String,
    enum: ['sell', 'borrow', 'donate'],
    required: true
  },
  status: {
    type: String,
    enum: [
      'pending', 'approved', 'rejected',
      'borrowed', 'return_pending', 'returned',
      'sold', 'donated', 'overdue', 'escalated'
    ],
    default: 'pending'
  },
  borrowDueDate: {
    type: Date,
    default: null
  },
  daysOverdue: {
    type: Number,
    default: 0
  },
  borrowerConfirmed: {
    type: Boolean,
    default: false
  },
  lenderConfirmed: {
    type: Boolean,
    default: false
  },
  carbonAwarded: {
    type: Boolean,
    default: false
  },
  escalationLevel: {
    type: Number,
    default: 0
  },
 pickupOTP: {
  type: String,
  default: null
},
returnOTP: {
  type: String,
  default: null
},
otpExpiry: {
  type: Date,
  default: null
}, 
borrowerEmail: {
    type: String,
    default: null
  },
  borrowerName: {
    type: String,
    default: null
  },
  borrowedAt: {
    type: Date,
    default: null
  },
  completedAt: {
    type: Date,
    default: null
  },
  // Payment fields
paymentStatus: {
  type: String,
  enum: ['not_required', 'pending', 'completed', 'failed'],
  default: 'not_required'
},
paymentId: {
  type: String,
  default: null
},
razorpayOrderId: {
  type: String,
  default: null
},
amountPaid: {
  type: Number,
  default: 0
}
}, { timestamps: true })

export default mongoose.model('Transaction', transactionSchema)