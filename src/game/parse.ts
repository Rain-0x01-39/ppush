import { parseDocument } from 'yaml'
import type { ParsedLevel, ParseResult, Pos } from './types'

const MAX_COLS = 64
const MAX_ROWS = 64
const MAX_CELLS = 4096
const MAX_ALIASES = 20
const ALLOWED = new Set([' ', '.', '%', '#', 'x'])

function fail(error: string): ParseResult {
  return { ok: false, error }
}

/**
 * 安全解析 YAML 关卡文本。
 * 不执行任何自定义标签，限制别名展开量，所有限制都在解析前 / 解析中兜住。
 */
export function parseLevel(text: string): ParseResult {
  if (typeof text !== 'string') return fail('关卡内容为空')
  if (text.length > 64 * 1024) return fail('文件过大（上限 64 KB）')

  // 预检：别名引用过多直接拒绝，防 YAML 炸弹
  const aliasCount = (text.match(/\*[A-Za-z0-9_-]+/g) || []).length
  if (aliasCount > MAX_ALIASES) return fail('YAML 别名引用过多，拒绝解析')

  let doc
  try {
    doc = parseDocument(text, {
      uniqueKeys: true,
      customTags: [],
    })
  } catch (e) {
    return fail(`YAML 解析失败：${e instanceof Error ? e.message : String(e)}`)
  }

  if (doc.errors && doc.errors.length > 0) {
    const m = doc.errors[0].message.split('\n')[0]
    return fail(`YAML 语法错误：${m}`)
  }

  let data: unknown
  try {
    data = doc.toJS({ maxAliasCount: MAX_ALIASES })
  } catch (e) {
    return fail(`YAML 解析失败：${e instanceof Error ? e.message : String(e)}`)
  }

  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return fail('关卡必须是 YAML 对象（name / author / size / map）')
  }
  const o = data as Record<string, unknown>

  const name = o.name
  const author = o.author
  const sizeRaw = o.size
  const mapRaw = o.map

  if (typeof name !== 'string' || name.trim() === '') return fail('缺少 name 字段或不是字符串')
  if (typeof author !== 'string' || author.trim() === '') return fail('缺少 author 字段或不是字符串')
  if (typeof sizeRaw !== 'string') return fail('缺少 size 字段，格式形如 "3x2"')

  const m = /^\s*(\d+)\s*[xX×]\s*(\d+)\s*$/.exec(sizeRaw)
  if (!m) return fail(`size 格式不对："${sizeRaw}"，应形如 "3x2"（列x行）`)

  const cols = Number(m[1])
  const rows = Number(m[2])
  if (cols < 1 || rows < 1) return fail('size 的列数和行数必须大于 0')
  if (cols > MAX_COLS || rows > MAX_ROWS) return fail(`地图过大（单边上限 ${MAX_COLS}）`)
  if (cols * rows > MAX_CELLS) return fail(`地图格子总数超过 ${MAX_CELLS}`)

  if (!Array.isArray(mapRaw)) return fail('map 必须是字符串数组')
  if (mapRaw.length !== rows) {
    return fail(`map 有 ${mapRaw.length} 行，但 size 声明了 ${rows} 行`)
  }

  const lines: string[] = []
  for (let r = 0; r < mapRaw.length; r++) {
    const line = mapRaw[r]
    if (typeof line !== 'string') return fail(`map 第 ${r + 1} 行不是字符串`)
    if (line.length !== cols) {
      return fail(`map 第 ${r + 1} 行有 ${line.length} 个字符，但 size 声明了 ${cols} 列`)
    }
    lines.push(line)
  }

  // 逐格解析：不做任何 trim，行首空格就是墙
  const walls: boolean[][] = []
  const floor: boolean[][] = []
  const goals: boolean[][] = []
  let player: Pos | null = null
  const boxes: Pos[] = []
  let goalCount = 0

  for (let r = 0; r < rows; r++) {
    const wallRow: boolean[] = []
    const floorRow: boolean[] = []
    const goalRow: boolean[] = []
    const line = lines[r]
    for (let c = 0; c < cols; c++) {
      const ch = line[c]
      if (!ALLOWED.has(ch)) {
        return fail(`map 第 ${r + 1} 行第 ${c + 1} 列出现非法字符 "${ch}"，只允许 空格 . % # x`)
      }
      const isWall = ch === ' '
      wallRow.push(isWall)
      floorRow.push(!isWall)
      goalRow.push(ch === 'x')
      if (ch === '%') {
        if (player) return fail('玩家出生点只能有 1 个，现在出现了多个')
        player = { r, c }
      } else if (ch === '#') {
        boxes.push({ r, c })
      } else if (ch === 'x') {
        goalCount++
      }
    }
    walls.push(wallRow)
    floor.push(floorRow)
    goals.push(goalRow)
  }

  if (!player) return fail('缺少玩家出生点（% 字符）')
  if (boxes.length === 0) return fail('至少要有一个箱子（# 字符）')
  if (goalCount < boxes.length) {
    return fail(`目标数（${goalCount}）不能少于箱子数（${boxes.length}）`)
  }

  // 箱子初始位不能全在目标上
  const onGoal = boxes.filter((b) => goals[b.r][b.c]).length
  if (onGoal === boxes.length) return fail('箱子初始位置不能全部已经在目标上')

  // 连通性：从玩家出发，所有可达格子必须覆盖全部非墙格
  let floorCount = 0
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (!walls[r][c]) floorCount++

  const seen = Array.from({ length: rows }, () => new Array<boolean>(cols).fill(false))
  const queue: Pos[] = [player]
  seen[player.r][player.c] = true
  let reached = 0
  while (queue.length) {
    const cur = queue.shift()!
    reached++
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]
    for (const [dr, dc] of dirs) {
      const nr = cur.r + dr
      const nc = cur.c + dc
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue
      if (walls[nr][nc] || seen[nr][nc]) continue
      seen[nr][nc] = true
      queue.push({ r: nr, c: nc })
    }
  }
  if (reached !== floorCount) {
    return fail('地图区域不连通，有走不到的格子')
  }

  // 箱子不能卡在没有任何 floors 的地方（已被连通性覆盖），目标格必须可达（同上）

  const level: ParsedLevel = {
    name: name.trim(),
    author: author.trim(),
    rows,
    cols,
    walls,
    floor,
    goals,
    player,
    boxes,
  }
  return { ok: true, level }
}
