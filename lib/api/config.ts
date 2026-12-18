/**
 * Where the backend lives. "/api" = the route handlers inside this project (app/api/...),
 * which talk to PostgreSQL on Aiven. Can also be a full URL, e.g. https://api.example.com.
 *
 * (The old NEXT_PUBLIC_USE_MOCK_DATA switch is gone: the app always uses the real database.)
 */
export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api").replace(/\/$/, "");
