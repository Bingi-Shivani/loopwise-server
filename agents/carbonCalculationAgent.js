import { callGroq } from '../utils/groq.js'
import User from '../models/User.js'
import Community from '../models/Community.js'
import { sendEmail } from '../utils/sendEmail.js'
import { milestones, getCarbonValue } from '../utils/carbonTable.js'

const getGroqImpactMessage = async (itemTitle, category, carbonValue, totalPoints) => {
  try {
    const prompt = `A student just completed a sustainable item sharing transaction on LoopWise, a campus circular economy app.

Item: "${itemTitle}"
Category: ${category}
CO2 Saved: ${carbonValue}kg
Their Total Carbon Points: ${totalPoints}

Write a short, fun, motivating 2-sentence message celebrating this. Make it feel like Duolingo — energetic and emoji-rich. No more than 40 words total. No markdown, just plain text.`

    const message = await callGroq(prompt)
    return message
  } catch (err) {
    console.log('Groq impact message failed, using default')
    return `🌱 Amazing! You saved ${carbonValue}kg of CO₂ by sharing "${itemTitle}". Keep going — every share makes our campus greener! 🚀`
  }
}

export const runCarbonCalculationAgent = async (transaction, item) => {
  try {
    console.log('🌱 Carbon Calculation Agent running...')

    const borrower = await User.findOne({ firebaseUid: transaction.requesterId })
    const lender = await User.findOne({ firebaseUid: transaction.itemOwnerId })
    const community = await Community.findOne({ communityId: 'bvrit' })

    if (!borrower || !lender) {
      console.log('Users not found for carbon calculation')
      return
    }

    const carbonValue = getCarbonValue(item.category)
    const category = item.category

    // ✅ Save old points before update (for milestone check)
    const borrowerOldPoints = borrower.carbonPoints || 0
    const lenderOldPoints = lender.carbonPoints || 0

    // ✅ Update carbon points for both users
    borrower.carbonPoints = borrowerOldPoints + carbonValue
    lender.carbonPoints = lenderOldPoints + carbonValue
    await borrower.save()
    await lender.save()

    // ✅ Update community total
    if (community) {
      community.totalCarbonSaved = (community.totalCarbonSaved || 0) + carbonValue
      await community.save()
    }

    console.log(`✅ DB updated — borrower: ${borrower.carbonPoints}pts, lender: ${lender.carbonPoints}pts`)

    // ✅ Milestone checks
    const borrowerMilestone = milestones.find(
      m => borrowerOldPoints < m && borrower.carbonPoints >= m
    )
    const lenderMilestone = milestones.find(
      m => lenderOldPoints < m && lender.carbonPoints >= m
    )

    // ✅ Generate Groq impact message
    const impactMessage = await getGroqImpactMessage(
      item.title,
      category,
      carbonValue,
      borrower.carbonPoints
    )

    console.log(`✅ Groq impact message: ${impactMessage}`)

    // ✅ Email to borrower
    await sendEmail(
      borrower.email,
      `🌱 LoopWise — You just saved ${carbonValue}kg of CO₂!`,
      `Hi ${borrower.name}!

${impactMessage}

🏆 YOUR IMPACT:
- CO₂ Saved This Transaction: ${carbonValue}kg
- Your Total Carbon Points: ${borrower.carbonPoints} pts
- Community Total: ${community?.totalCarbonSaved || 0}kg saved

${borrowerMilestone ? `
🎉 MILESTONE UNLOCKED — ${borrowerMilestone} POINTS!
You've reached ${borrowerMilestone} carbon points! You're a LoopWise Champion! 🏅
` : ''}

Keep sharing, keep saving! 💚

— Team LoopWise 🌱`
    )

    // ✅ Email to lender
    await sendEmail(
      lender.email,
      `🌱 LoopWise — Thanks for sharing "${item.title}"!`,
      `Hi ${lender.name}!

Your generosity made a difference! Someone just returned "${item.title}" and together you saved ${carbonValue}kg of CO₂! 🌍

🏆 YOUR IMPACT:
- CO₂ Saved This Transaction: ${carbonValue}kg
- Your Total Carbon Points: ${lender.carbonPoints} pts
- Community Total: ${community?.totalCarbonSaved || 0}kg saved

${lenderMilestone ? `
🎉 MILESTONE UNLOCKED — ${lenderMilestone} POINTS!
You've reached ${lenderMilestone} carbon points! You're a LoopWise Champion! 🏅
` : ''}

Keep lending, keep saving! 💚

— Team LoopWise 🌱`
    )

    console.log(`📧 Carbon emails sent to ${borrower.email} and ${lender.email}`)
    if (borrowerMilestone) console.log(`🎉 Milestone ${borrowerMilestone} reached by ${borrower.name}!`)
    if (lenderMilestone) console.log(`🎉 Milestone ${lenderMilestone} reached by ${lender.name}!`)

    console.log('✅ Carbon Calculation Agent complete')
  } catch (err) {
    console.error('Carbon Calculation Agent Error:', err.message)
  }
}