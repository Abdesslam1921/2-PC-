import type { SVGProps } from "react";

type IconProps = Omit<SVGProps<SVGSVGElement>, "viewBox" | "fill">;

function RuneSvg({ children, className = "size-5", ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {children}
    </svg>
  );
}

/** Inline outline icons inspired by Rune Icons (Apache 2.0 — see docs/credits.md). */
export function RuneSearchIcon(props: IconProps) {
  return (
    <RuneSvg {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </RuneSvg>
  );
}

export function RuneBagIcon(props: IconProps) {
  return (
    <RuneSvg {...props}>
      <path d="M6 8h12l1 12H5L6 8Z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </RuneSvg>
  );
}

export function RuneMenuIcon(props: IconProps) {
  return (
    <RuneSvg {...props}>
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h16" />
    </RuneSvg>
  );
}

export function RuneArrowLeftIcon(props: IconProps) {
  return (
    <RuneSvg {...props}>
      <path d="M19 12H5" />
      <path d="m11 18-6-6 6-6" />
    </RuneSvg>
  );
}

export function RuneArrowRightIcon(props: IconProps) {
  return (
    <RuneSvg {...props}>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </RuneSvg>
  );
}

export function RuneChevronLeftIcon(props: IconProps) {
  return (
    <RuneSvg {...props}>
      <path d="m15 18-6-6 6-6" />
    </RuneSvg>
  );
}

export function RuneChevronRightIcon(props: IconProps) {
  return (
    <RuneSvg {...props}>
      <path d="m9 18 6-6-6-6" />
    </RuneSvg>
  );
}

export function RuneXIcon(props: IconProps) {
  return (
    <RuneSvg {...props}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </RuneSvg>
  );
}

export function RunePhoneIcon(props: IconProps) {
  return (
    <RuneSvg {...props}>
      <path d="M6.5 4h3l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5L16 13l4 1.5v3a2 2 0 0 1-2.2 2A15.5 15.5 0 0 1 4.5 6.2 2 2 0 0 1 6.5 4Z" />
    </RuneSvg>
  );
}

export function RuneMailIcon(props: IconProps) {
  return (
    <RuneSvg {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m4 7 8 6 8-6" />
    </RuneSvg>
  );
}

export function RuneCheckIcon(props: IconProps) {
  return (
    <RuneSvg {...props}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </RuneSvg>
  );
}
