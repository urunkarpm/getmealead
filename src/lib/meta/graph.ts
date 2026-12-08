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

type MetaGraphError = { error?: { message?: string } };
type MetaAdDetails = {
  name?: string;
  campaign?: { id?: string; name?: string };
} & MetaGraphError;

async function graphGet<T>(id: string, fields: string): Promise<T> {
  const env = getServerEnv();
  const url = new URL(`https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${encodeURIComponent(id)}`);
  url.searchParams.set("fields", fields);
  url.searchParams.set("access_token", env.META_PAGE_ACCESS_TOKEN);

  const response = await fetch(url, { method: "GET", cache: "no-store" });
  const payload = (await response.json()) as T & MetaGraphError;
  if (!response.ok) {
    throw new Error(`Meta Graph API request failed (${response.status}): ${payload.error?.message ?? "Unknown error"}`);
  }
  return payload;
}

/** Fetch one lead's contact fields using the Page access token, never a client token. */
export async function fetchMetaLead(leadId: string): Promise<MetaLeadDetails> {
  // Keep this list to fields supported by the Lead object.
  const lead = await graphGet<MetaLeadDetails>(
    leadId,
    "id,created_time,field_data,form_id,ad_id",
  );

  if (!lead.id) throw new Error("Meta Graph API returned a lead without an ID");

  // Campaign and ad names are properties of the Ad object, not reliably exposed by Lead.
  if (lead.ad_id) {
    try {
      const ad = await graphGet<MetaAdDetails>(lead.ad_id, "name,campaign{id,name}");
      lead.ad_name = ad.name;
      lead.campaign_id = ad.campaign?.id;
      lead.campaign_name = ad.campaign?.name;
    } catch {
      // Ad metadata is helpful but not required to safely persist the lead.
    }
  }

  return lead;
}