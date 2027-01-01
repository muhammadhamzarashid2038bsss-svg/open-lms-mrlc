import { productName, productNameMrlc } from "@/lib/product";
import { cx } from "./tones";

/** Shown on paper report cards; reused on screen only where a plate class is not used. */
export const MRLC_LOGO_SRC = "/mrlc-logo.png";
export const MRLC_LOGO_ALT = "MRLC logo";

const SIZES = {
  gate: { width: 120, height: 150, box: "h-[7.5rem] w-[6rem]" },
  shell: { width: 48, height: 60, box: "h-[3.75rem] w-[3rem]" },
  compact: { width: 40, height: 50, box: "h-[2.5rem] w-8" },
} as const;

export type MrlcLogoSize = keyof typeof SIZES;

export type MrlcLogoSurface = "gate" | "shell";

/// Gate: no frame so the mark sits on the card. Shell: no plate; nav chrome uses --mrlc-nav-surface.
export function MrlcLogo({
  size = "shell",
  surface = "shell",
  className,
}: {
  size?: MrlcLogoSize;
  surface?: MrlcLogoSurface;
  className?: string;
}) {
  const spec = SIZES[size];
  const surfaceClass = surface === "gate" ? "mrlc-logo-gate" : "mrlc-logo-shell";
  return (
    <span className={cx("inline-flex shrink-0 items-center justify-center", surfaceClass, spec.box, className)}>
      <img
        src={MRLC_LOGO_SRC}
        alt={MRLC_LOGO_ALT}
        width={spec.width}
        height={spec.height}
        className="block h-full w-full object-contain"
        decoding="async"
      />
    </span>
  );
}

export function MrlcShellBrand({ variant }: { variant: "sidebar" | "drawer" | "bar" }) {
  if (variant === "bar") {
    return (
      <div className="flex min-w-0 flex-1 items-center gap-2 lg:hidden">
        <MrlcLogo size="compact" surface="shell" />
        <p className="sr-only">{productNameMrlc}</p>
        <p className="hidden min-w-0 truncate text-sm font-semibold leading-tight text-ink sm:block">{productName}</p>
      </div>
    );
  }
  return (
    <div className={cx("flex min-w-0 shrink-0 items-center gap-2.5", variant === "drawer" ? "px-4 pb-2" : "px-3 pb-3")}>
      <MrlcLogo size="shell" surface="shell" />
      <div className="min-w-0">
        <p className="break-words text-sm font-semibold leading-snug text-balance text-ink">{productName}</p>
      </div>
    </div>
  );
}