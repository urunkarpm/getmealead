import { NextRequest, NextResponse } from "next/server";
import { getServerEnv } from "@/lib/env";
import { ingestMetaLead } from "@/lib/leads/ingest";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { fetchMetaLead } from "@/lib/meta/graph";
import { verifyMetaSignature } from "@/lib/meta/signature";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type MetaWebhookEvent = {
  leadgen_id?: string;
  form_id?: string;
  campaign_id?: string;
};

type MetaWebhookPayload = {
  object?: string;
  entry?: Array<{
    changes?: Array<{ field?: string; value?: MetaWebhookEvent }>;
  }>;
};

/** Meta webhook subscription handshake. */
export async function GET(request: NextRequest) {
  const env = getServerEnv();
  const mode = request.nextUrl.searchParams.get("hub.mode");
  const token = request.nextUrl.searchParams.get("hub.verify_token");
  const challenge = request.nextUrl.searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === env.META_VERIFY_TOKEN && challenge) {
    return new NextResponse(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
  }

  return new NextResponse("Forbidden", { status: 403 });
}

/** Verify the raw request, retrieve lead details from Graph API, then persist each lead. */
export async function POST(request: NextRequest) {
  const env = getServerEnv();
  const rawBody = await request.text();
  const signature = request.headers.get("x-hub-signature-256");

  if (!verifyMetaSignature(rawBody, signature, env.META_APP_SECRET)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  let payload: MetaWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as MetaWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (payload.object !== "page") {
    return NextResponse.json({ received: true, ignored: true });
  }

  const events = (payload.entry ?? []).flatMap((entry) =>
    (entry.changes ?? [])
      .filter((change) => change.field === "leadgen" && change.value?.leadgen_id)
      .map((change) => change.value as MetaWebhookEvent),
  );

  const supabase = createAdminSupabaseClient();
  const results = [];

  try {
    for (const event of events) {
      const lead = await fetchMetaLead(event.leadgen_id!);
      // Webhook metadata is a fallback when the Graph lead object omits campaign/form IDs.
      const enrichedLead = {
        ...lead,
        form_id: lead.form_id ?? event.form_id,
        campaign_id: lead.campaign_id ?? event.campaign_id,
      };
      results.push(await ingestMetaLead(supabase, enrichedLead, env.DEFAULT_PHONE_COUNTRY as "IN" | "US" | "GB" | "AE" | "AU" | "CA"));
    }
  } catch (error) {
    // Return 5xx so Meta can retry transient Graph API or database failures.
    console.error("Meta lead intake failed", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Lead processing failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true, processed: results.length, results });
}