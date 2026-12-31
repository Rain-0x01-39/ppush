/**
 * 木箱图形（方案 A：经典斜撑木箱）。
 * 小尺寸下一眼看得出是箱子：外框 + 内嵌面板 + 对角 X 撑，三档木色。
 */
export default function CrateSvg() {
  return (
    <svg
      className="crate-svg"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="96" height="96" fill="var(--wood)" />
      <rect
        x="2"
        y="2"
        width="96"
        height="96"
        fill="none"
        stroke="var(--wood-edge)"
        strokeWidth="4"
      />
      <rect
        x="15"
        y="15"
        width="70"
        height="70"
        fill="var(--wood-light)"
        stroke="var(--wood-edge)"
        strokeWidth="3"
      />
      <path
        d="M15 15 L85 85 M85 15 L15 85"
        stroke="var(--wood-edge)"
        strokeWidth="7"
        strokeLinecap="square"
      />
    </svg>
  )
}
