import { GoogleGenerativeAI } from '@google/generative-ai'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY)

const getGeminiModel = (modelName = 'gemini-1.5-flash-8b') => {
  return genAI.getGenerativeModel({ model: modelName })
}

export { getGeminiModel }