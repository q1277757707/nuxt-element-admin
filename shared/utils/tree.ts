export interface TreeItem<T = Record<string, unknown>> {
  id: number
  parentId: number
  label: string
  children: Array<TreeItem<T>>
  raw: T
}

export function rowsToTree<T>(rows: T[], idKey: keyof T, parentKey: keyof T, labelKey: keyof T) {
  const nodes = rows.map((row) => {
    const id = Number(row[idKey])
    return {
      id,
      parentId: Number(row[parentKey]),
      label: String(row[labelKey]),
      children: [] as Array<TreeItem<T>>,
      raw: row,
    }
  })
  const map = new Map(nodes.map(node => [node.id, node]))
  const roots: Array<TreeItem<T>> = []

  for (const node of nodes) {
    const parent = map.get(node.parentId)
    if (parent && parent.id !== node.id) parent.children.push(node)
    else roots.push(node)
  }

  return roots
}

export function treeOptions<T>(nodes: Array<TreeItem<T>>, level = 0): Array<{ id: number, label: string }> {
  const result: Array<{ id: number, label: string }> = []
  for (const node of nodes) {
    result.push({ id: node.id, label: `${'　'.repeat(level)}${node.label}` })
    result.push(...treeOptions(node.children, level + 1))
  }
  return result
}

export function flattenTree<T extends { id: number, children?: T[] }>(nodes: T[], expanded: Set<number>, level = 0): Array<T & { level: number }> {
  const rows: Array<T & { level: number }> = []
  for (const node of nodes) {
    rows.push({ ...node, level })
    if (node.children?.length && expanded.has(node.id)) {
      rows.push(...flattenTree(node.children, expanded, level + 1))
    }
  }
  return rows
}
