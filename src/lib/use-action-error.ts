"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";

/** Shows a Swedish toast for an action error code. */
export function useActionError() {
  const t = useTranslations("errors");
  return (error: string) => {
    const known = [
      "not_found", "forbidden", "invalid", "already_in_family", "no_family", "invite_invalid",
      "red_not_allowed", "too_many_children", "rate_limited", "pairing_invalid", "episode_closed",
      "network",
    ];
    toast.error(t(known.includes(error) ? (error as "invalid") : "unknown"));
  };
}

/** Wraps a server action call so network failures also produce a toast. */
export async function callAction<T>(
  fn: () => Promise<{ ok: true; data: T } | { ok: false; error: string }>,
  onError: (code: string) => void,
): Promise<{ ok: true; data: T } | { ok: false }> {
  try {
    const res = await fn();
    if (res.ok) return res;
    onError(res.error);
  } catch {
    onError("network");
  }
  return { ok: false };
}
