import type { MetadataRoute } from "next";

// Installable only on localhost or HTTPS (see README).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Paus",
    short_name: "Paus",
    lang: "sv",
    start_url: "/app",
    display: "standalone",
    background_color: "#faf7f0",
    theme_color: "#faf7f0",
    icons: [{ src: "/favicon.ico", sizes: "48x48", type: "image/x-icon" }],
  };
}
