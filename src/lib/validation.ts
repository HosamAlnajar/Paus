import { z } from "zod";
import {
  AVATAR_COLOR_KEYS,
  AVATAR_EMOJIS,
  MAX_TASKS_PER_EPISODE,
  STATUSES,
  TASK_ICONS,
  THEMES,
} from "./constants";

/** Strip control characters (incl. CR/LF) and trim. */
const cleanText = (max: number) =>
  z
    .string()
    .transform((s) => s.replace(/[\u0000-\u001f\u007f]/g, " ").trim())
    .pipe(z.string().min(1).max(max));

const optionalText = (max: number) =>
  z
    .string()
    .transform((s) => s.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim())
    .pipe(z.string().max(max))
    .transform((s) => (s.length === 0 ? null : s))
    .nullish();

export const idSchema = z.string().regex(/^[a-z0-9]{10,40}$/i, "invalid id");

export const familyNameSchema = cleanText(60);

export const familySettingsSchema = z.object({
  name: familyNameSchema,
  yellowAutoClearMinutes: z.coerce.number().int().min(1).max(120),
  redReminderMinutes: z.coerce.number().int().min(1).max(240),
});
export type FamilySettingsInput = z.infer<typeof familySettingsSchema>;

const currentYear = () => new Date().getFullYear();

export const childInputSchema = z.object({
  displayName: cleanText(30),
  avatarEmoji: z.enum(AVATAR_EMOJIS),
  avatarColor: z.enum(AVATAR_COLOR_KEYS),
  birthYear: z
    .union([z.literal(""), z.null(), z.coerce.number().int()])
    .optional()
    .transform((v) => (v === "" || v == null ? null : v))
    .refine((v) => v === null || (v >= currentYear() - 18 && v <= currentYear()), {
      message: "invalid birth year",
    }),
  theme: z.enum(THEMES),
  allowRed: z.boolean(),
  lowStimulation: z.boolean(),
});
export type ChildInput = z.infer<typeof childInputSchema>;

export const reorderSchema = z.array(idSchema).min(1).max(50);

export const setStatusSchema = z.object({
  childId: idSchema,
  status: z.enum(STATUSES),
  taskTemplateIds: z.array(idSchema).max(MAX_TASKS_PER_EPISODE).optional(),
  note: optionalText(500),
});
export type SetStatusInput = z.infer<typeof setStatusSchema>;

export const taskTemplateInputSchema = z.object({
  title: cleanText(60),
  icon: z.enum(TASK_ICONS),
});
export type TaskTemplateInput = z.infer<typeof taskTemplateInputSchema>;

export const giveStarSchema = z.object({
  childId: idSchema,
  reason: optionalText(140),
});

export const displayNameSchema = cleanText(40);

export const pairingCodeSchema = z.string().regex(/^\d{6}$/);

export const pairRequestSchema = z.object({
  code: z
    .string()
    .transform((s) => s.replace(/\s/g, ""))
    .pipe(pairingCodeSchema),
  name: z
    .string()
    .optional()
    .transform((s) => (s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 40)),
});

export const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

/** Only allow same-site relative redirect targets (prevents open redirects). */
export function safeNextPath(next: string | null | undefined, fallback = "/app"): string {
  if (!next || typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f]/.test(next)) return fallback;
  return next;
}
