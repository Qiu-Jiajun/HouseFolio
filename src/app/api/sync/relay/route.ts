import { syncCopy, zhCN } from "@/content/zh-cn";
import { checkRateLimit, createRateLimitHeaders, RATE_LIMIT_POLICIES } from "@/lib/security/rate-limit";
import { isE2eeEnvelopeBytes } from "@/lib/sync/e2ee-crypto";
import { createRelayDrop, deleteRelayDrop, MAX_PAYLOAD_BYTES, takeRelayDrop } from "@/lib/sync/relay-store";

const headers = { "Cache-Control": "no-store" };
function error(status: number, message: string) {
  return Response.json({ message }, { status, headers });
}

function limit(request: Request, policy: keyof typeof RATE_LIMIT_POLICIES) {
  const result = checkRateLimit(request, RATE_LIMIT_POLICIES[policy]);
  if (!result.allowed) return Response.json({ error: "rate_limited", message: zhCN.rateLimited },
    { status: 429, headers: createRateLimitHeaders(result) });
}

export async function POST(request: Request) {
  const limited = limit(request, "syncUpload");
  if (limited) return limited;
  const type = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (type !== "application/octet-stream") return error(415, syncCopy.mime);
  if (Number(request.headers.get("Content-Length")) > MAX_PAYLOAD_BYTES) return error(413, syncCopy.tooLarge);
  const reader = request.body?.getReader();
  if (!reader) return error(400, syncCopy.invalidEnvelope);
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_PAYLOAD_BYTES) {
        void reader.cancel().catch(() => {});
        return error(413, syncCopy.tooLarge);
      }
      chunks.push(value);
    }
  } catch { return error(400, syncCopy.invalidEnvelope); }
  const bytes = new Uint8Array(size);
  let start = 0;
  for (const chunk of chunks) { bytes.set(chunk, start); start += chunk.length; }
  if (!isE2eeEnvelopeBytes(bytes)) return error(400, syncCopy.invalidEnvelope);
  try { return Response.json(createRelayDrop(bytes), { headers }); }
  catch { return error(503, syncCopy.capacity); }
}

function byCode(request: Request, remove: boolean) {
  const limited = limit(request, "syncDownload");
  if (limited) return limited;
  const params = new URL(request.url).searchParams;
  const code = params.get("code") ?? "";
  if (params.size !== 1 || !/^[1-9]\d{5}$/.test(code)) return error(400, syncCopy.invalidCode);
  if (remove) return Response.json({ deleted: deleteRelayDrop(code) }, { headers });
  const drop = takeRelayDrop(code);
  if (!drop) return error(404, syncCopy.missing);
  return new Response(drop.bytes, { headers: { ...headers, "Content-Type": "application/octet-stream",
    "X-Sync-Remaining-Downloads": String(drop.remaining) } });
}

export function GET(request: Request) { return byCode(request, false); }
export function DELETE(request: Request) { return byCode(request, true); }
