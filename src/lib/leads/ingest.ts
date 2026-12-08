import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeMetaFields } from "@/lib/leads/normalize";
import type { MetaLeadDetails } from "@/lib/meta/graph";

export type IngestResult = {
  inserted: boolean;
  leadId: string | null;
  needsAssignment: boolean;
  possibleDuplicate: boolean;
};

type CampaignMapRow = { builder_id: string; project_name: string };

function cleanOptional(value: string | undefined): string | null {
  return value?.trim() || null;
}

/**
 * Resolve routing, mark likely repeat enquiries, and insert idempotently.
 * A database unique constraint is the final guard against concurrent webhook retries.
 */
export async function ingestMetaLead(
  supabase: SupabaseClient,
  lead: MetaLeadDetails,
  defaultCountry: "IN" | "US" | "GB" | "AE" | "AU" | "CA" = "IN",
): Promise<IngestResult> {
  const { data: mapping, error: mappingError } = await supabase
    .from("campaign_map")
    .select("builder_id, project_name")
    .eq("platform", "meta")
    .eq("campaign_id", lead.campaign_id ?? "")
    .eq("form_id", lead.form_id ?? "")
    .maybeSingle<CampaignMapRow>();

  if (mappingError) throw new Error(`Campaign mapping lookup failed: ${mappingError.message}`);

  const builderId = mapping?.builder_id ?? null;
  const projectName = mapping?.project_name ?? null;
  const normalized = normalizeMetaFields(lead.field_data, defaultCountry);

  let possibleDuplicate = false;
  let duplicateOfId: string | null = null;

  // Only compare within the routed builder and the recent 30-day window.
  if (builderId && normalized.phone) {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { data: match, error: duplicateError } = await supabase
      .from("leads")
      .select("id")
      .eq("builder_id", builderId)
      .eq("phone", normalized.phone)
      .gte("created_at", since)
      .limit(1)
      .maybeSingle<{ id: string }>();

    if (duplicateError) throw new Error(`Duplicate lookup failed: ${duplicateError.message}`);
    if (match) {
      possibleDuplicate = true;
      duplicateOfId = match.id;
    }
  }

  const { data: insertedLead, error: insertError } = await supabase
    .from("leads")
    .upsert(
      {
        builder_id: builderId,
        platform: "meta",
        platform_lead_id: lead.id,
        name: normalized.name,
        phone: normalized.phone,
        email: normalized.email,
        project_name: projectName,
        campaign_name: cleanOptional(lead.campaign_name),
        ad_name: cleanOptional(lead.ad_name),
        raw_payload: lead,
        needs_assignment: builderId === null,
        possible_duplicate: possibleDuplicate,
        duplicate_of_id: duplicateOfId,
      },
      { onConflict: "platform,platform_lead_id", ignoreDuplicates: true },
    )
    .select("id")
    .maybeSingle<{ id: string }>();

  if (insertError) throw new Error(`Lead insert failed: ${insertError.message}`);

  return {
    inserted: Boolean(insertedLead),
    leadId: insertedLead?.id ?? null,
    needsAssignment: builderId === null,
    possibleDuplicate,
  };
}