import mongoose from 'mongoose'

const carbonLogSchema = new mongoose.Schema({
  transactionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Transaction',
    required: true
  },
  userId: {
    type: String,
    required: true
  },
  itemCategory: {
    type: String,
    required: true
  },
  carbonValue: {
    type: Number,
    required: true
  },
  impactMessage: {
    type: String,
    default: ''
  }
}, { timestamps: true })

const CarbonLog = mongoose.models.CarbonLog || mongoose.model('CarbonLog', carbonLogSchema)

export default CarbonLog