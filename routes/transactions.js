import express from 'express'
import Transaction from '../models/Transaction.js'
import Item from '../models/Item.js'
import User from '../models/User.js'
import { verifyToken } from '../middleware/auth.js'
import { getCarbonValue } from '../utils/carbonTable.js'
import Community from '../models/Community.js'
import { sendOTPEmail, generateOTP, sendEmail } from '../utils/sendEmail.js'
import { runCarbonCalculationAgent } from '../agents/carbonCalculationAgent.js'

const router = express.Router()

// Create transaction request
router.post('/', verifyToken, async (req, res) => {
  try {
    const { itemId, borrowDays } = req.body

    const item = await Item.findById(itemId)
    if (!item) return res.status(404).json({ message: 'Item not found' })

    if (item.status !== 'available') {
      return res.status(400).json({ message: 'Item is not available' })
    }

    if (item.ownerId === req.user.firebaseUid) {
      return res.status(400).json({ message: 'You cannot request your own item' })
    }

    if (item.transactionType === 'borrow' && req.user.borrowPrivilege === 'restricted') {
      return res.status(403).json({ message: 'Your borrow privilege is restricted' })
    }

    const transaction = new Transaction({
      itemId,
      itemOwnerId: item.ownerId,
      requesterId: req.user.firebaseUid,
      transactionType: item.transactionType,
      borrowDueDate: null,
      status: 'pending'
    })

    await transaction.save()
    await Item.findByIdAndUpdate(itemId, { status: 'requested' })

    res.status(201).json({ message: 'Request sent!', transaction })

  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Approve transaction
router.put('/:id/approve', verifyToken, async (req, res) => {
  try {
    const transaction = await Transaction.findById(req.params.id)
    if (!transaction) return res.status(404).json({ message: 'Transaction not found' })

    if (transaction.itemOwnerId !== req.user.firebaseUid) {
      return res.status(403).json({ message: 'Not authorized' })
    }

    transaction.status = 'approved'
    await transaction.save()

    await Item.findByIdAndUpdate(transaction.itemId, { status: 'approved' })

    res.json({ message: 'Transaction approved! Plan a meetup with the borrower.', transaction })

  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Generate pickup OTP
router.put('/:id/generate-pickup-otp', verifyToken, async (req, res) => {
  try {
    const transaction = await Transaction.findById(req.params.id)
    if (!transaction) return res.status(404).json({ message: 'Transaction not found' })

    if (transaction.itemOwnerId !== req.user.firebaseUid) {
      return res.status(403).json({ message: 'Only lender can generate OTP' })
    }

    if (transaction.status !== 'approved') {
      return res.status(400).json({ message: 'Transaction is not in approved state' })
    }

    const otp = generateOTP()
    const otpExpiry = new Date()
    otpExpiry.setMinutes(otpExpiry.getMinutes() + 5)

    transaction.pickupOTP = otp
    transaction.otpExpiry = otpExpiry
    await transaction.save()

    const lender = await User.findOne({ firebaseUid: transaction.itemOwnerId })
    if (lender) {
      await sendOTPEmail(lender.email, otp, 'pickup')
    }

    res.json({ message: 'OTP sent to your email! Valid for 5 minutes.', transaction })

  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Generate return OTP
router.put('/:id/generate-return-otp', verifyToken, async (req, res) => {
  try {
    const transaction = await Transaction.findById(req.params.id)
    if (!transaction) return res.status(404).json({ message: 'Transaction not found' })

    if (transaction.requesterId !== req.user.firebaseUid) {
      return res.status(403).json({ message: 'Only borrower can generate return OTP' })
    }

    if (transaction.status !== 'borrowed') {
      return res.status(400).json({ message: 'Item is not currently borrowed' })
    }

    const otp = generateOTP()
    const otpExpiry = new Date()
    otpExpiry.setMinutes(otpExpiry.getMinutes() + 5)

    transaction.status = 'return_pending'
    transaction.returnOTP = otp
    transaction.otpExpiry = otpExpiry
    await transaction.save()

    const borrower = await User.findOne({ firebaseUid: transaction.requesterId })
    if (borrower) {
      await sendOTPEmail(borrower.email, otp, 'return')
    }

    res.json({ message: 'OTP sent to your email! Valid for 5 minutes.', transaction })

  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Cancel/Reject transaction
router.put('/:id/cancel', verifyToken, async (req, res) => {
  try {
    const transaction = await Transaction.findById(req.params.id)
    if (!transaction) return res.status(404).json({ message: 'Transaction not found' })

    if (transaction.requesterId !== req.user.firebaseUid &&
        transaction.itemOwnerId !== req.user.firebaseUid) {
      return res.status(403).json({ message: 'Not authorized' })
    }

    if (!['pending', 'approved'].includes(transaction.status)) {
      return res.status(400).json({ message: 'Cannot cancel — item already picked up!' })
    }

    transaction.status = 'rejected'
    await transaction.save()

    await Item.findByIdAndUpdate(transaction.itemId, { status: 'available' })

    res.json({ message: 'Transaction cancelled!', transaction })

  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Confirm pickup — borrower enters OTP
router.put('/:id/confirm-pickup', verifyToken, async (req, res) => {
  try {
    const { otp } = req.body
    const transaction = await Transaction.findById(req.params.id)
    if (!transaction) return res.status(404).json({ message: 'Transaction not found' })

    if (transaction.requesterId !== req.user.firebaseUid) {
      return res.status(403).json({ message: 'Only borrower can confirm pickup' })
    }

    if (!otp) return res.status(400).json({ message: 'OTP is required' })

    if (transaction.pickupOTP !== otp) {
      return res.status(400).json({ message: 'Invalid OTP! Please check with the lender.' })
    }

    if (new Date() > transaction.otpExpiry) {
      return res.status(400).json({ message: 'OTP has expired! Ask lender to resend.' })
    }

// ✅ Check if payment is required BEFORE finalizing
    const item = await Item.findById(transaction.itemId)
    const requiresPayment =
      (item.transactionType === 'sell' && item.price > 0) ||
      (item.transactionType === 'borrow' && item.borrowPrice > 0)

    if (requiresPayment) {
      // OTP is valid — but don't finalize yet, payment needed first
      // Just mark OTP as verified so frontend can proceed to checkout
      transaction.pickupOTP = null  // clear OTP so it can't be reused
      await transaction.save()

      return res.json({
        requiresPayment: true,
        transactionId: transaction._id,
        message: 'OTP verified! Please complete payment to confirm pickup.'
      })
    }

    // Free item (donate or free borrow) — finalize immediately
    transaction.borrowerConfirmed = true
    transaction.status = transaction.transactionType === 'borrow' ? 'borrowed' :
                         transaction.transactionType === 'sell' ? 'sold' : 'donated'
    transaction.pickupOTP = null
    transaction.paymentStatus = 'not_required'

    if (transaction.transactionType === 'borrow') {
      const dueDate = new Date()
      dueDate.setDate(dueDate.getDate() + (item.maxBorrowDays || 7))
      transaction.borrowDueDate = dueDate
      transaction.borrowedAt = new Date()

      const borrower = await User.findOne({ firebaseUid: transaction.requesterId })
      if (borrower) {
        transaction.borrowerEmail = borrower.email
        transaction.borrowerName = borrower.name
      }
    }

    await transaction.save()
    await Item.findByIdAndUpdate(transaction.itemId, { status: transaction.status })

    if (transaction.transactionType !== 'borrow') {
      runCarbonCalculationAgent(transaction, item)
    }

    res.json({ message: 'Pickup confirmed! Transaction complete.', transaction })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Initiate return — borrower starts return
router.put('/:id/initiate-return', verifyToken, async (req, res) => {
  try {
    const transaction = await Transaction.findById(req.params.id)
    if (!transaction) return res.status(404).json({ message: 'Transaction not found' })

    if (transaction.requesterId !== req.user.firebaseUid) {
      return res.status(403).json({ message: 'Only borrower can initiate return' })
    }

    if (transaction.status !== 'borrowed') {
      return res.status(400).json({ message: 'Item is not currently borrowed' })
    }

    const otp = generateOTP()
    const otpExpiry = new Date()
    otpExpiry.setMinutes(otpExpiry.getMinutes() + 10)

    transaction.status = 'return_pending'
    transaction.returnOTP = otp
    transaction.otpExpiry = otpExpiry
    await transaction.save()

    const borrower = await User.findOne({ firebaseUid: transaction.requesterId })
    if (borrower) {
      await sendOTPEmail(borrower.email, otp, 'return')
    }

    res.json({ message: 'Return initiated! OTP sent to your email.', transaction })

  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Confirm return — lender enters OTP
router.put('/:id/confirm-return', verifyToken, async (req, res) => {
  try {
    const { otp } = req.body
    const transaction = await Transaction.findById(req.params.id)
    if (!transaction) return res.status(404).json({ message: 'Transaction not found' })

    if (transaction.itemOwnerId !== req.user.firebaseUid) {
      return res.status(403).json({ message: 'Only lender can confirm return' })
    }

    if (transaction.status !== 'return_pending') {
      return res.status(400).json({ message: 'Return not initiated yet' })
    }

    if (!otp) return res.status(400).json({ message: 'OTP is required' })

    if (transaction.returnOTP !== otp) {
      return res.status(400).json({ message: 'Invalid OTP! Please check with the borrower.' })
    }

    if (new Date() > transaction.otpExpiry) {
      return res.status(400).json({ message: 'OTP has expired! Ask borrower to resend.' })
    }

    transaction.lenderConfirmed = true
    transaction.status = 'returned'
    transaction.completedAt = new Date()
    transaction.returnOTP = null
    await transaction.save()

    await Item.findByIdAndUpdate(transaction.itemId, { status: 'available' })

    // ✅ Run carbon agent — non-blocking so response is instant
    const item = await Item.findById(transaction.itemId)
    runCarbonCalculationAgent(transaction, item) // non-blocking

    res.json({ message: 'Return confirmed! Transaction complete.', transaction })

  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Get my transactions
router.get('/my', verifyToken, async (req, res) => {
  try {
    const transactions = await Transaction.find({
      $or: [
        { itemOwnerId: req.user.firebaseUid },
        { requesterId: req.user.firebaseUid }
      ]
    }).populate('itemId').sort({ createdAt: -1 })

    res.json({ transactions })

  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Temporary fix route — run once then delete
router.get('/fix-borrower-emails', async (req, res) => {
  try {
    const borrows = await Transaction.find({ status: 'borrowed', borrowerEmail: null })
    let fixed = 0
    for (const txn of borrows) {
      const borrower = await User.findOne({ firebaseUid: txn.requesterId })
      if (borrower) {
        txn.borrowerEmail = borrower.email
        txn.borrowerName = borrower.name
        txn.borrowedAt = txn.updatedAt
        await txn.save()
        fixed++
      }
    }
    res.json({ message: `Fixed ${fixed} transactions` })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

export default router