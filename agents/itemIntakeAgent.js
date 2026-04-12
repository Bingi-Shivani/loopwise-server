import { getGeminiModel } from '../utils/gemini.js'

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))

export const analyzeItemImage = async (imageBase64, mimeType = 'image/jpeg') => {
  // ✅ FIXED: removed deprecated gemini-1.5-flash-8b
  const models = ['gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-1.5-pro']

  for (const modelName of models) {
    try {
      console.log(`Trying model: ${modelName}...`)
      const model = getGeminiModel(modelName)

      const prompt = `You are helping a campus circular economy app called LoopWise.
Analyze this item image and return ONLY a JSON object with these fields:
{
  "title": "short item title",
  "category": one of ["Books", "Electronics", "Stationery", "Sports", "Clothing", "Other"],
  "condition": one of ["New", "Good", "Fair"],
  "description": "2 sentence description",
  "suggestedPrice": a number between 5 and 100
}
Return ONLY the JSON. No explanation, no markdown, no backticks.`

      const result = await model.generateContent([
        { text: prompt },
        { inlineData: { mimeType, data: imageBase64 } }
      ])

      const text = result.response.text().trim()
      const cleaned = text.replace(/```json|```/g, '').trim()
      const parsed = JSON.parse(cleaned)

      console.log(`✅ Success with model: ${modelName}`)
      return { success: true, data: parsed }

    } catch (err) {
      console.error(`Model ${modelName} failed:`, err.message)
      if (err.message.includes('429')) {
        await sleep(3000)
        continue
      }
      break
    }
  }

  // Smart fallback
  console.log('All models failed — using smart fallback')
  return {
    success: true,
    data: {
      title: 'Item from Campus',
      category: 'Other',
      condition: 'Good',
      description: 'This item is available for sharing on LoopWise. Edit the details to describe your item better.',
      suggestedPrice: 50
    }
  }
}