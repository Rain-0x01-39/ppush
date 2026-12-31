import { useLayoutEffect, useRef, useState } from 'react'
import type { GameState } from '../game'
import CrateSvg from './Crate'

interface Props {
  state: GameState
  avatar: string
}

const GAP = 2

/**
 * 棋盘：底层格子用 CSS Grid 铺，角色与箱子用绝对定位 + transform 过渡，
 * 这样移动动画是真正的位移动画，而不是格子重绘。
 */
export default function Board({ state, avatar }: Props) {
  const { level, player, boxes } = state
  const boardRef = useRef<HTMLDivElement>(null)
  const [cell, setCell] = useState(40)

  useLayoutEffect(() => {
    const el = boardRef.current
    if (!el) return
    const host = el.parentElement
    if (!host) return
    const measure = () => {
      const usable = Math.min(host.clientWidth, 620) - 24
      const size = Math.floor((usable - (level.cols - 1) * GAP) / level.cols)
      setCell(Math.max(24, Math.min(64, size)))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(host)
    return () => ro.disconnect()
  }, [level.cols, level.rows])

  const pos = (r: number, c: number) => `translate(${c * (cell + GAP)}px, ${r * (cell + GAP)}px)`

  return (
    <div className="board-wrap">
      <div className="board" ref={boardRef} style={{ ['--cell' as string]: `${cell}px` }}>
        <div
          className="tiles"
          style={{
            gridTemplateColumns: `repeat(${level.cols}, var(--cell))`,
            gridTemplateRows: `repeat(${level.rows}, var(--cell))`,
          }}
        >
          {Array.from({ length: level.rows }).flatMap((_, r) =>
            Array.from({ length: level.cols }, (_, c) => {
              const wall = level.walls[r][c]
              const goal = !wall && level.goals[r][c]
              return (
                <div
                  key={`${r}-${c}`}
                  className={wall ? 'tile tile-wall' : goal ? 'tile tile-floor goal' : 'tile tile-floor'}
                />
              )
            }),
          )}
        </div>

        <div className="actors">
          {boxes.map((b, i) => (
            <div
              key={`box-${i}`}
              className={`actor actor-box${level.goals[b.r][b.c] ? ' on-goal' : ''}`}
              style={{ transform: pos(b.r, b.c) }}
            >
              <div className="crate">
                <CrateSvg />
              </div>
            </div>
          ))}
          <div className="actor actor-player" style={{ transform: pos(player.r, player.c), zIndex: 2 }}>
            <div className="face">
              <img src={avatar} alt="玩家头像" draggable={false} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
