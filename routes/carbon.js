import express from 'express'
import User from '../models/User.js'
import CarbonLog from '../models/CarbonLog.js'
import Community from '../models/Community.js'
import { verifyToken } from '../middleware/auth.js'

const router = express.Router()

// Get my carbon points and history
router.get('/me', verifyToken, async (req, res) => {
  try {
    const user = await User.findOne({ firebaseUid: req.user.firebaseUid })

    const logs = await CarbonLog.find({
      userId: req.user.firebaseUid
    }).sort({ createdAt: -1 }).limit(10)

    res.json({
      carbonPoints: user.carbonPoints,
      logs
    })

  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Get community total and leaderboard
router.get('/community', async (req, res) => {
  try {
    const community = await Community.findOne({ communityId: 'bvrit' })

    const leaderboard = await User.find({ communityId: 'bvrit' })
      .sort({ carbonPoints: -1 })
      .limit(10)
      .select('name carbonPoints totalTransactions')

    res.json({
      community,
      leaderboard
    })

  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

export default router