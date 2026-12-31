import { useEffect, useRef, useState } from 'react'
import type { ParsedLevel } from '../game'
import { PlusIcon, UploadIcon } from './Icons'

export interface LevelEntry {
  id: string
  level: ParsedLevel
  builtin: boolean
  tag?: string
}

interface Props {
  avatar: string
  onAvatarFile: (file: File) => void
  levels: LevelEntry[]
  onOpen: (entry: LevelEntry) => void
  onImportClick: () => void
  onNewLevel: () => void
  onEdit: (entry: LevelEntry) => void
  onDelete: (entry: LevelEntry) => void
}

export default function Home({ avatar, onAvatarFile, levels, onOpen, onImportClick, onNewLevel, onEdit, onDelete }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [menu, setMenu] = useState<{ entry: LevelEntry; x: number; y: number } | null>(null)
  const pressTimer = useRef<number | null>(null)
  const longPressed = useRef(false)

  const clearPressTimer = () => {
    if (pressTimer.current !== null) {
      window.clearTimeout(pressTimer.current)
      pressTimer.current = null
    }
  }

  const openMenu = (entry: LevelEntry, x: number, y: number) => {
    const w = 132
    const h = 96
    setMenu({
      entry,
      x: Math.min(x, window.innerWidth - w - 8),
      y: Math.min(y, window.innerHeight - h - 8),
    })
  }

  useEffect(() => {
    if (!menu) return
    const close = (e: PointerEvent) => {
      if (e.target instanceof Element && e.target.closest('.ctx-menu')) return
      setMenu(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(null)
    }
    const onScroll = () => setMenu(null)
    window.addEventListener('pointerdown', close)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('keydown', onKey)
    }
  }, [menu])

  return (
    <div>
      <section className="hero">
        <button
          type="button"
          className="avatar-btn"
          onClick={() => fileRef.current?.click()}
          title="更换头像"
        >
          <img className="avatar-circle" src={avatar} alt="头像" draggable={false} />
          <span className="avatar-hint">更换</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) onAvatarFile(f)
            e.target.value = ''
          }}
        />

        <div className="hero-text">
          <h1>ppush</h1>
        </div>

        <div className="hero-actions">
          <button className="btn btn-primary" onClick={onImportClick}>
            <UploadIcon />
            导入关卡
          </button>
          <button className="btn btn-secondary" onClick={onNewLevel}>
            <PlusIcon />
            新建关卡
          </button>
        </div>
      </section>

      <div className="section-head">
        <h2>关卡</h2>
        <span className="num">{levels.length} 关</span>
      </div>

      <div className="level-grid">
        {levels.map((entry) => (
          <button
            key={entry.id}
            className="level-card"
            onClick={() => onOpen(entry)}
            onContextMenu={(e) => {
              if (entry.tag !== '自建') return
              e.preventDefault()
              openMenu(entry, e.clientX, e.clientY)
            }}
            onPointerDown={(e) => {
              if (entry.tag !== '自建' || e.pointerType === 'mouse') return
              const { clientX, clientY } = e
              pressTimer.current = window.setTimeout(() => {
                openMenu(entry, clientX, clientY)
                longPressed.current = true
              }, 500)
            }}
            onPointerUp={() => clearPressTimer()}
            onPointerLeave={() => clearPressTimer()}
            onPointerCancel={() => clearPressTimer()}
            onPointerMove={() => clearPressTimer()}
            onClickCapture={(e) => {
              if (longPressed.current) {
                e.preventDefault()
                e.stopPropagation()
                longPressed.current = false
              }
            }}
          >
            <div className="name">{entry.level.name}</div>
            <div className="meta">
              <span className="num">
                {entry.level.cols}×{entry.level.rows}
              </span>
              <span className="num">{entry.level.boxes.length} 个箱子</span>
              {!entry.builtin && <span>{entry.tag ?? '导入'}</span>}
            </div>
          </button>
        ))}
      </div>

      {menu && (
        <div
          className="ctx-menu"
          role="menu"
          style={{ left: menu.x, top: menu.y }}
        >
          <button
            type="button"
            role="menuitem"
            className="ctx-item"
            onClick={() => {
              const entry = menu.entry
              setMenu(null)
              onEdit(entry)
            }}
          >
            编辑
          </button>
          <button
            type="button"
            role="menuitem"
            className="ctx-item ctx-danger"
            onClick={() => {
              const entry = menu.entry
              setMenu(null)
              onDelete(entry)
            }}
          >
            删除
          </button>
        </div>
      )}
    </div>
  )
}
