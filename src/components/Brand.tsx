import type { ComponentChildren } from "preact";

export function PixelMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      class="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 128 128"
      aria-hidden="true"
    >
      <rect x="16" y="16" width="96" height="96" rx="22" fill="#2563eb" />
      <path fill="#dbeafe" d="M38 36h36v14H52v14h22v14H52v24H38z" />
      <path
        fill="#fff"
        d="M52 36h24c12 0 22 9 22 21s-10 21-22 21h-2V64h2c4 0 8-3 8-7s-4-7-8-7H52z"
      />
      <rect x="84" y="36" width="14" height="14" fill="#67e8f9" />
    </svg>
  );
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div class="brand-lockup">
      <PixelMark size={compact ? 26 : 28} />
      <span class="brand-name">PixelParity</span>
    </div>
  );
}

export type IconName =
  | "refresh"
  | "settings"
  | "back"
  | "copy"
  | "check"
  | "panel"
  | "baseline"
  | "download"
  | "plus"
  | "trash"
  | "edit"
  | "grid"
  | "camera"
  | "inspect"
  | "profiles"
  | "close"
  | "target"
  | "overflow"
  | "sun"
  | "moon";

export function Icon({ name }: { name: IconName }) {
  const paths: Record<IconName, ComponentChildren> = {
    refresh: <path d="M18 8a7 7 0 1 0 1 7h-2.1a5 5 0 1 1-.4-4.2L13 14h8V6z" />,
    settings: (
      <path d="M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6Zm9 4.6v-1.6l-2.2-.8a7 7 0 0 0-.7-1.7l1-2.1-1.2-1.2-2.1 1a7 7 0 0 0-1.7-.7L13.3 3h-1.6l-.8 2.3a7 7 0 0 0-1.7.7l-2.1-1-1.2 1.2 1 2.1a7 7 0 0 0-.7 1.7l-2.2.8v1.6l2.2.8a7 7 0 0 0 .7 1.7l-1 2.1 1.2 1.2 2.1-1a7 7 0 0 0 1.7.7l.8 2.3h1.6l.8-2.3a7 7 0 0 0 1.7-.7l2.1 1 1.2-1.2-1-2.1a7 7 0 0 0 .7-1.7z" />
    ),
    back: <path d="m14.7 5.3-1.4-1.4L5.2 12l8.1 8.1 1.4-1.4L9 13h10v-2H9z" />,
    copy: <path d="M8 8h11v12H8zM5 4h11v2H7v10H5z" />,
    check: <path d="m9.5 16.6-4.2-4.2 1.4-1.4 2.8 2.8 7.8-7.8 1.4 1.4z" />,
    panel: <path d="M3 4h18v16H3zm2 2v12h9V6zm11 0v12h3V6z" />,
    baseline: (
      <path d="M4 18h16v2H4zm1-3 4-5 3 3 4-7 3 9h-2l-1.5-4.5-3 5-3.3-3.1L7.5 15z" />
    ),
    download: <path d="M11 4h2v9l3-3 1.4 1.4L12 16.8l-5.4-5.4L8 10l3 3zM5 19h14v2H5z" />,
    plus: <path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z" />,
    trash: <path d="M8 7h8l-.7 13H8.7zM6 4h4l1-1h2l1 1h4v2H6z" />,
    edit: (
      <path d="m5 16.2-.8 3.6 3.6-.8L18.5 8.3l-2.8-2.8zM17.1 4.1l1.4-1.4 2.8 2.8-1.4 1.4z" />
    ),
    grid: <path d="M3 3h18v18H3zm2 2v5h5V5zm7 0v5h7V5zM5 12v7h5v-7zm7 0v7h7v-7z" />,
    camera: (
      <path d="M8 3h8l2 3h3v15H3V6h3zm1 2L7 8H5v11h14V8h-3l-2-3zm3 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />
    ),
    inspect: (
      <path d="M10 3a7 7 0 1 0 4.9 12l5 5 1.4-1.4-5-5A7 7 0 0 0 10 3zm0 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10z" />
    ),
    profiles: (
      <path d="M4 5h16v2H4zm0 6h16v2H4zm0 6h16v2H4zM7 3h2v6H7zm8 6h2v6h-2zm-6 6h2v6H9z" />
    ),
    close: (
      <path d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7 2.9 18.3 9.2 12 2.9 5.7 4.3 4.3l6.3 6.3 6.3-6.3z" />
    ),
    target: (
      <path d="M3 3h7v2H5v5H3zm11 0h7v7h-2V5h-5zM3 14h2v5h5v2H3zm16 0h2v7h-7v-2h5zM11 8h2v3h3v2h-3v3h-2v-3H8v-2h3z" />
    ),
    overflow: (
      <path d="M3 5h2v14H3zm12 0h2v4h-2zm0 10h2v4h-2zm-2-4H7v2h6v3l4-4-4-4zm6-6h2v14h-2z" />
    ),
    sun: (
      <path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm-1-5h2v3h-2zm0 17h2v3h-2zM2 11h3v2H2zm17 0h3v2h-3zM4.9 6.3l1.4-1.4 2.1 2.1-1.4 1.4zm10.7 10.7 1.4-1.4 2.1 2.1-1.4 1.4zm2.1-12.1 1.4 1.4-2.1 2.1-1.4-1.4zM6.3 19.1l-1.4-1.4 2.1-2.1 1.4 1.4z" />
    ),
    moon: <path d="M12.4 3a9 9 0 1 0 8.6 11.7A7 7 0 0 1 12.4 3z" />,
  };
  return (
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}
