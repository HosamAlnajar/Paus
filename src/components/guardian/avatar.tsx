import { AVATAR_COLORS, type AvatarColor } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function Avatar({
  emoji,
  color,
  size = 48,
  className,
}: {
  emoji: string;
  color: string;
  size?: number;
  className?: string;
}) {
  const c = AVATAR_COLORS[color as AvatarColor] ?? AVATAR_COLORS.sky;
  return (
    <span
      aria-hidden
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full", className)}
      style={{
        width: size,
        height: size,
        background: c.bg,
        boxShadow: `inset 0 0 0 3px ${c.ring}`,
        fontSize: size * 0.55,
      }}
    >
      {emoji}
    </span>
  );
}
