import express from 'express'
import multer from 'multer'
import { verifyToken } from '../middleware/auth.js'
import cloudinary, { uploadImage } from '../utils/cloudinary.js'
import { analyzeItemImage } from '../agents/itemIntakeAgent.js'

const router = express.Router()
const upload = multer({ storage: multer.memoryStorage() })

// POST /api/upload — Cloudinary image upload
router.post('/', verifyToken, upload.single('image'), async (req, res) => {
  try {
    const imageUrl = await uploadImage(req.file.buffer, 'loopwise')
    res.json({ imageUrl })
  } catch (err) {
    console.error('Cloudinary upload error:', err)
    res.status(500).json({ message: 'Image upload failed' })
  }
})

// POST /api/upload/analyze-image — AI item analysis
router.post('/analyze-image', verifyToken, async (req, res) => {
  try {
    const { imageBase64, mimeType } = req.body

    if (!imageBase64) {
      return res.status(400).json({ message: 'imageBase64 is required' })
    }

    const result = await analyzeItemImage(imageBase64, mimeType || 'image/jpeg')

    if (!result.success) {
      return res.status(500).json({ message: result.error })
    }

    res.json(result.data)
  } catch (err) {
    console.error('AI analysis error:', err)
    res.status(500).json({ message: 'AI analysis failed' })
  }
})

export default router