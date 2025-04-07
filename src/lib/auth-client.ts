"use client";

import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [
    inferAdditionalFields({
      user: () => ({
        role: {
          type: "string",
          required: true,
          defaultValue: "STUDENT",
        },
        suspended: {
          type: "boolean",
          required: false,
          defaultValue: false,
        },
      }),
    }),
  ],
});

export const { useSession, signIn, signOut, signUp } = authClient;
