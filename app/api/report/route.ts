import { NextResponse } from "next/server";
import { CHAT_LIMITS } from "@/lib/config";
import { EnvConfigurationError } from "@/lib/env";
import { isSameOriginRequest } from "@/lib/origin";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { reportRequestSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

export async function POST(req: Request) {
  if (!isSameOriginRequest(req)) {
    return NextResponse.json(
      { error: "Cross-origin requests are not allowed." },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const parsed = reportRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid report submission." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const { reporterId, reportedId, roomId, reason, details, messages } =
    parsed.data;

  if (reportedId && reportedId === reporterId) {
    return NextResponse.json(
      { error: "Invalid report target." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  let supabaseAdmin;
  try {
    supabaseAdmin = getSupabaseAdmin();
  } catch (err) {
    if (err instanceof EnvConfigurationError) {
      return NextResponse.json(
        { error: "Server environment is not configured." },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }
    return NextResponse.json(
      { error: "Service unavailable." },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  // Enforce DB-backed 30-second cooldown per ephemeral reporterId
  const cooldownCutoff = new Date(
    Date.now() - CHAT_LIMITS.reportCooldownSeconds * 1000
  ).toISOString();

  const { data: recentReports, error: cooldownError } = await supabaseAdmin
    .from("reports")
    .select("id")
    .eq("reporter_id", reporterId)
    .gte("created_at", cooldownCutoff)
    .order("created_at", { ascending: false })
    .limit(1);

  if (cooldownError) {
    console.error(
      "[api/report] Cooldown check failed with code:",
      cooldownError.code ?? "unknown"
    );
    const isMissingSchema = cooldownError.code === "42P01";
    return NextResponse.json(
      {
        error: isMissingSchema
          ? "Database schema is missing. Run supabase/schema.sql in your Supabase SQL Editor."
          : "Unable to submit report right now.",
      },
      { status: isMissingSchema ? 503 : 500, headers: NO_STORE_HEADERS }
    );
  }

  if (recentReports && recentReports.length > 0) {
    return NextResponse.json(
      {
        error: `Please wait ${CHAT_LIMITS.reportCooldownSeconds} seconds before sending another report.`,
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(CHAT_LIMITS.reportCooldownSeconds),
        },
      }
    );
  }

  // Strictly cap to last 25 messages and max 1,000 characters each
  const sanitizedMessages = messages
    .slice(-CHAT_LIMITS.maxReportMessages)
    .map((entry) => ({
      sender: entry.sender,
      text: entry.text.trim().slice(0, CHAT_LIMITS.maxMessageLength),
      timestamp: Math.floor(entry.timestamp),
    }))
    .filter((entry) => entry.text.length > 0);

  const sanitizedDetails = details
    ? details.trim().slice(0, CHAT_LIMITS.maxReportDetailsLength)
    : null;

  const { error: insertError } = await supabaseAdmin.from("reports").insert({
    reporter_id: reporterId,
    reported_id: reportedId,
    room_id: roomId,
    reason,
    details: sanitizedDetails,
    messages: sanitizedMessages,
  });

  if (insertError) {
    console.error(
      "[api/report] Insert failed with code:",
      insertError.code ?? "unknown"
    );
    return NextResponse.json(
      { error: "Unable to save report right now." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
}
