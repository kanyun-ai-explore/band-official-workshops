/**
 * `band dev` 用的内容平台模拟接口（只读）：`GET /by-project/{projectId}` 给出教具的正式版、测试版，
 * 以及引用它的专题各装到了哪一版。只在内存里，不连任何真实接口。
 */
import type { ProxyRequest } from "@kanyun-ai-infra/band-kernel";
import type { ToolRelease } from "../views/release/index.ts";

const RELEASES: Record<string, ToolRelease> = {
  prj_tree_line: {
    toolId: "tree-planting-line",
    online: { version: "1.0.2", at: "2026-10-12T09:00:00.000Z" },
    beta: { version: "1.0.4-beta.1", at: "2026-10-22T04:20:00.000Z" },
    topics: [
      { topic: "三年级 · 植树问题（一）", version: "1.0.2" },
      { topic: "三年级 · 植树问题（二）", version: "1.0.2" },
      { topic: "四年级 · 间隔问题综合", version: "1.0.1" },
    ],
  },
};

export interface MockTeachingTools {
  (req: ProxyRequest): Promise<Response>;
  readonly calls: ProxyRequest[];
}

export function mockTeachingTools(): MockTeachingTools {
  const calls: ProxyRequest[] = [];
  const handler = async (req: ProxyRequest): Promise<Response> => {
    calls.push(req);
    const m = /^\/by-project\/([^/?]+)$/.exec(req.path);
    const r = m?.[1] ? RELEASES[decodeURIComponent(m[1])] : undefined;
    if (req.method === "GET" && r) {
      return new Response(JSON.stringify(r), { headers: { "content-type": "application/json" } });
    }
    return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
  };
  return Object.assign(handler, { calls });
}

export const resources = { "teaching-tools": mockTeachingTools() };
