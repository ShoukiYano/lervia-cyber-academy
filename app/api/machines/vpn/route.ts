import { createClient } from "@supabase/supabase-js";
import { getRuntimeProvider } from "../../../../lib/runtime-provider";
import {
  checkRateLimit,
  clientIp,
  extractBearerToken,
  isAllowedOrigin,
} from "../../../../lib/server-security";

const jsonError = (message: string, status = 400) =>
  Response.json({ message }, { status });

export async function GET(req: Request) {
  if (!isAllowedOrigin(req)) return jsonError("不正な送信元です。", 403);
  if (checkRateLimit("machines:vpn:ip:" + clientIp(req), 60))
    return jsonError("リクエストが多すぎます。", 429);

  const token = extractBearerToken(req);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!token || !url || !secret)
    return jsonError("ログインが必要です。", 401);

  const db = createClient(url, secret, { auth: { persistSession: false } });
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user || data.user.is_anonymous)
    return jsonError("再ログインしてください。", 401);

  if (checkRateLimit("machines:vpn:user:" + data.user.id, 20))
    return jsonError("しばらく待ってから再ダウンロードしてください。", 429);

  try {
    const provider = getRuntimeProvider();
    const profile = await provider.getVpnProfile(data.user.id);
    return new Response(profile.config, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="${profile.filename}"`,
        "Cache-Control": "no-store",
        "X-VPN-Live": profile.live ? "true" : "false",
      },
    });
  } catch {
    return jsonError(
      "WireGuard 設定ファイルを取得できませんでした。オーケストレータの稼働状態を確認してください。",
      503,
    );
  }
}
