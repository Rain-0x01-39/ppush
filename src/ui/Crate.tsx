/**
 * 木箱图形：方角木色矩形 + 方角井字形框架（两条竖、两条横，出头）。
 * 放在容器里拉满即可。
 */
export default function CrateSvg() {
  return (
    <svg
      className="crate-svg"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect x="0" y="0" width="100" height="100" fill="var(--wood)" />
      <rect
        x="15"
        y="15"
        width="70"
        height="70"
        fill="none"
        stroke="var(--wood-edge)"
        strokeWidth="3.5"
      />
      <rect x="31" y="6" width="11" height="88" rx="1.5" fill="var(--wood-edge)" />
      <rect x="58" y="6" width="11" height="88" rx="1.5" fill="var(--wood-edge)" />
      <rect x="6" y="31" width="88" height="11" rx="1.5" fill="var(--wood-edge)" />
      <rect x="6" y="58" width="88" height="11" rx="1.5" fill="var(--wood-edge)" />
    </svg>
  )
}
