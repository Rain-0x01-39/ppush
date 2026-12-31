import { useEffect, useRef, useState } from 'react'
import type { GameState, Direction } from '../game'
import Board from './Board'
import { BackIcon, ResetIcon } from './Icons'

interface Props {
  state: GameState
  avatar: string
  onMove: (dir: Direction) => void
  onReset: () => void
  onBack: () => void
  roundKey: number
  backLabel?: string
}

const KEYMAP: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
  W: 'up',
  S: 'down',
  A: 'left',
  D: 'right',
}

export default function Play({ state, avatar, onMove, onReset, onBack, roundKey, backLabel = '返回列表' }: Props) {
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const [showHint] = useState(() => {
    try {
      return localStorage.getItem('ppush.hint.play') !== '1'
    } catch {
      return true
    }
  })

  useEffect(() => {
    if (!showHint) return
    try {
      localStorage.setItem('ppush.hint.play', '1')
    } catch {
      /* 存不了就当每次首次 */
    }
  }, [showHint])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const dir = KEYMAP[e.key]
      if (!dir) return
      e.preventDefault()
      onMove(dir)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onMove])

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0]
    touchStart.current = { x: t.clientX, y: t.clientY }
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStart.current
    touchStart.current = null
    if (!start) return
    const t = e.changedTouches[0]
    const dx = t.clientX - start.x
    const dy = t.clientY - start.y
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return
    if (Math.abs(dx) > Math.abs(dy)) onMove(dx > 0 ? 'right' : 'left')
    else onMove(dy > 0 ? 'down' : 'up')
  }

  return (
    <div>
      <div className="play-head">
        <button className="btn btn-ghost" onClick={onBack} aria-label="返回关卡列表">
          <BackIcon />
        </button>
        <div className="play-title">
          <h1>{state.level.name}</h1>
          <p>
            {state.level.cols}×{state.level.rows} · {state.level.author}
          </p>
        </div>
        <div className="stats">
          <div className="stat">
            <span className="k">步数</span>
            <span className="v num">{state.moves}</span>
          </div>
          <div className="stat">
            <span className="k">推动</span>
            <span className="v num">{state.pushes}</span>
          </div>
        </div>
      </div>

      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        style={{ touchAction: 'none' }}
      >
        <Board key={roundKey} state={state} avatar={avatar} />
      </div>

      {state.won && (
        <div className="win-bar">
          <span>过关</span>
          <span className="win-meta num">
            共 {state.moves} 步，推动 {state.pushes} 次
          </span>
          <button className="btn btn-primary" onClick={onBack}>
            {backLabel}
          </button>
        </div>
      )}

      <div className="controls">
        <button className="btn btn-secondary" onClick={onReset}>
          <ResetIcon />
          重置本关
        </button>
      </div>
      {showHint && (
        <p className="hint">方向键或 WASD 移动，触屏可滑动</p>
      )}
    </div>
  )
}
