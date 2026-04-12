import express from 'express'
import Message from '../models/Message.js'
import Transaction from '../models/Transaction.js'
import { verifyToken } from '../middleware/auth.js'

const router = express.Router()

// Get all messages for a transaction
router.get('/:transactionId', verifyToken, async (req, res) => {
  try {
    const transaction = await Transaction.findById(req.params.transactionId)
    if (!transaction) return res.status(404).json({ message: 'Transaction not found' })

    // Only allow transaction participants
    if (transaction.itemOwnerId !== req.user.firebaseUid &&
        transaction.requesterId !== req.user.firebaseUid) {
      return res.status(403).json({ message: 'Not authorized' })
    }

    const messages = await Message.find({
      transactionId: req.params.transactionId
    }).sort({ createdAt: 1 })

    res.json({ messages })

  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Send a message
router.post('/:transactionId', verifyToken, async (req, res) => {
  try {
    const { message } = req.body

    const transaction = await Transaction.findById(req.params.transactionId)
    if (!transaction) return res.status(404).json({ message: 'Transaction not found' })

    // Only allow transaction participants
    if (transaction.itemOwnerId !== req.user.firebaseUid &&
        transaction.requesterId !== req.user.firebaseUid) {
      return res.status(403).json({ message: 'Not authorized' })
    }

    const newMessage = new Message({
      transactionId: req.params.transactionId,
      senderId: req.user.firebaseUid,
      senderName: req.user.name,
      message
    })

    await newMessage.save()

    res.status(201).json({ message: 'Message sent!', data: newMessage })

  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

export default router