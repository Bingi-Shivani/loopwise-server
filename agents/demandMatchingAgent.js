import { getGeminiModel } from "../utils/gemini.js";
import Request from "../models/Request.js";
import { sendEmail }  from "../utils/sendEmail.js";

export const runDemandMatching = async (newItem) => {
  try {
    console.log("🔍 Demand Matching Agent running for:", newItem.title);

    const pendingRequests = await Request.find({
      category: newItem.category,
      status: "pending"
    })

    if (pendingRequests.length === 0) {
      console.log("No pending requests for this category");
      return;
    }

    let matchedIndexes = pendingRequests.map((_, i) => i + 1); // default: notify all

    try {
      const model = getGeminiModel("gemini-1.5-flash-8b");
      const summaries = pendingRequests.map((r, i) =>
        `${i + 1}. "${r.title}" — ${r.description}`
      ).join("\n");

      const prompt = `A new item was listed on LoopWise campus sharing app.
New Item: "${newItem.title}", Category: ${newItem.category}, Condition: ${newItem.condition}

Pending user requests:
${summaries}

Which request numbers match this item? Reply ONLY with a JSON array like [1,2]. If none, reply [].`;

      const result = await model.generateContent(prompt);
      const text = result.response.text().trim().replace(/```json|```/g, "");
      matchedIndexes = JSON.parse(text);
      console.log("✅ Gemini matched:", matchedIndexes);
    } catch (err) {
      console.log("Gemini matching skipped, notifying all:", err.message);
    }

    for (const idx of matchedIndexes) {
      const request = pendingRequests[idx - 1];
      if (!request) continue;

      try {
        await sendEmail(
          request.userEmail,
          `🎉 LoopWise — We found what you need!`,
          `Hi ${request.userName}!

Great news! An item matching your request "${request.title}" just landed on LoopWise! 🚀

📦 Item: ${newItem.title}
✅ Condition: ${newItem.condition}
📁 Category: ${newItem.category}

Don't wait — log in now and grab it before someone else does!
👉 http://localhost:5173/listings

— Team LoopWise 🌱`
        )
        console.log(`📧 Notified ${request.userEmail}`);
      } catch (emailErr) {
        console.log("Email failed:", emailErr.message);
      }
    }

    console.log(`✅ Demand Matching done — ${matchedIndexes.length} users notified`);
  } catch (err) {
    console.error("Demand Matching Agent Error:", err.message);
  }
};