import express from 'express'
import mongoose from 'mongoose'
import cors from 'cors'
import dotenv from 'dotenv'
import admin from 'firebase-admin'
import { createServer } from 'http'
import { Server } from 'socket.io'
import cron from 'node-cron'
import { startBorrowLifecycleAgent } from './agents/borrowLifecycleAgent.js'
import { runUserBehaviourScan } from './agents/trustSafetyAgent.js'


dotenv.config()
console.log('GEMINI KEY:', process.env.GEMINI_API_KEY ? 'LOADED ✅' : 'MISSING ❌')

admin.initializeApp({
  credential: admin.credential.cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n')
  })
})

import authRoutes from './routes/auth.js'
import itemRoutes from './routes/items.js'
import transactionRoutes from './routes/transactions.js'
import requestRoutes from './routes/requests.js'
import carbonRoutes from './routes/carbon.js'
import uploadRoutes from './routes/upload.js'
import chatRoutes from './routes/chat.js'

const app = express()
const httpServer = createServer(app)

const io = new Server(httpServer, {
  cors: {
    origin: ['http://localhost:5173', 'https://loopwise-client.vercel.app'],
    methods: ['GET', 'POST']
  }
})
app.use(cors({
  origin: ['http://localhost:5173', 'https://loopwise-client.vercel.app']
}))
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ limit: '10mb', extended: true }))

app.use('/api/auth', authRoutes)
app.use('/api/items', itemRoutes)
app.use('/api/transactions', transactionRoutes)
app.use('/api/requests', requestRoutes)
app.use('/api/carbon', carbonRoutes)
app.use('/api/upload', uploadRoutes)
app.use('/api/chat', chatRoutes)


app.get('/', (req, res) => {
  res.json({ message: 'LoopWise Backend is running! 🚀' })
})

io.on('connection', (socket) => {
  console.log('User connected:', socket.id)
  socket.on('join_room', (transactionId) => {
    socket.join(transactionId)
    console.log(`User joined room: ${transactionId}`)
  })
  socket.on('send_message', (data) => {
    io.to(data.transactionId).emit('receive_message', data)
  })
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id)
  })
})

export { io }

const PORT = process.env.PORT || 5000
mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('✅ MongoDB connected!')

    // Agent 3 — Borrow Lifecycle (daily 9 AM)
    startBorrowLifecycleAgent()

    // Agent 5 — Trust & Safety user scan (daily 10 AM)
    cron.schedule('0 10 * * *', () => {
      console.log('🔍 [TrustSafety] Running scheduled user behaviour scan...')
      runUserBehaviourScan().catch(console.error)
    })

    // Run once on server start
    runUserBehaviourScan().catch(console.error)

    httpServer.listen(PORT, () => {
      console.log(`✅ Server running on port ${PORT}`)
    })
  })
  .catch((err) => {
    console.log('❌ MongoDB connection error:', err)
  })