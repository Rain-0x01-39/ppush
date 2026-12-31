// 关卡与游戏核心类型。UI 层只依赖这里，不碰解析与规则实现。

export interface LevelData {
  name: string
  author: string
  /** 行列数，如 "3x2" */
  size: string
  /** 每行一个字符串：' '墙 '.'可达 '%'玩家 '#'箱子 'x'目标 */
  map: string[]
}

export interface Pos {
  r: number
  c: number
}

export interface ParsedLevel {
  name: string
  author: string
  rows: number
  cols: number
  /** true = 墙 */
  walls: boolean[][]
  /** true = 可站立区域（含目标与出生点） */
  floor: boolean[][]
  goals: boolean[][]
  player: Pos
  boxes: Pos[]
}

export type Direction = 'up' | 'down' | 'left' | 'right'

export interface GameState {
  level: ParsedLevel
  player: Pos
  boxes: Pos[]
  moves: number
  pushes: number
  won: boolean
  /** 最近一次移动是否成功（用于决定动画方向） */
  lastDir: Direction | null
}

export interface ParseResult {
  ok: boolean
  level?: ParsedLevel
  error?: string
}

/** 导入失败时的可读错误，带行号信息更好排查 */
export type ImportError = string
