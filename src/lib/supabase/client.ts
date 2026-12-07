import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/database.types";
import { publicEnv } from "@/lib/env";

let browserClient: ReturnType<typeof createBrowserClient<Database>> | undefined;

export function getSupabaseBrowserClient() {
  browserClient ??= createBrowserClient<Database>(publicEnv.supabaseUrl(), publicEnv.supabaseKey());
  return browserClient;
}
