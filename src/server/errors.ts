export type AppErrorCode =
  | "not_found"
  | "forbidden"
  | "invalid"
  | "already_in_family"
  | "no_family"
  | "invite_invalid"
  | "red_not_allowed"
  | "too_many_children"
  | "rate_limited"
  | "pairing_invalid"
  | "episode_closed";

/** Expected, user-facing error. Messages are mapped to Swedish in the UI via `errors.<code>`. */
export class AppError extends Error {
  constructor(
    public readonly code: AppErrorCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = "AppError";
  }
}

export function isAppError(e: unknown): e is AppError {
  return e instanceof AppError;
}
