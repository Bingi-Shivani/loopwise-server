import express from 'express'
import User from '../models/User.js'
import Community from '../models/Community.js'
import { verifyToken } from '../middleware/auth.js'

const router = express.Router()

// Register — called after Firebase creates the user
router.post('/register', async (req, res) => {
  try {
    const { name, email, firebaseUid } = req.body

    // Check if user already exists
    const existingUser = await User.findOne({ email })
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' })
    }

    // Create new user in MongoDB
    const user = new User({
      name,
      email,
      firebaseUid,
      communityId: 'bvrit'
    })

    await user.save()

    // Update community member count
    await Community.findOneAndUpdate(
      { communityId: 'bvrit' },
      { $inc: { memberCount: 1 } },
      { upsert: true, new: true }
    )

    res.status(201).json({
      message: 'User registered successfully',
      user
    })

  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Get current user
router.get('/me', verifyToken, async (req, res) => {
  try {
    res.json({ user: req.user })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Update user profile
router.put('/profile', verifyToken, async (req, res) => {
  try {
    const { name, profileImage } = req.body

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { name, profileImage },
      { new: true }
    )

    res.json({ user })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Get all users — admin only
router.get('/users', verifyToken, async (req, res) => {
  try {
    const users = await User.find({ communityId: 'bvrit' })
      .select('-__v')
      .sort({ createdAt: -1 })

    res.json({ users })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Update user borrow privilege — admin only
router.put('/users/:id/privilege', verifyToken, async (req, res) => {
  try {
    const { action } = req.body
    const privilege = action === 'restrict' ? 'restricted' : 'active'

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { borrowPrivilege: privilege },
      { new: true }
    )

    if (!user) return res.status(404).json({ message: 'User not found' })

    res.json({ message: `User ${privilege === 'restricted' ? 'restricted' : 'unrestricted'} successfully!`, user })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

export default router