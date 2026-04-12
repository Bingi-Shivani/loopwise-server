/*import express from 'express'
import Request from '../models/Request.js'
import { verifyToken } from '../middleware/auth.js'

const router = express.Router()

// Create demand request
router.post('/', verifyToken, async (req, res) => {
  try {
    const { category, description } = req.body

    const request = new Request({
      userId: req.user.firebaseUid,
      userName: req.user.name,
      category,
      description,
      communityId: 'bvrit',
      status: 'pending'
    })

    await request.save()
    res.status(201).json({ message: 'Request posted!', request })

  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Get my requests
router.get('/my', verifyToken, async (req, res) => {
  try {
    const requests = await Request.find({
      userId: req.user.firebaseUid
    }).sort({ createdAt: -1 })

    res.json({ requests })

  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Get all pending requests — for demand matching
router.get('/pending', verifyToken, async (req, res) => {
  try {
    const requests = await Request.find({
      communityId: 'bvrit',
      status: 'pending'
    }).sort({ createdAt: -1 })

    res.json({ requests })

  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

export default router*/

import express from 'express'
import Request from '../models/Request.js'
import Item from '../models/Item.js'
import { verifyToken } from '../middleware/auth.js'

const router = express.Router()

// Create a new request
router.post('/', verifyToken, async (req, res) => {
  try {
    const { title, category, description } = req.body
    if (!title || !category || !description)
      return res.status(400).json({ message: 'All fields required' })

    const request = new Request({
      userId: req.user.firebaseUid,
      userName: req.user.name || 'User',
      userEmail: req.user.email,
      title,
      category,
      description,
      communityId: 'bvrit'
    })

    await request.save()
    res.status(201).json({ message: 'Request submitted!', request })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// Get my requests
router.get('/my', verifyToken, async (req, res) => {
  try {
    const requests = await Request.find({ userId: req.user.uid }).sort({ createdAt: -1 })
    res.json(requests)
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// Get all pending requests (admin / matching agent use)
router.get('/pending', verifyToken, async (req, res) => {
  try {
    const requests = await Request.find({ status: 'pending' }).sort({ createdAt: -1 })
    res.json(requests)
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

export default router