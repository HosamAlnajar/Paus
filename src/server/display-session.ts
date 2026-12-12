import "server-only";
import { cookies } from "next/headers";
import { DISPLAY_COOKIE } from "@/lib/constants";
import { getDisplayByToken } from "./services/display-service";

/** Resolves the calling display device from its httpOnly cookie, or null. */
export async function getDisplay() {
  const jar = await cookies();
  return getDisplayByToken(jar.get(DISPLAY_COOKIE)?.value);
}
