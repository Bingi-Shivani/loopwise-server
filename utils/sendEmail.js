import nodemailer from 'nodemailer'
import dotenv from 'dotenv'

dotenv.config()

const transporter = nodemailer.createTransport({
  service: 'gmail',
  host: 'smtp.gmail.com',
  port: 587,
  secure: false,
  family: 4,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
})

export const sendOTPEmail = async (toEmail, otp, type) => {
  const isPickup = type === 'pickup'
  
  const mailOptions = {
    from: `LoopWise <${process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: isPickup ? 'LoopWise — Pickup Verification OTP' : 'LoopWise — Return Verification OTP',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #0a1628;">
          ${isPickup ? '📦 Item Pickup Verification' : '🔄 Item Return Verification'}
        </h2>
        <p style="color: #555;">
          ${isPickup 
            ? 'Share this OTP with the borrower when they come to pick up the item.' 
            : 'Share this OTP with the lender when returning the item.'}
        </p>
        <div style="background: #0a1628; color: white; padding: 20px; border-radius: 12px; text-align: center; margin: 20px 0;">
          <p style="margin: 0; font-size: 14px; color: #93c5fd;">Your OTP</p>
          <h1 style="margin: 10px 0; font-size: 48px; letter-spacing: 8px; color: #d4af37;">
            ${otp}
          </h1>
          <p style="margin: 0; font-size: 12px; color: #93c5fd;">Valid for 10 minutes</p>
        </div>
        <p style="color: #555; font-size: 12px;">
          Do not share this OTP with anyone other than the person you are meeting.
        </p>
        <p style="color: #0a1628; font-weight: bold;">— LoopWise Team</p>
      </div>
    `
  }

  await transporter.sendMail(mailOptions)
}

export const sendEmail = async (toEmail, subject, text) => {
  const mailOptions = {
    from: `LoopWise <${process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: subject,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 20px;">
        <div style="background: #0a1628; padding: 16px; border-radius: 12px 12px 0 0;">
          <h2 style="color: #d4af37; margin: 0;">🌱 LoopWise</h2>
        </div>
        <div style="padding: 24px; background: #f9f9f9; border-radius: 0 0 12px 12px;">
          <pre style="font-family: Arial, sans-serif; white-space: pre-wrap; color: #333; font-size: 15px;">${text}</pre>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="color: #999; font-size: 12px;">This is an automated message from LoopWise — Campus Circular Economy Platform.</p>
        </div>
      </div>
    `
  }
  await transporter.sendMail(mailOptions)
}

export const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString()
}