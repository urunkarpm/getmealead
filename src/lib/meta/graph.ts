import { getServerEnv } from "@/lib/env";

export type MetaLeadDetails = {
  id: string;
  created_time?: string;
  field_data?: { name: string; values?: unknown[] }[];
  form_id?: string;
  campaign_id?: string;
  campaign_name?: string;
  ad_id?: string;
  ad_name?: string;
};

type MetaGraphError = { error?: { message?: string; type?: string; code?: number } };

/** Fetch one lead's contact fields using the Page access token, never a client token. */
export async function fetchMetaLead(leadId: string): Promise<MetaLeadDetails> {
  const env = getServerEnv();
  const fields = [
    "id",
    "created_time",
    "field_data",
    "form_id",
    "campaign_id",
    "campaign_name",
    "ad_id",
    "ad_name",
  ].join(",");
  const url = new URL(`https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${encodeURIComponent(leadId)}`);
  url.searchParams.set("fields", fields);
  url.searchParams.set("access_token", env.META_PAGE_ACCESS_TOKEN);

  const response = await fetch(url, { method: "GET", cache: "no-store" });
  const payload = (await response.json()) as MetaLeadDetails & MetaGraphError;

  if (!response.ok || !payload.id) {
    // Do not log access tokens or the full response, which may contain personal data.
    throw new Error(`Meta Graph API request failed (${response.status}): ${payload.error?.message ?? "Invalid lead response"}`);
  }

  return payload;
}