// Web-standard only (no Deno.*) so Vitest can import it.
export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-team-passcode",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

export type ErrorBody = { error: string; message: string };

export function json(body: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8", ...extraHeaders },
  });
}

export function errorJson(
  error: string,
  message: string,
  status: number,
  extra: Record<string, unknown> = {},
  extraHeaders: Record<string, string> = {},
): Response {
  return json({ error, message, ...extra }, status, extraHeaders);
}

export function handleOptions(req: Request): Response | null {
  if (req.method !== "OPTIONS") return null;
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}
