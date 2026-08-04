export function buildTree(flatCategories) {
  const byId = new Map(flatCategories.map((c) => [c.id, { ...c, children: [] }]))
  const roots = []
  for (const cat of byId.values()) {
    if (cat.parent_id && byId.has(cat.parent_id)) {
      byId.get(cat.parent_id).children.push(cat)
    } else if (!cat.parent_id) {
      roots.push(cat)
    }
  }
  return roots
}

export function findCategory(flatCategories, id) {
  return flatCategories.find((c) => c.id === Number(id))
}

export function categoryPath(flatCategories, id) {
  const byId = new Map(flatCategories.map((c) => [c.id, c]))
  const path = []
  let current = byId.get(Number(id))
  while (current) {
    path.unshift(current)
    current = current.parent_id ? byId.get(current.parent_id) : null
  }
  return path
}
