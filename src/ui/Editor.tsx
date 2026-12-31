import { useEffect, useMemo, useRef, useState } from 'react'
import { stringify } from 'yaml'
import { parseLevel } from '../game'
import type { ParsedLevel } from '../game'
import { BackIcon } from './Icons'
import CrateSvg from './Crate'

interface Props {
  cells: string[][]
  onCells: (next: string[][]) => void
  name: string
  onName: (v: string) => void
  author: string
  onAuthor: (v: string) => void
  onBack: () => void
  onSave: (yamlText: string) => void
  onPlaytest: (level: ParsedLevel) => void
}

type Tool = ' ' | '.' | 'x' | '#' | '%'

const TOOLS: { id: Tool; label: string; color: string }[] = [
  { id: ' ', label: '墙', color: 'var(--tile-wall)' },
  { id: '.', label: '地板', color: 'var(--tile-floor)' },
  { id: 'x', label: '目标', color: 'var(--tile-goal)' },
  { id: '#', label: '箱子', color: 'var(--wood)' },
  { id: '%', label: '玩家', color: '#e7d7b4' },
]

const DEFAULT_ROWS = 7
const DEFAULT_COLS = 9
const MIN_SIZE = 3
const MAX_SIZE = 24

/** 调整地图尺寸：保留左上角内容，扩容时把旧外框那圈墙放开，新外框补墙 */
export function resizeMap(cells: string[][], rows: number, cols: number): string[][] {
  const oldR = cells.length
  const oldC = cells[0].length
  const next: string[][] = []
  for (let r = 0; r < rows; r++) {
    const line: string[] = []
    for (let c = 0; c < cols; c++) {
      const onBorder = r === 0 || c === 0 || r === rows - 1 || c === cols - 1
      if (r < oldR && c < oldC) {
        let ch = cells[r][c]
        const wasBorder = r === 0 || c === 0 || r === oldR - 1 || c === oldC - 1
        if (!onBorder && wasBorder && ch === ' ') ch = '.'
        line.push(ch)
      } else {
        line.push(onBorder ? ' ' : '.')
      }
    }
    next.push(line)
  }
  return next
}

export function emptyEditorMap(): string[][] {
  const rows: string[][] = []
  for (let r = 0; r < DEFAULT_ROWS; r++) {
    const line: string[] = []
    for (let c = 0; c < DEFAULT_COLS; c++) {
      const edge = r === 0 || c === 0 || r === DEFAULT_ROWS - 1 || c === DEFAULT_COLS - 1
      line.push(edge ? ' ' : '.')
    }
    rows.push(line)
  }
  rows[3][4] = '%'
  rows[3][5] = '#'
  rows[2][5] = 'x'
  return rows
}

function toYaml(cells: string[][], name: string, author: string): string {
  const rows = cells.length
  const cols = cells[0].length
  return stringify({
    name: name.trim() || '未命名关卡',
    author: author.trim() || '匿名',
    size: `${cols}x${rows}`,
    map: cells.map((line) => line.join('')),
  })
}

