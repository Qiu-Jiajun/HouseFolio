import { once } from "node:events";
import { callTool, tools, ToolError } from "./tools";

const versions = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const serverInfo = { name: "@housefolio/mcp-server", version: "0.1.0" };

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function rpcError(id: unknown, code: number, message: string) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

function dispatch(message: unknown, vault?: string) {
  if (!object(message) || message.jsonrpc !== "2.0" || typeof message.method !== "string") {
    return rpcError(null, -32600, "Invalid request");
  }
  const { id, method, params = {} } = message;
  // Notifications (including notifications/initialized) never receive a response.
  if (id === undefined) return;
  if (typeof id !== "string" && typeof id !== "number") return rpcError(null, -32600, "Invalid id");
  if (!object(params)) return rpcError(id, -32602, "Invalid params");
  const reply = (result: unknown) => ({ jsonrpc: "2.0", id, result });
  switch (method) {
    case "initialize": {
      const protocolVersion = versions.find(v => v === params.protocolVersion) ?? versions[0];
      return reply({ protocolVersion, capabilities: { tools: {} }, serverInfo });
    }
    case "ping": return reply({});
    case "tools/list": return reply({ tools });
    case "tools/call": {
      const args = params.arguments ?? {};
      if (typeof params.name !== "string" || !object(args) || !tools.some(tool => tool.name === params.name)) {
        return rpcError(id, -32602, "Invalid tool or arguments");
      }
      try {
        const data = callTool(params.name, args, vault);
        return reply({ content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data });
      } catch (error) {
        const text = error instanceof ToolError ? error.message : "请检查输入格式、工作区文件和目录权限。";
        return reply({ isError: true, content: [{ type: "text", text }] });
      }
    }
    default: return rpcError(id, -32601, "Method not found");
  }
}

// Keep bytes until a complete frame is available, including a split UTF-8 sequence.
function frame(buffer: Buffer) {
  const end = buffer.indexOf(10);
  if (end < 0) return;
  const first = buffer.toString("utf8", 0, end).trim();
  if (!/^(content-length|content-type):/i.test(first)) {
    return { body: first, used: end + 1, framed: false };
  }
  const header = buffer.toString("latin1", 0, Math.min(buffer.length, 8192));
  const separator = /\r?\n\r?\n/.exec(header);
  if (!separator) return;
  const start = separator.index + separator[0].length;
  const length = /^content-length:[ \t]*(\d+)[ \t]*\r?$/im.exec(header.slice(0, separator.index));
  if (!length) return { body: "?", used: start, framed: true };
  const used = start + Number(length[1]);
  if (buffer.length < used) return;
  return { body: buffer.toString("utf8", start, used), used, framed: true };
}

export async function serve(vault?: string) {
  let pending: Buffer = Buffer.alloc(0);
  for await (const chunk of process.stdin) {
    pending = Buffer.concat([pending, chunk]);
    let next;
    while ((next = frame(pending))) {
      pending = pending.subarray(next.used);
      if (!next.body) continue;
      let response;
      try { response = dispatch(JSON.parse(next.body), vault); }
      catch { response = rpcError(null, -32700, "Parse error"); }
      if (!response) continue;
      const body = JSON.stringify(response);
      const data = next.framed ? "Content-Length: " + Buffer.byteLength(body) + "\r\n\r\n" + body : body + "\n";
      if (!process.stdout.write(data)) await once(process.stdout, "drain");
    }
  }
}
