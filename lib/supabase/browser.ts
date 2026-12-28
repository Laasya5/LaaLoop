"use client";

import { createClient, SupabaseClient } from "@supabase/supabase-js";

let browserClient: SupabaseClient | null = null;

export function getSupabaseBrowserClient() {
  if (browserClient) return browserClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !publishableKey) return null;
  browserClient = createClient(url, publishableKey);
  return browserClient;
}

export async function broadcastFriendsEvent(sessionToken: string, eventType: string, payload: Record<string, unknown> = {}) {
  const client = getSupabaseBrowserClient();
  if (!client) return;
  const channel = client.channel(`friends:${sessionToken}`, {
    config: { broadcast: { self: false } },
  });
  await Promise.race([
    new Promise<void>((resolve) => {
      channel.subscribe((status) => {
        if (status === "SUBSCRIBED") resolve();
      });
    }),
    new Promise<void>((resolve) => window.setTimeout(resolve, 3000)),
  ]);
  await channel.send({ type: "broadcast", event: eventType, payload });
  await client.removeChannel(channel);
}
