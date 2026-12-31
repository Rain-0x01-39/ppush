import { useRef } from 'react'
import type { ParsedLevel } from '../game'
import { PlusIcon, UploadIcon } from './Icons'

export interface LevelEntry {
  id: string
  level: ParsedLevel
  builtin: boolean
}

interface Props {
  avatar: string
  onAvatarFile: (file: File) => void
  levels: LevelEntry[]
  onOpen: (entry: LevelEntry) => void
  onImportClick: () => void
  onNewLevel: () => void
}

export default function Home({ avatar, onAvatarFile, levels, onOpen, onImportClick, onNewLevel }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)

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
          <p>推箱子小游戏，也可以把图片拖进来换头像</p>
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
          <button key={entry.id} className="level-card" onClick={() => onOpen(entry)}>
            <div className="name">{entry.level.name}</div>
            <div className="meta">
              <span className="num">
                {entry.level.cols}×{entry.level.rows}
              </span>
              <span className="num">{entry.level.boxes.length} 个箱子</span>
              {!entry.builtin && <span>导入</span>}
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
