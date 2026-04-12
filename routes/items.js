import express from 'express'
import Item from '../models/Item.js'
import { verifyToken } from '../middleware/auth.js'
import { getCarbonValue } from '../utils/carbonTable.js'
import { runDemandMatching } from '../agents/demandMatchingAgent.js'
import { checkListingWithAI } from '../agents/trustSafetyAgent.js';

const router = express.Router()

// Get all listings
router.get('/', async (req, res) => {
  try {
    const { category, type, search } = req.query

    let filter = { status: 'available', communityId: 'bvrit' }

    if (category) filter.category = category
    if (type) filter.transactionType = type
    if (search) filter.title = { $regex: search, $options: 'i' }

    const items = await Item.find(filter).sort({ createdAt: -1 })
    res.json({ items })

  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Get single item
router.get('/:id', async (req, res) => {
  try {
    const item = await Item.findById(req.params.id)
    if (!item) return res.status(404).json({ message: 'Item not found' })
    res.json({ item })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Add this route in items.js — BEFORE the /:id route
router.get('/admin/all', verifyToken, async (req, res) => {
  try {
    const items = await Item.find({ communityId: 'bvrit' }).sort({ createdAt: -1 })
    res.json({ items })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Create new listing
router.post('/', verifyToken, async (req, res) => {
  try {
    const {
      title, description, category,
      condition, transactionType, price, images,
      maxBorrowDays, borrowPrice
    } = req.body

    const carbonValue = getCarbonValue(category)

    const item = new Item({
      ownerId: req.user.firebaseUid,
      ownerName: req.user.name,
      title,
      description,
      category,
      condition,
      transactionType,
      price: transactionType === 'sell' ? price : null,
      images: images || [],
      carbonValue,
      communityId: 'bvrit',
      status: 'available',
      maxBorrowDays: maxBorrowDays || 7,
      borrowPrice: borrowPrice || 0
    })

    await item.save()

    // Agent 2 — Demand Matching (non-blocking)
    runDemandMatching(item).catch(console.error)

    // Agent 5 — Trust & Safety (non-blocking)  ← FIX: was newItem._id
    checkListingWithAI(item._id).catch(err =>
      console.error('[TrustSafety] checkListingWithAI failed:', err.message)
    )

    res.status(201).json({
      message: 'Item listed successfully',
      item
    })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Update item
router.put('/:id', verifyToken, async (req, res) => {
  try {
    const item = await Item.findById(req.params.id)
    if (!item) return res.status(404).json({ message: 'Item not found' })

    if (item.ownerId !== req.user.firebaseUid) {
      return res.status(403).json({ message: 'Not authorized' })
    }

    const updatedItem = await Item.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    )

    res.json({ item: updatedItem })

  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Delete item
router.delete('/:id', verifyToken, async (req, res) => {
  try {
    const item = await Item.findById(req.params.id)
    if (!item) return res.status(404).json({ message: 'Item not found' })

    if (item.ownerId !== req.user.firebaseUid) {
      return res.status(403).json({ message: 'Not authorized' })
    }

    await Item.findByIdAndDelete(req.params.id)
    res.json({ message: 'Item deleted successfully' })

  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})

// Update item status — admin only
router.put('/:id/status', verifyToken, async (req, res) => {
  try {
    const { status } = req.body

    const item = await Item.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    )

    if (!item) return res.status(404).json({ message: 'Item not found' })

    res.json({ message: 'Item status updated!', item })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
})
export default router