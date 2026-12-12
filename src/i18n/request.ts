import { getRequestConfig } from "next-intl/server";

// Swedish only for now, no locale prefix in URLs.
export const LOCALE = "sv";

export default getRequestConfig(async () => {
  return {
    locale: LOCALE,
    timeZone: "Europe/Stockholm",
    messages: (await import("../../messages/sv.json")).default,
  };
});
