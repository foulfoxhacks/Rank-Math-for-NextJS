import { NextResponse } from "next/server";
import { readState } from "@/lib/store";
import { authorizeAdmin } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const unauthorized = authorizeAdmin(request);
  if (unauthorized) return unauthorized;
  return new NextResponse(JSON.stringify(await readState(), null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": "attachment; filename=rank-math-next-settings.json",
      "Cache-Control": "no-store",
    },
  });
}
