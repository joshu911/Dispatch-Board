/**
 * BACKEND SWITCH — the one place that decides "placeholder data" vs "real backend".
 *
 *   NEXT_PUBLIC_USE_MOCK_DATA=true   (default) → every *.service.ts returns placeholder data
 *   NEXT_PUBLIC_USE_MOCK_DATA=false            → every *.service.ts calls NEXT_PUBLIC_API_BASE_URL
 *
 * Set these in `.env.local` (see `.env.example`) and restart `pnpm dev`.
 */
export const USE_MOCK_DATA = process.env.NEXT_PUBLIC_USE_MOCK_DATA !== "false";

/** Where the real backend lives. "/api" = Next.js route handlers inside this project. */
export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api").replace(/\/$/, "");
