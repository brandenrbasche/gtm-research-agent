// The icons the app uses, drawn as plain SVG so there's no icon package to
// install. All are 16px and take the color of the text around them.

const frame = {
  width: 16,
  height: 16,
  viewBox: "0 0 16 16",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

export function PlusIcon() {
  return (
    <svg {...frame}>
      <path d="M8 3v10M3 8h10" />
    </svg>
  );
}
