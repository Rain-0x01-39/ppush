#!/usr/bin/env node
// 校验 levels/ 下的全部关卡：用与 src/game/parse.ts 相同的规则检查格式，
// 再用 BFS 搜一遍状态空间，确认每关至少有一条解。
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { parse as parseYaml } from 'yaml'

const here = dirname(fileURLToPath(import.meta.url))
const levelsDir = join(here, '..', 'levels')

const ALLOWED = new Set([' ', '.', '%', '#', 'x'])

function validate(text) {
  let data
  try {
    data = parseYaml(text)
  } catch (e) {
    return { error: `YAML 解析失败：${e.message}` }
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return { error: '不是对象' }
  const { name, author, size, map } = data
  if (typeof name !== 'string' || !name.trim()) return { error: '缺少 name' }
  if (typeof author !== 'string' || !author.trim()) return { error: '缺少 author' }
  if (typeof size !== 'string') return { error: '缺少 size' }
  const m = /^(\d+)\s*x\s*(\d+)$/i.exec(size.trim())
  if (!m) return { error: `size 格式不对：${size}` }
  const cols = Number(m[1])
  const rows = Number(m[2])
  if (!Array.isArray(map) || map.length !== rows) {
    return { error: `map 行数 ${Array.isArray(map) ? map.length : '?'} 与 size 的 ${rows} 不符` }
  }

  const grid = []
  let player = null
  const boxes = []
  const goals = []
  for (let r = 0; r < rows; r++) {
    const line = map[r]
    if (typeof line !== 'string') return { error: `第 ${r + 1} 行不是字符串` }
    if (line.length !== cols) return { error: `第 ${r + 1} 行长度 ${line.length} ≠ ${cols}` }
    const row = []
    for (let c = 0; c < cols; c++) {
      const ch = line[c]
      if (!ALLOWED.has(ch)) return { error: `第 ${r + 1} 行第 ${c + 1} 列非法字符 "${ch}"` }
      if (ch === '%') {
        if (player) return { error: '玩家出现多次' }
        player = { r, c }
      }
      if (ch === '#') boxes.push({ r, c })
      if (ch === 'x') goals.push({ r, c })
      row.push(ch)
    }
    grid.push(row)
  }
  if (!player) return { error: '缺少玩家 %' }
  if (boxes.length === 0) return { error: '没有箱子' }
  if (goals.length < boxes.length) return { error: `目标 ${goals.length} 少于箱子 ${boxes.length}` }

  // 连通性
  const seen = new Set()
  const q = [player]
  seen.add(`${player.r},${player.c}`)
  let floorCount = 0
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (grid[r][c] !== ' ') floorCount++
  while (q.length) {
    const cur = q.shift()
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nr = cur.r + dr
      const nc = cur.c + dc
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue
      if (grid[nr][nc] === ' ') continue
      const key = `${nr},${nc}`
      if (seen.has(key)) continue
      seen.add(key)
      q.push({ r: nr, c: nc })
    }
  }
  if (seen.size !== floorCount) return { error: '区域不连通' }

  return { level: { rows, cols, grid, player, boxes, goals, name } }
}

function solve(level, nodeLimit = 800000) {
  const { rows, cols, grid, player, boxes, goals } = level
  const goalKey = new Set(goals.map((p) => `${p.r},${p.c}`))
  const wall = (r, c) => r < 0 || c < 0 || r >= rows || c >= cols || grid[r][c] === ' '
  const pack = (p, b) => `${p.r},${p.c}|${[...b].map((x) => `${x}`).sort().join(';')}`
  const key = (p, b) => `${p.r},${p.c}|${b.join(';')}`

  let startBoxes = boxes.map((b) => `${b.r},${b.c}`).sort()
  const start = [player, startBoxes]
  const visited = new Set([key(start[0], start[1])])
  let frontier = [start]
  let depth = 0
  let nodes = 0

  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]]
  while (frontier.length) {
    const next = []
    for (const [p, b] of frontier) {
      nodes++
      if (nodes > nodeLimit) return { steps: null, nodes, aborted: true }
      if (b.every((s) => goalKey.has(s))) return { steps: depth, nodes }
      for (const [dr, dc] of dirs) {
        const nr = p.r + dr
        const nc = p.c + dc
        if (wall(nr, nc)) continue
        const nkey = `${nr},${nc}`
        const bIdx = b.indexOf(nkey)
        let nb = b
        if (bIdx !== -1) {
          const tr = nr + dr
          const tc = nc + dc
          if (wall(tr, tc)) continue
          const tkey = `${tr},${tc}`
          if (b.includes(tkey)) continue
          nb = b.map((s, i) => (i === bIdx ? tkey : s)).sort()
        }
        const sig = key({ r: nr, c: nc }, nb)
        if (visited.has(sig)) continue
        visited.add(sig)
        next.push([{ r: nr, c: nc }, nb])
      }
    }
    frontier = next
    depth++
  }
  return { steps: null, nodes }
}

const files = readdirSync(levelsDir).filter((f) => /\.ya?ml$/i.test(f)).sort()
if (files.length === 0) {
  console.log('levels/ 下没有关卡文件')
  process.exit(1)
}

let failed = 0
for (const file of files) {
  const text = readFileSync(join(levelsDir, file), 'utf8')
  const res = validate(text)
  if (res.error) {
    console.log(`✗ ${file}  解析错误：${res.error}`)
    failed++
    continue
  }
  const r = solve(res.level)
  const { rows, cols, boxes, goals, name } = res.level
  if (r.steps === null) {
    console.log(`✗ ${file}  ${r.aborted ? '搜索超出上限，未能判定' : '无解'}  (${name}, ${cols}x${rows}, 箱${boxes.length} 目标${goals.length})`)
    failed++
  } else {
    console.log(`✓ ${file}  ${name}  ${cols}x${rows}  箱子${boxes.length} 目标${goals.length}  最少 ${r.steps} 步  (节点 ${r.nodes})`)
  }
}

if (failed > 0) {
  console.log(`\n${failed} 个关卡未通过`)
  process.exit(1)
}
console.log(`\n全部 ${files.length} 个关卡可解`)
