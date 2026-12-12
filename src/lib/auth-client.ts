"use client";
import { createAuthClient } from "better-auth/react";

// Same-origin client: works on localhost and on the LAN address alike.
export const authClient = createAuthClient();
