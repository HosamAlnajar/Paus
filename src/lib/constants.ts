// Shared constants (safe for client and server).

export const STATUSES = ["green", "yellow", "red"] as const;
export type Status = (typeof STATUSES)[number];

export const THEMES = ["faces", "weather", "traffic"] as const;
export type Theme = (typeof THEMES)[number];

export const TASK_STATES = ["todo", "pending_approval", "approved"] as const;
export type TaskState = (typeof TASK_STATES)[number];

export const END_REASONS = ["manual", "repaired", "escalated", "auto_timeout"] as const;
export type EndReason = (typeof END_REASONS)[number];

/** Fixed avatar palette. Keys are stored in the DB; values are CSS colours. */
export const AVATAR_COLORS = {
  sky: { bg: "#cfe8fc", ring: "#6aaee8" },
  mint: { bg: "#cdeedd", ring: "#5fbf8f" },
  sun: { bg: "#fdf0bf", ring: "#e3bd3f" },
  peach: { bg: "#fddcc8", ring: "#ec956a" },
  lilac: { bg: "#e5dcf7", ring: "#9d84d6" },
  rose: { bg: "#f9d6e1", ring: "#d9789a" },
  sand: { bg: "#efe4d2", ring: "#b99b6b" },
  sea: { bg: "#c9ecec", ring: "#4fb0b0" },
} as const;
export type AvatarColor = keyof typeof AVATAR_COLORS;
export const AVATAR_COLOR_KEYS = Object.keys(AVATAR_COLORS) as [AvatarColor, ...AvatarColor[]];

export const AVATAR_EMOJIS = [
  "🦊", "🐻", "🐼", "🐰", "🐸", "🦁", "🐯", "🐨",
  "🐵", "🦄", "🐙", "🐢", "🐬", "🦉", "🐞", "🐝",
  "🐱", "🐶", "🐧", "🦖",
] as const;

/** Emoji choices for task templates. */
export const TASK_ICONS = [
  "🧸", "🧹", "🌬️", "💬", "🎨", "🍽️", "📖", "🤗", "🧺", "🪴",
  "🧩", "🛏️", "👟", "🧼", "🎵", "✏️", "🐾", "🌳", "💧", "⭐",
] as const;

export const DEFAULT_TASK_TEMPLATES: ReadonlyArray<{ icon: string; title: string }> = [
  { icon: "🧸", title: "Plocka upp efter dig" },
  { icon: "🧹", title: "Hjälp till att städa" },
  { icon: "🌬️", title: "Andas lugnt fem gånger" },
  { icon: "💬", title: "Prata om vad som hände" },
  { icon: "🎨", title: "Rita en teckning till någon" },
  { icon: "🍽️", title: "Hjälp till med en syssla" },
  { icon: "📖", title: "Läs en bok tillsammans" },
  { icon: "🤗", title: "Ge en kram (om du vill)" },
];

export const MAX_CHILDREN = 6;
export const MAX_TASKS_PER_EPISODE = 3;
export const PAIRING_CODE_TTL_MS = 10 * 60 * 1000;
export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const DISPLAY_COOKIE = "paus_display";
