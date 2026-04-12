import Item from '../models/Item.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import { sendEmail } from '../utils/sendEmail.js';
import { callGroq } from '../utils/groq.js';  // ✅ Groq instead of Gemini

// ─────────────────────────────────────────
// PART 1: Check a single listing with Groq
// Called immediately when a new listing is created
// ─────────────────────────────────────────
export async function checkListingWithAI(itemId) {
  try {
    const item = await Item.findById(itemId);
    if (!item) return;

    const prompt = `
You are a trust and safety AI for a campus circular economy platform called LoopWise.
Students share, borrow, sell, and donate items to each other.

Review this listing and decide if it is SAFE or UNSAFE.

Title: "${item.title}"
Description: "${item.description}"
Category: "${item.category}"
Price: ${item.price ?? 'Free / Borrow'}

Flag it as UNSAFE if it contains any of:
- Illegal or prohibited items (weapons, drugs, alcohol)
- Extremely inappropriate or offensive content
- Obvious spam or scam patterns (e.g., "send money first", "WhatsApp me")
- Fake or nonsensical listings

Respond ONLY in this exact JSON format, no extra text, no markdown, no backticks:
{
  "verdict": "SAFE" or "UNSAFE",
  "reason": "short reason if UNSAFE, else empty string"
}`;

    let verdict = 'SAFE';
    let reason = '';

    // ✅ Groq call with fallback
    try {
      const text = await callGroq(prompt);
      const clean = text.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(clean);
      verdict = parsed.verdict;
      reason = parsed.reason || '';
    } catch (err) {
      console.error('[TrustSafety] Groq call failed:', err.message);
      // Keep SAFE as default — never crash the listing flow
    }

    if (verdict === 'UNSAFE') {
      // Flag the listing
      item.isFlagged = true;
      item.flagReason = reason;
      item.status = 'under_review';
      await item.save();

      console.log(`🚨 [TrustSafety] Listing flagged: "${item.title}" — ${reason}`);

      // Email admin
      await sendEmail({
        to: process.env.EMAIL_USER,
        subject: `🚨 LoopWise — Listing Flagged by AI: "${item.title}"`,
        html: `
          <h2>Trust & Safety Alert</h2>
          <p>A listing was automatically flagged by the AI safety agent.</p>
          <table border="1" cellpadding="8" cellspacing="0">
            <tr><td><strong>Title</strong></td><td>${item.title}</td></tr>
            <tr><td><strong>Category</strong></td><td>${item.category}</td></tr>
            <tr><td><strong>Description</strong></td><td>${item.description}</td></tr>
            <tr><td><strong>Reason Flagged</strong></td><td>${reason}</td></tr>
            <tr><td><strong>Owner ID</strong></td><td>${item.ownerId}</td></tr>
          </table>
          <p>Please review this listing in the Admin Panel.</p>
        `
      });

      // Email the listing owner
      const owner = await User.findOne({ firebaseUid: item.ownerId });
      if (owner?.email) {
        await sendEmail({
          to: owner.email,
          subject: `⚠️ Your LoopWise listing "${item.title}" is under review`,
          html: `
            <h2>Your Listing is Under Review</h2>
            <p>Hi ${owner.name || 'there'},</p>
            <p>Your listing <strong>"${item.title}"</strong> has been flagged by our automated safety system and is currently under review.</p>
            <p><strong>Reason:</strong> ${reason}</p>
            <p>If you believe this is a mistake, please contact your campus admin. Your listing will be restored if it is found to be safe.</p>
            <br/>
            <p>— LoopWise Trust & Safety</p>
          `
        });
      }

    } else {
      console.log(`✅ [TrustSafety] Listing safe: "${item.title}"`);
    }

  } catch (err) {
    console.error('[TrustSafety] checkListingWithAI error:', err.message);
  }
}

// ─────────────────────────────────────────
// PART 2: Daily scan for bad-behaviour users
// Runs on cron — checks cancellations + escalations
// ─────────────────────────────────────────
export async function runUserBehaviourScan() {
  console.log('🔍 [TrustSafety] Running daily user behaviour scan...');

  try {
    const allUsers = await User.find({ isRestricted: { $ne: true } });

    for (const user of allUsers) {
      const uid = user.firebaseUid;

      const cancelledCount = await Transaction.countDocuments({
        borrowerId: uid,
        status: 'cancelled'
      });

      const escalatedCount = await Transaction.countDocuments({
        borrowerId: uid,
        status: 'escalated'
      });

      // ── Rule 1: 5+ cancellations → auto-restrict ──
      if (cancelledCount >= 5) {
        user.isRestricted = true;
        await user.save();

        console.log(`🚫 [TrustSafety] Auto-restricted: ${user.email} (${cancelledCount} cancellations)`);

        await sendEmail({
          to: user.email,
          subject: '🚫 Your LoopWise account has been restricted',
          html: `
            <h2>Account Restricted</h2>
            <p>Hi ${user.name || 'there'},</p>
            <p>Your LoopWise account has been <strong>automatically restricted</strong> due to <strong>${cancelledCount} cancelled transactions</strong>.</p>
            <p>Repeated cancellations affect other students in the community. Please contact your campus admin to appeal this decision.</p>
            <br/>
            <p>— LoopWise Trust & Safety</p>
          `
        });

        await sendEmail({
          to: process.env.EMAIL_USER,
          subject: `🚫 LoopWise — User Auto-Restricted: ${user.email}`,
          html: `
            <h2>User Auto-Restricted</h2>
            <p><strong>${user.name}</strong> (${user.email}) was automatically restricted.</p>
            <p><strong>Reason:</strong> ${cancelledCount} cancelled transactions</p>
          `
        });

        continue;
      }

      // ── Rule 2: 3–4 cancellations → warning email ──
      if (cancelledCount >= 3) {
        console.log(`⚠️ [TrustSafety] Warning sent to: ${user.email} (${cancelledCount} cancellations)`);

        await sendEmail({
          to: user.email,
          subject: '⚠️ LoopWise Warning — Too Many Cancellations',
          html: `
            <h2>Cancellation Warning</h2>
            <p>Hi ${user.name || 'there'},</p>
            <p>You have cancelled <strong>${cancelledCount} transactions</strong> on LoopWise.</p>
            <p>If you reach <strong>5 cancellations</strong>, your account will be <strong>automatically restricted</strong>.</p>
            <p>Please only request items you genuinely intend to borrow or buy.</p>
            <br/>
            <p>— LoopWise Trust & Safety</p>
          `
        });
      }

      // ── Rule 3: 2+ escalations → notify admin ──
      if (escalatedCount >= 2) {
        console.log(`🚨 [TrustSafety] Repeat escalations: ${user.email} (${escalatedCount})`);

        await sendEmail({
          to: process.env.EMAIL_USER,
          subject: `🚨 LoopWise — Repeat Offender: ${user.email}`,
          html: `
            <h2>Repeated Escalations Alert</h2>
            <p><strong>${user.name}</strong> (${user.email}) has <strong>${escalatedCount} escalated transactions</strong>.</p>
            <p>Please review this user in the Admin Panel and consider restricting their account.</p>
          `
        });
      }
    }

    console.log('✅ [TrustSafety] Daily user behaviour scan complete.');
  } catch (err) {
    console.error('[TrustSafety] runUserBehaviourScan error:', err.message);
  }
}