import { NextResponse } from "next/server";
import { EnvConfigurationError } from "@/lib/env";
import { isSameOriginRequest } from "@/lib/origin";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { Gender, MatchApiResponse } from "@/lib/types";
import { matchRequestSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

interface MatchStrangerRpcRow {
  matched: boolean;
  status: string;
  room_id: string | null;
  partner_id: string | null;
  partner_gender: string | null;
}

function isGender(value: string | null): value is Gender {
  return value === "male" || value === "female" || value === "unspecified";
}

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

  const parsed = matchRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid matchmaking payload." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const { clientId, gender, preference, lastPartnerId, isHeartbeat } =
    parsed.data;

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

  const { data, error } = await supabaseAdmin.rpc("match_stranger", {
    p_client_id: clientId,
    p_gender: gender,
    p_preference: preference,
    p_last_partner_id: lastPartnerId,
    p_is_heartbeat: isHeartbeat,
  });

  if (error) {
    console.error(
      "[api/match] RPC match_stranger error code:",
      error.code ?? "unknown"
    );
    const isMissingSchema = error.code === "42883" || error.code === "42P01";
    return NextResponse.json(
      {
        error: isMissingSchema
          ? "Database schema is missing. Run supabase/schema.sql in your Supabase SQL Editor."
          : "Matchmaking is temporarily unavailable. Please try again.",
      },
      { status: isMissingSchema ? 503 : 500, headers: NO_STORE_HEADERS }
    );
  }

  const row: MatchStrangerRpcRow | undefined = Array.isArray(data)
    ? (data[0] as MatchStrangerRpcRow | undefined)
    : (data as MatchStrangerRpcRow | undefined);

  if (!row) {
    const fallback: MatchApiResponse = { matched: false, status: "waiting" };
    return NextResponse.json(fallback, { headers: NO_STORE_HEADERS });
  }

  if (
    !row.matched ||
    row.status !== "matched" ||
    !row.room_id ||
    !row.partner_id ||
    !isGender(row.partner_gender)
  ) {
    const nonMatchedStatus =
      row.status === "already_matched" ? "already_matched" : "waiting";
    const response: MatchApiResponse = {
      matched: false,
      status: nonMatchedStatus,
    };
    return NextResponse.json(response, { headers: NO_STORE_HEADERS });
  }

  // Notify the waiting partner over HTTP REST Broadcast (zero persistent server WebSockets).
  const signalChannel = supabaseAdmin.channel(`signal:${row.partner_id}`, {
    config: {
      broadcast: { self: false },
    },
  });

  try {
    const sendResult = await signalChannel.httpSend(
      "matched",
      {
        roomId: row.room_id,
        partnerId: clientId,
        partnerGender: gender,
      },
      { timeout: 5000 }
    );

    if (!sendResult.success) {
      console.error(
        "[api/match] Signal broadcast failed with HTTP status:",
        sendResult.status
      );
      const retryResponse: MatchApiResponse = {
        matched: false,
        status: "retry",
      };
      return NextResponse.json(retryResponse, { headers: NO_STORE_HEADERS });
    }
  } catch {
    console.error("[api/match] Signal broadcast threw a network error.");
    const retryResponse: MatchApiResponse = {
      matched: false,
      status: "retry",
    };
    return NextResponse.json(retryResponse, { headers: NO_STORE_HEADERS });
  } finally {
    await supabaseAdmin.removeChannel(signalChannel).catch(() => undefined);
  }

  const matchedResponse: MatchApiResponse = {
    matched: true,
    status: "matched",
    roomId: row.room_id,
    partnerId: row.partner_id,
    partnerGender: row.partner_gender,
  };

  return NextResponse.json(matchedResponse, { headers: NO_STORE_HEADERS });
}
