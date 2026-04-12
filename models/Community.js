import mongoose from 'mongoose'

const communitySchema = new mongoose.Schema({
  name: { type: String },
  institution: { type: String },
  communityId: { type: String, required: true, unique: true },
  totalCarbonSaved: { type: Number, default: 0 },
  memberCount: { type: Number, default: 0 },
  milestones: { type: [Number], default: [] }
})

const Community = mongoose.models.Community || mongoose.model('Community', communitySchema)

export default Community