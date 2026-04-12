import cron from 'node-cron'
import Transaction from '../models/Transaction.js'
import { sendEmail } from '../utils/sendEmail.js'

export const checkBorrows = async () => {
  try {
    console.log('⏰ Borrow Lifecycle Agent running...')
    const now = new Date()
    const borrows = await Transaction.find({ status: 'borrowed' }).populate('itemId', 'title maxBorrowDays')

    console.log(`Found ${borrows.length} active borrows`)

    for (const txn of borrows) {
      const dueDate = new Date(txn.borrowDueDate)
      const daysLeft = Math.ceil((dueDate - now) / (1000 * 60 * 60 * 24))
      const daysOverdue = Math.ceil((now - dueDate) / (1000 * 60 * 60 * 24))
      const borrowerEmail = txn.borrowerEmail
      const borrowerName = txn.borrowerName || 'there'
      const itemTitle = txn.itemId?.title || 'your borrowed item'

      console.log(`📦 ${itemTitle} — daysLeft: ${daysLeft}, overdue: ${daysOverdue}, email: ${borrowerEmail}`)

      if (!borrowerEmail) {
        console.log(`⚠️ No email for transaction ${txn._id} — skipping`)
        continue
      }

      if (daysLeft <= 3 && daysLeft > 0) {
        // Still on time — just send reminder, no status change
        await sendEmail(
          borrowerEmail,
          `⏰ LoopWise — Return Reminder (${daysLeft} day${daysLeft > 1 ? 's' : ''} left!)`,
          `Hi ${borrowerName}!\n\nFriendly reminder — "${itemTitle}" is due for return in ${daysLeft} day${daysLeft > 1 ? 's' : ''}!\n\n📅 Due Date: ${dueDate.toDateString()}\n${daysLeft === 1 ? '⚠️ This is your FINAL reminder before the item goes overdue!' : ''}\n\nPlease coordinate with the lender to return it on time.\n\n— Team LoopWise 🌱`
        )
        console.log(`📧 ${daysLeft}-day reminder sent → ${borrowerEmail}`)

      } else if (daysOverdue >= 1 && daysOverdue < 3) {
        // ✅ UPDATE STATUS TO OVERDUE
        txn.status = 'overdue'
        await txn.save()
        console.log(`🔴 Status updated to overdue: ${itemTitle}`)

        await sendEmail(
          borrowerEmail,
          `🔴 LoopWise — Item Overdue by ${daysOverdue} day(s)!`,
          `Hi ${borrowerName}!\n\n"${itemTitle}" is now ${daysOverdue} day(s) OVERDUE!\n📅 Was due: ${dueDate.toDateString()}\n\nPlease return the item immediately to avoid account restrictions.\n\n— Team LoopWise 🌱`
        )
        console.log(`📧 Overdue notice → ${borrowerEmail}`)

      } else if (daysOverdue >= 3) {
        // ✅ UPDATE STATUS TO ESCALATED
        txn.status = 'escalated'
        await txn.save()
        console.log(`🚨 Status updated to escalated: ${itemTitle}`)

        await sendEmail(
          borrowerEmail,
          `🚨 LoopWise — Final Warning! Account at Risk`,
          `Hi ${borrowerName}! "${itemTitle}" is ${daysOverdue} days overdue. Please return IMMEDIATELY.\n\n— Team LoopWise 🌱`
        )
        await sendEmail(
          process.env.EMAIL_USER,
          `🚨 Admin Alert — ${daysOverdue} Days Overdue`,
          `Item: ${itemTitle}\nBorrower: ${borrowerName} (${borrowerEmail})\nDays Overdue: ${daysOverdue}`
        )
        console.log(`🚨 Escalated to admin for: ${itemTitle}`)
      }
    }
    console.log(`✅ Borrow Lifecycle check complete`)
  } catch (err) {
    console.error('Borrow Lifecycle Agent Error:', err.message)
  }
}

export const startBorrowLifecycleAgent = () => {
  cron.schedule('0 9 * * *', checkBorrows)
  console.log('✅ Borrow Lifecycle Agent scheduled — runs daily at 9 AM')
  checkBorrows() // run immediately on server start
}
