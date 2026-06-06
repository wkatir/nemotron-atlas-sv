import { createAuthClient } from "better-auth/react"

export const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_API_URL,   // backend, NO same-origin
  fetchOptions: { credentials: "include" }, // manda/recibe cookies cross-origin
})

export const { signIn, signUp, signOut, useSession } = authClient
