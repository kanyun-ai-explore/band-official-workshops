/**
 * 发布阶段卡上的一行（`band-stages/stage.extras`，只挂在 `publish` 上）：内容平台上这个教具的正式版、测试版，
 * 以及内容侧专题回填到了哪一版（回填是内容团队的另一条流程，Band 这里只读它的结果）。
 * 数据经 `ctx.resources.fetch("teaching-tools", …)` 只读内容平台；发布 job 上传时把 Band 项目 id 记在发布元数据里，
 * 所以这里按项目查（插件读不到别的产物的文件，拿不到 manifest 里的教具 id，见设计文档缺口）。
 * 挂在每次阶段卡重画上，所以按项目缓存一份请求，不各自轮询。
 */
import {
  type ProjectCtx,
  type StageRunSummary,
  definePlugin,
} from "@kanyun-ai-infra/band-plugin-sdk";

/** 内容平台 `GET /by-project/{projectId}` 的响应。 */
export interface ToolRelease {
  toolId: string;
  /** 正式版（master 发布，写进内容平台）；没发过为 null。 */
  online: { version: string; at: string } | null;
  /** 测试版（deploy-test 分支，beta 版本号）。 */
  beta: { version: string; at: string } | null;
  /** 引用这个教具的专题，各自装到了哪一版。 */
  topics: { topic: string; version: string | null }[];
}

export function parseRelease(raw: unknown): ToolRelease | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const ver = (v: unknown) => {
    if (typeof v !== "object" || v === null) return null;
    const o = v as Record<string, unknown>;
    return typeof o.version === "string" && typeof o.at === "string"
      ? { version: o.version, at: o.at }
      : null;
  };
  if (typeof r.toolId !== "string") return null;
  const topics = Array.isArray(r.topics)
    ? r.topics.flatMap((t) => {
        if (typeof t !== "object" || t === null) return [];
        const o = t as Record<string, unknown>;
        if (typeof o.topic !== "string") return [];
        return [{ topic: o.topic, version: typeof o.version === "string" ? o.version : null }];
      })
    : [];
  return { toolId: r.toolId, online: ver(r.online), beta: ver(r.beta), topics };
}

/** 一行的文字：`正式 v1.0.2 · 测试 v1.0.4-beta.1 · 回填 1/3`。回填按装上正式版的专题数算。 */
export function releaseLine(r: ToolRelease): { text: string; title: string; behind: number } {
  const parts = [
    r.online ? `正式 v${r.online.version}` : "未正式发布",
    ...(r.beta ? [`测试 v${r.beta.version}`] : []),
  ];
  const synced = r.online ? r.topics.filter((t) => t.version === r.online?.version).length : 0;
  if (r.topics.length) parts.push(`回填 ${synced}/${r.topics.length}`);
  const title = r.topics
    .map((t) => `${t.topic}：${t.version ? `v${t.version}` : "未装"}`)
    .join("\n");
  // 没有正式版时谈不上「落后」：behind 只在有正式版时算
  return { text: parts.join(" · "), title, behind: r.online ? r.topics.length - synced : 0 };
}

const STYLE = `
.rl-line { display: inline-flex; gap: 6px; align-items: center; min-width: 0; max-width: 100%; font-size: var(--fs-meta); color: var(--muted);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rl-line .rl-dot { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--ok); }
.rl-line:where(.behind) .rl-dot { background: var(--warn); }
.rl-line:where(.none) .rl-dot { background: var(--muted); }
.rl-line span:last-child { overflow: hidden; text-overflow: ellipsis; }
`;

/** 每个项目一份请求：阶段卡重画会重挂，挂载函数不能各自去请求。 */
const cache = new WeakMap<object, { key: string; at: number; p: Promise<ToolRelease | null> }>();
const TTL = 30_000;

/** `key` 带上阶段状态：发布跑完阶段卡换状态重挂，这时要重新读。 */
function fetchRelease(
  ctx: ProjectCtx,
  projectId: string,
  key: string,
): Promise<ToolRelease | null> {
  const hit = cache.get(ctx);
  if (hit && hit.key === key && Date.now() - hit.at < TTL) return hit.p;
  const p = ctx.resources
    .fetch("teaching-tools", `/by-project/${encodeURIComponent(projectId)}`)
    .then(async (res) => (res.ok ? parseRelease(await res.json()) : null))
    .catch(() => null);
  cache.set(ctx, { key, at: Date.now(), p });
  return p;
}

export default definePlugin({
  surfaces: {
    online(
      ctx: ProjectCtx,
      mount: unknown,
      props?: { owner?: { projectId?: string; stage?: StageRunSummary } },
    ) {
      const stage = props?.owner?.stage;
      return mountRelease(
        ctx,
        mount as HTMLElement,
        props?.owner?.projectId ?? "",
        `${stage?.status ?? ""}:${stage?.versionId ?? ""}`,
      );
    },
  },
});

export function mountRelease(
  ctx: ProjectCtx,
  root: HTMLElement,
  projectId: string,
  key = "",
): () => void {
  const doc = root.ownerDocument;
  const style = doc.createElement("style");
  style.textContent = STYLE;
  const line = doc.createElement("span");
  line.className = "rl-line none";
  const dot = doc.createElement("i");
  dot.className = "rl-dot";
  dot.setAttribute("aria-hidden", "true");
  const text = doc.createElement("span");
  line.append(dot, text);
  line.hidden = true;
  root.append(style, line);

  let alive = true;
  void fetchRelease(ctx, projectId, key).then((r) => {
    if (!alive || !r) return;
    const l = releaseLine(r);
    text.textContent = l.text;
    line.title = l.title;
    line.className = `rl-line${!r.online ? " none" : l.behind > 0 ? " behind" : ""}`;
    line.setAttribute(
      "aria-label",
      `${l.text}${l.behind > 0 ? `，${l.behind} 个专题还没装正式版` : ""}`,
    );
    line.hidden = false;
  });

  return () => {
    alive = false;
    style.remove();
    line.remove();
  };
}
