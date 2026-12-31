import type { Direction, GameState, ParsedLevel, Pos } from './types'

const DELTA: Record<Direction, Pos> = {
  up: { r: -1, c: 0 },
  down: { r: 1, c: 0 },
  left: { r: 0, c: -1 },
  right: { r: 0, c: 1 },
}

function samePos(a: Pos, b: Pos): boolean {
  return a.r === b.r && a.c === b.c
}

function isWall(level: ParsedLevel, p: Pos): boolean {
  if (p.r < 0 || p.r >= level.rows || p.c < 0 || p.c >= level.cols) return true
  return level.walls[p.r][p.c]
}

export function isWon(state: GameState): boolean {
  return state.boxes.every((b) => state.level.goals[b.r][b.c])
}

export function createGame(level: ParsedLevel): GameState {
  const state: GameState = {
    level,
    player: { ...level.player },
    boxes: level.boxes.map((b) => ({ ...b })),
    moves: 0,
    pushes: 0,
    won: false,
    lastDir: null,
  }
  state.won = isWon(state)
  return state
}

/**
 * 纯函数：返回新状态，不改原状态。
 * 只推不拉。无效移动返回 lastDir=null 的新状态，位置不变。
 */
export function move(state: GameState, dir: Direction): GameState {
  if (state.won) return { ...state, lastDir: null }

  const d = DELTA[dir]
  const next: Pos = { r: state.player.r + d.r, c: state.player.c + d.c }

  if (isWall(state.level, next)) {
    return { ...state, lastDir: null }
  }

  const boxIdx = state.boxes.findIndex((b) => samePos(b, next))
  if (boxIdx === -1) {
    const s: GameState = {
      ...state,
      player: next,
      moves: state.moves + 1,
      lastDir: dir,
    }
    s.won = isWon(s)
    return s
  }

  const beyond: Pos = { r: next.r + d.r, c: next.c + d.c }
  if (isWall(state.level, beyond)) return { ...state, lastDir: null }
  if (state.boxes.some((b) => samePos(b, beyond))) return { ...state, lastDir: null }

  const boxes = state.boxes.map((b, i) => (i === boxIdx ? beyond : b))
  const s: GameState = {
    ...state,
    player: next,
    boxes,
    moves: state.moves + 1,
    pushes: state.pushes + 1,
    lastDir: dir,
  }
  s.won = isWon(s)
  return s
}
