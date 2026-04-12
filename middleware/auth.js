//import admin from 'firebase-admin'
//import User from '../models/User.js'

/*import express from 'express'
import multer from 'multer'
import { verifyToken } from '../middleware/auth.js'
import cloudinary, { uploadImage } from '../utils/cloudinary.js'
import { analyzeItemImage } from '../agents/itemIntakeAgent.js'

export const verifyToken = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split('Bearer ')[1]

    if (!token) {
      return res.status(401).json({ message: 'No token provided' })
    }

    // Verify Firebase token
    const decodedToken = await admin.auth().verifyIdToken(token)
    
    // Find user in MongoDB
    const user = await User.findOne({ firebaseUid: decodedToken.uid })
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    req.user = user
    next()

  } catch (error) {
    return res.status(401).json({ message: 'Invalid token' })
  }
}

export const adminOnly = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' })
  }
  next()
}*/
import admin from 'firebase-admin'
import User from '../models/User.js'

export const verifyToken = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split('Bearer ')[1]

    if (!token) {
      return res.status(401).json({ message: 'No token provided' })
    }

    const decodedToken = await admin.auth().verifyIdToken(token)
    const user = await User.findOne({ firebaseUid: decodedToken.uid })

    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    req.user = user
    next()

  } catch (error) {
    return res.status(401).json({ message: 'Invalid token' })
  }
}

export const adminOnly = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' })
  }
  next()
}