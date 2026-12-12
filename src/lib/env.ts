/** Origins allowed to use the app (localhost + LAN address), from APP_ORIGINS. */
export function appOrigins(): string[] {
  const raw = process.env.APP_ORIGINS ?? "http://localhost:3000";
  const origins = raw
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean)
    .flatMap((o) => {
      try {
        return [new URL(o).origin];
      } catch {
        return [];
      }
    });
  const base = process.env.BETTER_AUTH_URL;
  if (base) {
    try {
      origins.push(new URL(base).origin);
    } catch {
      /* ignore */
    }
  }
  return [...new Set(origins)];
}

export function pausSecret(): string {
  const secret = process.env.PAUS_SECRET;
  if (!secret || secret.length < 16 || secret === "change-me-too") {
    throw new Error("PAUS_SECRET must be set to a random value of at least 16 characters");
  }
  return secret;
}
