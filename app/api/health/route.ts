import { NextResponse } from "next/server";
import { getServerConfigStatus } from "@/lib/env";
import { isSameOriginRequest } from "@/lib/origin";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isSameOriginRequest(req)) {
    return NextResponse.json(
      { ok: false, configured: false },
      {
        status: 403,
        headers: { "Cache-Control": "no-store, max-age=0" },
      }
    );
  }

  const { configured } = getServerConfigStatus();

  return NextResponse.json(
    {
      ok: true,
      configured,
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
