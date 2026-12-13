// The icons the app uses, drawn as plain SVG so there's no icon package to
// install. They take the color of the text around them, and default to 16px;
// pass a size class to change that, e.g. <CheckIcon className="size-3" />.

function Svg({ className = "size-4", children }: { className?: string; children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={`shrink-0 ${className}`}
    >
      {children}
    </svg>
  );
}

type IconProps = { className?: string };

export function PlusIcon(props: IconProps) {
  return <Svg {...props}><path d="M8 3v10M3 8h10" /></Svg>;
}

export function CheckIcon(props: IconProps) {
  return <Svg {...props}><path d="M3.5 8.5l3 3 6-7" /></Svg>;
}

export function XIcon(props: IconProps) {
  return <Svg {...props}><path d="M4 4l8 8M12 4l-8 8" /></Svg>;
}

export function ChevronRightIcon(props: IconProps) {
  return <Svg {...props}><path d="M6 4l4 4-4 4" /></Svg>;
}

export function ArrowUpRightIcon(props: IconProps) {
  return <Svg {...props}><path d="M5 11l6-6M6 5h5v5" /></Svg>;
}
