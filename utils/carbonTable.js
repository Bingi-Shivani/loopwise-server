export const carbonTable = {
  electronics: 20,
  books: 3,
  clothing: 7,
  tools: 5,
  furniture: 10,
  other: 2
}

export const milestones = [50, 100, 250, 500, 1000]

export const getCarbonValue = (category) => {
  return carbonTable[category] || 2
}