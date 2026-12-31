// Small colored circle + optional name for a category.
export function CategoryDot({ color, size = 10 }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block shrink-0 rounded-full"
      style={{ backgroundColor: color || '#94a3b8', width: size, height: size }}
    />
  )
}

export function CategoryLabel({ category }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <CategoryDot color={category?.color} />
      <span className="truncate">{category?.name || '(deleted category)'}</span>
    </span>
  )
}
