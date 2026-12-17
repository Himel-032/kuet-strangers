import { NextResponse } from "next/server";
import { EnvConfigurationError } from "@/lib/env";
import { isSameOriginRequest } from "@/lib/origin";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { leaveRequestSchema } from "@/lib/validation";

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
    const text = await req.text();
    if (!text.trim()) {
      return NextResponse.json(
        { error: "Empty request body." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    rawBody = JSON.parse(text);
  } catch {
    return NextResponse.json(
      { error: "Malformed JSON body." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const parsed = leaveRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid leave payload." },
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

  const { error } = await supabaseAdmin
    .from("waiting_queue")
    .delete()
    .eq("client_id", parsed.data.clientId);

  if (error) {
    console.error(
      "[api/leave] Queue cleanup error code:",
      error.code ?? "unknown"
    );
    return NextResponse.json(
      { error: "Unable to leave queue." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
}
