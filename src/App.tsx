import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createGame, move, parseLevel } from './game'
import type { Direction, GameState, ParsedLevel } from './game'
import Home, { type LevelEntry } from './ui/Home'
import Play from './ui/Play'
import Editor, { emptyEditorMap } from './ui/Editor'

const AVATAR_KEY = 'ppush.avatar'
const DEFAULT_AVATAR = '/avatar.jpg'

const rawLevels = import.meta.glob('/levels/*.yaml', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

function loadBuiltinLevels(): LevelEntry[] {
  return Object.keys(rawLevels)
    .sort()
    .flatMap((path) => {
      const res = parseLevel(rawLevels[path])
      if (!res.ok || !res.level) return []
      return [{ id: path, level: res.level, builtin: true }]
    })
}

type Screen = 'home' | 'play' | 'editor'
type ReturnTo = 'home' | 'editor'

export default function App() {
  const builtin = useMemo(loadBuiltinLevels, [])
  const [imported, setImported] = useState<LevelEntry[]>([])
  const entries = useMemo(() => [...builtin, ...imported], [builtin, imported])

  const [screen, setScreen] = useState<Screen>('home')
  const [game, setGame] = useState<GameState | null>(null)
  const [roundKey, setRoundKey] = useState(0)
  const [returnTo, setReturnTo] = useState<ReturnTo>('home')
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  // 编辑器状态提在 App 里，试玩再返回内容不丢
  const [editorCells, setEditorCells] = useState<string[][]>(() => emptyEditorMap())
  const [editorName, setEditorName] = useState('未命名关卡')
  const [editorAuthor, setEditorAuthor] = useState('')

  const [avatar, setAvatar] = useState<string>(() => {
    try {
      return localStorage.getItem(AVATAR_KEY) || DEFAULT_AVATAR
    } catch {
      return DEFAULT_AVATAR
    }
  })

  const importInput = useRef<HTMLInputElement>(null)

  const applyAvatar = useCallback((file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      const url = String(reader.result)
      setAvatar(url)
      try {
        localStorage.setItem(AVATAR_KEY, url)
      } catch {
        /* 超过配额时仅本次生效 */
      }
      setNotice('头像已更换')
      setError(null)
    }
    reader.readAsDataURL(file)
  }, [])

  const openLevel = useCallback((level: ParsedLevel, from: ReturnTo = 'home') => {
    setGame(createGame(level))
    setRoundKey((k) => k + 1)
    setReturnTo(from)
    setScreen('play')
    setError(null)
  }, [])

  const handleFile = useCallback(
    (file: File) => {
      if (file.type.startsWith('image/')) {
        applyAvatar(file)
        return
      }
      const reader = new FileReader()
      reader.onload = () => {
        const text = String(reader.result)
        const res = parseLevel(text)
        if (!res.ok || !res.level) {
          setError(res.error ?? '关卡解析失败')
          return
        }
        const level = res.level
        setImported((prev) => [
          ...prev.filter((e) => e.level.name !== level.name),
          { id: `imported-${Date.now()}`, level, builtin: false },
        ])
        openLevel(level)
      }
      reader.readAsText(file)
    },
    [applyAvatar, openLevel],
  )

  useEffect(() => {
    let depth = 0
    const onEnter = (e: DragEvent) => {
      e.preventDefault()
      if (e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files')) {
        depth++
        setDragging(true)
      }
    }
    const onOver = (e: DragEvent) => {
      e.preventDefault()
    }
    const onLeave = () => {
      depth = Math.max(0, depth - 1)
      if (depth === 0) setDragging(false)
    }
    const onDrop = (e: DragEvent) => {
      e.preventDefault()
      depth = 0
      setDragging(false)
      const files = e.dataTransfer?.files
      if (!files || files.length === 0) return
      for (const file of Array.from(files)) handleFile(file)
    }
    window.addEventListener('dragenter', onEnter)
    window.addEventListener('dragover', onOver)
    window.addEventListener('dragleave', onLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragenter', onEnter)
      window.removeEventListener('dragover', onOver)
      window.removeEventListener('dragleave', onLeave)
      window.removeEventListener('drop', onDrop)
    }
  }, [handleFile])

  const onMove = useCallback((dir: Direction) => {
    setGame((prev) => (prev ? move(prev, dir) : prev))
  }, [])

  const onReset = useCallback(() => {
    setGame((prev) => (prev ? createGame(prev.level) : prev))
    setRoundKey((k) => k + 1)
  }, [])

  const backHome = useCallback(() => {
    setScreen('home')
    setGame(null)
  }, [])

  const backFromPlay = useCallback(() => {
    setGame(null)
    setScreen(returnTo === 'editor' ? 'editor' : 'home')
  }, [returnTo])

  return (
    <div className="app">
      <div className="shell">
        {screen === 'home' && (
          <Home
            avatar={avatar}
            onAvatarFile={applyAvatar}
            levels={entries}
            onOpen={(entry) => openLevel(entry.level)}
            onImportClick={() => importInput.current?.click()}
            onNewLevel={() => {
              setEditorCells(emptyEditorMap())
              setEditorName('未命名关卡')
              setEditorAuthor('')
              setError(null)
              setScreen('editor')
            }}
          />
        )}

        {screen === 'play' && game && (
          <Play
            state={game}
            avatar={avatar}
            onMove={onMove}
            onReset={onReset}
            onBack={backFromPlay}
            roundKey={roundKey}
            backLabel={returnTo === 'editor' ? '返回编辑器' : '返回列表'}
          />
        )}

        {screen === 'editor' && (
          <Editor
            cells={editorCells}
            onCells={setEditorCells}
            name={editorName}
            onName={setEditorName}
            author={editorAuthor}
            onAuthor={setEditorAuthor}
            onBack={backHome}
            onPlaytest={(level) => openLevel(level, 'editor')}
          />
        )}

        {error && (
          <div className="banner banner-error">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)}>
              知道了
            </button>
          </div>
        )}
        {notice && screen === 'home' && (
          <div className="banner banner-info">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)}>
              知道了
            </button>
          </div>
        )}
      </div>

      <input
        ref={importInput}
        type="file"
        accept=".yaml,.yml,text/yaml,text/plain"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) handleFile(f)
          e.target.value = ''
        }}
      />

      {dragging && (
        <div className="drop-veil">
          <div className="box">松手导入 YAML 关卡或更换头像</div>
        </div>
      )}
    </div>
  )
}
