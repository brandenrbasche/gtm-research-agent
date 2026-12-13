// The app's one button. Also exports its styles, for links that should look
// like buttons (a <Link> can't be a <button>).

import { Spinner } from "./spinner";

type Variant = "primary" | "secondary" | "ghost";

const base =
  "inline-flex h-8 shrink-0 items-center justify-center gap-2 rounded-control px-3 text-body font-medium " +
  "transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50";

const variants: Record<Variant, string> = {
  primary: "bg-ink text-page hover:bg-ink/85", // the one main action on a screen
  secondary: "border border-line bg-raised text-ink hover:border-line-strong",
  ghost: "text-ink-soft hover:bg-raised hover:text-ink",
};

export function buttonStyles(variant: Variant = "primary") {
  return `${base} ${variants[variant]}`;
}

type ButtonProps = React.ComponentProps<"button"> & {
  variant?: Variant;
  loading?: boolean; // shows a spinner and blocks clicks while work is in flight
};

export function Button({ variant = "primary", loading = false, disabled, children, ...props }: ButtonProps) {
  return (
    <button type="button" {...props} disabled={disabled || loading} className={buttonStyles(variant)}>
      {loading && <Spinner />}
      {children}
    </button>
  );
}
