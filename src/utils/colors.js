// Colors to choose from when creating categories.
//
// The first 8 are a palette checked for color-blind safety: neighbouring
// colors stay distinguishable. New categories get the next unused color IN
// THIS ORDER, so the first categories you create are the easiest to tell apart.
export const CATEGORY_COLORS = [
  '#2a78d6', // blue
  '#eb6834', // orange
  '#1baf7a', // aqua
  '#eda100', // yellow
  '#e87ba4', // magenta
  '#008300', // green
  '#6250d6', // violet
  '#e34948', // red
  '#64748b', // slate (extra)
  '#0e7490', // teal (extra)
]

/** The first palette color not used by an existing category. */
export function nextCategoryColor(categories) {
  const used = new Set(categories.map((c) => c.color))
  return CATEGORY_COLORS.find((c) => !used.has(c)) || CATEGORY_COLORS[categories.length % CATEGORY_COLORS.length]
}
