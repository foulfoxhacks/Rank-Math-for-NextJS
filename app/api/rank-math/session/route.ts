import { adminCookie, createAdminSession, isAdminToken, rejectCrossOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rejected = rejectCrossOrigin(request);
  if (rejected) return rejected;
  const body = await request.json().catch(() => null) as { token?: unknown } | null;
  if (!isAdminToken(body?.token)) return Response.json({ error: "That admin token is not correct." }, { status: 401 });
  return Response.json({ success: true }, { headers: { "Set-Cookie": adminCookie(createAdminSession(String(body?.token))), "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request) {
  return rejectCrossOrigin(request) ?? Response.json({ success: true }, { headers: { "Set-Cookie": adminCookie("") } });
}
