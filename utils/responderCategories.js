export const RESPONDER_CATEGORIES = ["medical", "water_rescue", "food_water", "shelter"]

function categoryKey(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replaceAll("&", "and")
    .replace(/[\s_]+/g, "")
}

const categoryAliases = new Map([
  ["medical supplies", "medical"],
  ["water rescue", "water_rescue"],
  ["boat rescue", "water_rescue"],
  ["flood evacuation", "water_rescue"],
  ["flood rescue", "water_rescue"],
  ["food and water", "food_water"],
  ["food & water", "food_water"],
  ["flood and shelter", "shelter"],
  ["shelter request", "shelter"],
].map(([alias, category]) => [categoryKey(alias), category]))

export function normalizeResponderCategory(value) {
  const key = categoryKey(value)
  const canonicalCategory = RESPONDER_CATEGORIES.find((category) => categoryKey(category) === key)
  if (canonicalCategory) return canonicalCategory
  return categoryAliases.get(key) || null
}

export function categoryValuesIncludingLegacy(value) {
  const category = normalizeResponderCategory(value)
  if (!category) return []

  return [
    category,
    ...Array.from(categoryAliases, ([alias, canonical]) => alias).filter(
      (alias) => categoryAliases.get(alias) === category,
    ),
  ]
}
