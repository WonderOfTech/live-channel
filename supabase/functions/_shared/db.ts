// The ONLY Deno-specific shared file. Not imported by Vitest or the frontend.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import type { AuthDb } from "./auth.ts";

declare const Deno: { env: { get(key: string): string | undefined } };

export function serviceClient() {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("Thiếu SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY");
  return createClient(url, key, { auth: { persistSession: false } });
}

export type ServiceClient = ReturnType<typeof serviceClient>;

/** Adapter implementing auth.ts's AuthDb against the passcode_failures table. */
export function passcodeDb(client: ServiceClient = serviceClient()): AuthDb {
  return {
    async getFailures(ip, since) {
      const { data, error } = await client
        .from("passcode_failures")
        .select("at")
        .eq("ip", ip)
        .gte("at", since.toISOString());
      if (error) throw new Error(error.message);
      return (data ?? []).map((r: { at: string }) => new Date(r.at));
    },
    async recordFailure(ip, at) {
      const { error } = await client.from("passcode_failures").insert({ ip, at: at.toISOString() });
      if (error) throw new Error(error.message);
    },
  };
}

export function teamPasscode(): string {
  return Deno.env.get("TEAM_PASSCODE") ?? "";
}

export function sheetScriptConfig(): { url: string; secret: string } {
  return {
    url: Deno.env.get("SHEET_SCRIPT_URL") ?? "",
    secret: Deno.env.get("SHEET_SCRIPT_SECRET") ?? "",
  };
}

export function geminiConfig(): { apiKey: string; model: string } {
  return {
    apiKey: Deno.env.get("GEMINI_API_KEY") ?? "",
    model: Deno.env.get("GEMINI_MODEL") ?? "gemini-2.5-flash",
  };
}