export default function Editor({
  cells,
  onCells,
  name,
  onName,
  author,
  onAuthor,
  onBack,
  onSave,
  onPlaytest,
}: Props) {
  const [tool, setTool] = useState<Tool>('#')
  const [copied, setCopied] = useState(false)
  const painting = useRef(false)
  const [showHint] = useState(() => {
    try {
      return localStorage.getItem('ppush.hint.editor') !== '1'
    } catch {
      return true
    }
  })

  useEffect(() => {
    if (!showHint) return
    try {
      localStorage.setItem('ppush.hint.editor', '1')
    } catch {
      /* 存不了就当每次首次 */
    }
  }, [showHint])

  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 1600)
    return () => clearTimeout(t)
  }, [copied])

  const rows = cells.length
  const cols = cells[0].length

  const boxes = useMemo(() => {
    let n = 0
    for (const line of cells) for (const ch of line) if (ch === '#') n++
    return n
  }, [cells])

  const goals = useMemo(() => {
    let n = 0
    for (const line of cells) for (const ch of line) if (ch === 'x') n++
    return n
  }, [cells])

  const players = useMemo(() => {
    let n = 0
    for (const line of cells) for (const ch of line) if (ch === '%') n++
    return n
  }, [cells])

  const yamlText = useMemo(() => toYaml(cells, name, author), [cells, name, author])

  const parsed = useMemo(() => parseLevel(yamlText), [yamlText])
  const issues = useMemo(() => {
    const list: string[] = []
    if (players === 0) list.push('还没有玩家出生点')
    if (boxes === 0) list.push('至少放一个箱子')
    if (goals < boxes) list.push(`目标数（${goals}）少于箱子数（${boxes}）`)
    if (players > 1) list.push('玩家出生点只能有一个')
    if (list.length === 0 && !parsed.ok) list.push(parsed.error ?? '关卡还不能通过校验')
    return list
  }, [players, boxes, goals, parsed])

  const canUse = issues.length === 0 && parsed.ok && parsed.level

  const apply = (r: number, c: number) => {
    const next = cells.map((line) => [...line])
    if (tool === '%') {
      for (let i = 0; i < next.length; i++)
        for (let j = 0; j < next[i].length; j++) if (next[i][j] === '%') next[i][j] = '.'
    }
    next[r][c] = tool
    onCells(next)
  }

  const download = () => {
    if (!canUse) return
    const blob = new Blob([yamlText], { type: 'text/yaml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${(name.trim() || 'level').replace(/\s+/g, '-')}.yaml`
    a.click()
    URL.revokeObjectURL(url)
  }

  const copy = async () => {
    if (!canUse) return
    try {
      await navigator.clipboard.writeText(yamlText)
      setCopied(true)
    } catch {
      /* 复制失败时不提示 */
    }
  }

  return (
    <div>
      <div className="play-head">
        <button className="btn btn-ghost" onClick={onBack} aria-label="返回">
          <BackIcon />
        </button>
        <div className="play-title">
          <h1>关卡编辑器</h1>
          {showHint && <p>点选工具后点击或拖动涂格子</p>}
        </div>
        <div className="stats">
          <div className="stat">
            <span className="k">尺寸</span>
            <span className="v num">
              {cols}×{rows}
            </span>
          </div>
        </div>
      </div>

      <div className="editor-layout">
        <div className="editor-main">
          <div
            className="board"
            style={{
              display: 'inline-block',
              ['--cell' as string]: `${Math.max(16, Math.min(36, Math.floor(560 / cols)))}px`,
            }}
          >
            <div
              className="ed-grid"
              style={{ gridTemplateColumns: `repeat(${cols}, var(--cell))` }}
              onPointerDown={() => {
                painting.current = true
              }}
              onPointerUp={() => {
                painting.current = false
              }}
              onPointerLeave={() => {
                painting.current = false
              }}
            >
              {cells.map((line, r) =>
                line.map((ch, c) => (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    className={`ed-cell ${ch === ' ' ? 'wall' : 'floor'}`}
                    onPointerDown={(e) => {
                      e.preventDefault()
                      painting.current = true
                      apply(r, c)
                    }}
                    onPointerEnter={() => {
                      if (painting.current) apply(r, c)
                    }}
                    aria-label={`第 ${r + 1} 行第 ${c + 1} 列`}
                  >
                    {ch === 'x' && <span className="mark" />}
                    {ch === '#' && (
                      <span className="mini-crate">
                        <CrateSvg />
                      </span>
                    )}
                    {ch === '%' && <span className="mini-player" />}
                  </button>
                )),
              )}
            </div>
          </div>

          <div className="counts" style={{ marginTop: 'var(--s-2)' }}>
            <span>
              箱子 <b className="num">{boxes}</b>
            </span>
            <span>
              目标 <b className="num">{goals}</b>
            </span>
            <span>
              玩家 <b className="num">{players}</b>
            </span>
          </div>
        </div>

        <div className="editor-side">
          <div>
            <span className="field-label">尺寸</span>
            <div className="steppers">
              <div className="stepper">
                <span className="stepper-k">列</span>
                <button
                  type="button"
                  className="step-btn"
                  aria-label="减少一列"
                  disabled={cols <= MIN_SIZE}
                  onClick={() => onCells(resizeMap(cells, rows, cols - 1))}
                >
                  −
                </button>
                <span className="stepper-v num">{cols}</span>
                <button
                  type="button"
                  className="step-btn"
                  aria-label="增加一列"
                  disabled={cols >= MAX_SIZE}
                  onClick={() => onCells(resizeMap(cells, rows, cols + 1))}
                >
                  +
                </button>
              </div>
              <div className="stepper">
                <span className="stepper-k">行</span>
                <button
                  type="button"
                  className="step-btn"
                  aria-label="减少一行"
                  disabled={rows <= MIN_SIZE}
                  onClick={() => onCells(resizeMap(cells, rows - 1, cols))}
                >
                  −
                </button>
                <span className="stepper-v num">{rows}</span>
                <button
                  type="button"
                  className="step-btn"
                  aria-label="增加一行"
                  disabled={rows >= MAX_SIZE}
                  onClick={() => onCells(resizeMap(cells, rows + 1, cols))}
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="ed-name">
              关卡名
            </label>
            <input
              id="ed-name"
              className="text-input"
              value={name}
              onChange={(e) => onName(e.target.value)}
              maxLength={40}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="ed-author">
              作者
            </label>
            <input
              id="ed-author"
              className="text-input"
              value={author}
              onChange={(e) => onAuthor(e.target.value)}
              maxLength={40}
              placeholder="署个名"
            />
          </div>

          <div>
            <span className="field-label">工具</span>
            <div className="tools">
              {TOOLS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="tool"
                  aria-pressed={tool === t.id}
                  onClick={() => setTool(t.id)}
                >
                  <span className="swatch" style={{ background: t.color }} />
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {issues.length > 0 && (
            <ul className="issues">
              {issues.map((msg) => (
                <li key={msg}>{msg}</li>
              ))}
            </ul>
          )}

          <div className="side-actions">
            <button className="btn btn-primary" disabled={!canUse} onClick={() => onSave(yamlText)}>
              保存
            </button>
            <button
              className="btn btn-secondary"
              disabled={!canUse}
              onClick={() => parsed.ok && parsed.level && onPlaytest(parsed.level)}
            >
              试玩
            </button>
            <button className="btn btn-secondary" disabled={!canUse} onClick={download}>
              导出 YAML
            </button>
            <button className="btn btn-ghost" disabled={!canUse} onClick={copy}>
              {copied ? '已复制' : '复制 YAML'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
