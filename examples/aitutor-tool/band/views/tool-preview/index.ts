/**
 * 教具预览宿主（查看器，bundle 产物用）。业务教具是要宿主注入运行环境的微前端子应用：这里在 sandbox iframe 里
 * 起一个兼容宿主（./host-page.ts），按场景用例逐步下发指令，收状态与报错。
 * - 用例切换、重置、上一步（重置后重放）、下一步、全部运行；每步等教具回执（`onActionExecuted`），超时算报错。
 * - 意见：指令一步上「提意见」挂 `step` 锚点；标注模式（项目页的「标注」开关，快捷键 C）里点教具元素挂 `element`
 *   锚点，带源码戳与选择器，交给 Agent 时它知道改哪个文件哪一行。报错一键开线程交给 Rondo（`runtime-error`）。
 * - 意见编号由锁定的评论插件画：登记锚点宿主，`locate` 给出步骤行或 iframe 里元素的位置（iframe 报回、这里换算）。
 * 纯 DOM，只用公开 ctx；样式只用 Band Design token，教具里的颜色按 Band 当前主题下发。
 */
import { canComment as commentAllowed } from "@kanyun-ai-infra/band-plugin-react/comment-gate";
import {
  type Anchor,
  type AnchorPlace,
  type AnchorRect,
  EVENT_GROUPS,
  type ProjectCtx,
  type Version,
  definePlugin,
  defineScopeState,
} from "@kanyun-ai-infra/band-plugin-sdk";
import { type FromHost, type PickedTarget, type ToHost, hostPage } from "./host-page.ts";
import {
  type ToolCase,
  type ToolManifest,
  casePaths,
  elementPayload,
  parseCase,
  parseManifest,
  resolveElement,
  resolveStep,
  stepPayload,
  stepText,
} from "./model.ts";

export * from "./model.ts";
export { hostPage, TOOL_EVENTS } from "./host-page.ts";

/** 一步等教具回执的上限（业务预览宿主同样是 4 秒）。 */
const ACK_TIMEOUT = 4000;
/** 通道日志最多留几行。 */
const LOG_MAX = 40;

const STYLE = `
.tp-root { display: grid; gap: 10px; padding: 12px; min-width: 0; font-size: var(--fs-ui); color: var(--ink); }
.tp-root [hidden] { display: none !important; }
.tp-bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; min-width: 0; }
.tp-bar .tp-gap { flex: 1; }
.tp-cases { max-width: 100%; overflow-x: auto; }
.tp-ctl { display: inline-flex; gap: 4px; flex-wrap: wrap; }
.tp-err.btn { background: var(--bad-soft); color: var(--bad); }
.tp-body { display: grid; grid-template-columns: minmax(0, 1fr) minmax(240px, 300px); gap: 12px; align-items: start; }
@container (max-width: 760px) { .tp-body { grid-template-columns: minmax(0, 1fr); } }
.tp-stage { display: grid; gap: 8px; padding: 10px; border-radius: var(--r-lg); background: var(--panel);
  box-shadow: var(--shadow-card); min-width: 0; }
.tp-head { display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; font-size: var(--fs-dense); color: var(--muted); }
.tp-head strong { color: var(--ink); font-size: var(--fs-row); font-weight: 600; }
.tp-head code { font-family: var(--mono); font-size: var(--fs-meta); }
.tp-frame { position: relative; border-radius: var(--r); background: var(--sunk); min-height: 200px; }
.tp-frame iframe { display: block; width: 100%; height: 260px; border: 0; border-radius: var(--r); background: transparent; }
.tp-frame:where(.half) iframe { width: 50%; min-width: 280px; }
.tp-frame:where(.annotating) { outline: 2px solid var(--accent); outline-offset: 0; }
.tp-veil { position: absolute; inset: 0; display: grid; place-items: center; color: var(--muted); font-size: var(--fs-dense); }
.tp-desc { margin: 0; font-size: var(--fs-dense); color: var(--muted); }
.tp-side { display: grid; gap: 12px; min-width: 0; }
.tp-sec { display: grid; gap: 6px; min-width: 0; }
.tp-sec h4 { margin: 0; font-size: var(--fs-caption); letter-spacing: .08em; color: var(--muted); font-weight: 500; }
.tp-steps { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
.tp-step { position: relative; display: grid; grid-template-columns: 20px minmax(0, 1fr) auto; gap: 2px 8px; align-items: start;
  padding: 6px 8px; border-radius: var(--r); cursor: pointer; }
.tp-step:where(:hover) { background: var(--fill); }
.tp-step:where([aria-current="step"]) { background: var(--accent-soft); }
.tp-step:focus-visible { outline: 2px solid var(--accent); outline-offset: 0; }
.tp-step .tp-n { font-family: var(--mono); font-size: var(--fs-caption); color: var(--muted); line-height: 20px; text-align: right; }
.tp-step:where(.done) .tp-n { color: var(--ok); }
.tp-step:where(.error) .tp-n { color: var(--bad); }
.tp-step code { font-family: var(--mono); font-size: var(--fs-meta); line-height: 20px; overflow-wrap: anywhere; }
.tp-step small { grid-column: 2; font-size: var(--fs-meta); color: var(--muted); }
.tp-step:where(.error) small { color: var(--bad); }
.tp-step .tp-add { grid-row: 1; grid-column: 3; opacity: 0; }
.tp-step:where(:hover, :focus-within) .tp-add { opacity: 1; }
.tp-step .tp-add:disabled { opacity: 0 !important; }
@media (hover: none) { .tp-step .tp-add { opacity: 1; } }
.tp-pre { margin: 0; padding: 8px 10px; border-radius: var(--r); background: var(--sunk); font-family: var(--mono); font-size: var(--fs-caption);
  line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; max-height: 160px; overflow: auto; color: var(--ink); }
.tp-log { list-style: none; margin: 0; padding: 0; font-family: var(--mono); font-size: var(--fs-caption); line-height: 1.6; color: var(--muted);
  max-height: 140px; overflow: auto; }
.tp-log li:where(.bad) { color: var(--bad); }
.tp-log li:where(.out) { color: var(--accent-text); }
.tp-empty { margin: 0; color: var(--muted); font-size: var(--fs-dense); }
`;

/** 教具里用的 `--ds-*` 设计变量从 Band 的 token 取（业务设计系统同样是语义 token），主题切换时重发。 */
const THEME_MAP: Record<string, string> = {
  "--ds-ink": "--ink",
  "--ds-muted": "--muted",
  "--ds-accent": "--accent",
  "--ds-accent-soft": "--accent-soft",
  "--ds-bg": "--sunk",
  "--ds-radius": "--r-sm",
  "--ds-leaf": "--ok",
  "--ds-trunk": "--warn",
  "--fs-body": "--fs-body",
  "--fs-lead": "--fs-lead",
  "--fs-ui": "--fs-ui",
};

/** 自注册锚点的完整类型名，每个项目作用域注册一次。 */
const kinds = defineScopeState((ctx: ProjectCtx) => {
  /** 按版本缓存用例：解析锚点要读那个版本的文件。 */
  const cache = new Map<string, Promise<Map<string, ToolCase> | null>>();
  const casesOf = (version: Version, readFile: (path: string) => Promise<Uint8Array>) => {
    let p = cache.get(version.id);
    if (!p) {
      p = readCases(version, readFile).catch(() => null);
      cache.set(version.id, p);
    }
    return p;
  };
  return {
    step: ctx.anchors.register("step", {
      async resolve(payload, version, readFile) {
        const cases = await casesOf(version, readFile);
        return cases ? resolveStep(payload, cases) : null;
      },
      label: (p) => (typeof p.label === "string" ? p.label : "指令"),
    }),
    element: ctx.anchors.register("element", {
      async resolve(payload, version, readFile) {
        const cases = await casesOf(version, readFile);
        return cases ? resolveElement(payload, cases) : null;
      },
      label: (p) => (typeof p.label === "string" ? p.label : "教具元素"),
    }),
  };
});

async function readCases(
  version: Version,
  readFile: (path: string) => Promise<Uint8Array>,
): Promise<Map<string, ToolCase>> {
  const dec = new TextDecoder();
  const list = await Promise.all(
    casePaths(version.entries.map((e) => e.path)).map(async (p) =>
      parseCase(p, dec.decode(await readFile(p))),
    ),
  );
  return new Map(list.map((c) => [c.id, c]));
}

export default definePlugin({
  scopes: {
    project(ctx) {
      kinds.of(ctx);
      return undefined;
    },
  },
  surfaces: {
    tool(ctx: ProjectCtx, mount: unknown, props?: { owner?: { artifactId?: string } }) {
      return mountToolPreview(ctx, mount as HTMLElement, props?.owner?.artifactId);
    },
  },
});

interface LogLine {
  dir: "in" | "out" | "bad";
  text: string;
}

interface PreviewError {
  code: string;
  message: string;
  caseId: string;
  /** 出错时已执行到第几步（报错那一步从 1 数）；0 = 渲染时。 */
  step: number;
}

export function mountToolPreview(
  ctx: ProjectCtx,
  root: HTMLElement,
  artifactId?: string,
): () => void {
  const doc = root.ownerDocument;
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const button = (cls: string, text: string, label?: string) => {
    const b = el("button", cls, text);
    b.type = "button";
    if (label) b.setAttribute("aria-label", label);
    return b;
  };
  const kind = kinds.of(ctx);

  const style = el("style");
  style.textContent = STYLE;
  const view = el("div", "tp-root");
  view.style.containerType = "inline-size";
  view.setAttribute("aria-label", "教具预览");
  root.append(style, view);

  // ── 骨架 ──
  const bar = el("div", "tp-bar");
  const tabs = el("div", "tabs tp-cases");
  tabs.setAttribute("role", "tablist");
  tabs.setAttribute("aria-label", "场景用例");
  const ctl = el("div", "tp-ctl");
  const resetBtn = button("btn sm ghost", "重置", "重置到初始");
  const prevBtn = button("btn sm ghost", "‹ 上一步");
  const nextBtn = button("btn sm", "下一步 ›");
  const allBtn = button("btn sm ghost", "全部运行");
  ctl.append(resetBtn, prevBtn, nextBtn, allBtn);
  const errBtn = button("btn sm tp-err", "");
  errBtn.hidden = true;
  bar.append(tabs, el("span", "tp-gap"), errBtn, ctl);

  const body = el("div", "tp-body");
  const stage = el("section", "tp-stage");
  stage.setAttribute("aria-label", "教具");
  const head = el("div", "tp-head");
  const frameBox = el("div", "tp-frame");
  const iframe = el("iframe");
  iframe.title = "教具预览";
  // 只给脚本：不同源，教具碰不到 Band 页面、cookie 与凭据
  iframe.setAttribute("sandbox", "allow-scripts");
  const veil = el("div", "tp-veil", "加载中…");
  frameBox.append(iframe, veil);
  const desc = el("p", "tp-desc");
  stage.append(head, frameBox, desc);

  const side = el("div", "tp-side");
  const stepsSec = el("section", "tp-sec");
  const stepsTitle = el("h4", undefined, "指令");
  const steps = el("ol", "tp-steps");
  steps.setAttribute("aria-label", "用例指令");
  stepsSec.append(stepsTitle, steps);
  const stateSec = el("section", "tp-sec");
  const stateBox = el("pre", "tp-pre", "（还没有状态）");
  stateSec.append(el("h4", undefined, "教具状态 state-committed"), stateBox);
  const logSec = el("section", "tp-sec");
  const log = el("ol", "tp-log");
  log.setAttribute("aria-label", "通道消息");
  logSec.append(el("h4", undefined, "通道"), log);
  side.append(stepsSec, stateSec, logSec);
  body.append(stage, side);
  view.append(bar, body);

  // ── 状态 ──
  const version: Version | null = ctx.version.current();
  let alive = true;
  let manifest: ToolManifest | null = null;
  let source = "";
  let cases: ToolCase[] = [];
  let current: ToolCase | null = null;
  /** 已执行的步数（0 = 刚渲染）。 */
  let executed = 0;
  /** 换用例、重置时加一；旧的回执与运行丢掉。 */
  let epoch = 0;
  let busy = false;
  let hostReady = false;
  let toolReady = false;
  let latestId: string | null = null;
  let errors: PreviewError[] = [];
  let lines: LogLine[] = [];
  const pending = new Map<string, (ok: boolean) => void>();
  let uuidSeq = 0;
  /** iframe 报回的元素位置（按锚点 id），null = 这一版里找不到。 */
  const rects = new Map<string, AnchorRect | null>();
  /** 交给 iframe 跟踪的元素：锚点 id → 选择器。 */
  const tracked = new Map<string, string>();
  const layoutListeners = new Set<() => void>();
  const notify = () => {
    for (const fn of [...layoutListeners]) fn();
  };
  const stepRows: HTMLElement[] = [];

  const post = (m: ToHost) => iframe.contentWindow?.postMessage(m, "*");
  // 历史版本也能提意见，锚点在正在看的版本（DESIGN.md「没权限：藏还是置灰」）；判定只在 comment-gate
  const canComment = () => version !== null && commentAllowed(ctx);

  const pushLog = (line: LogLine) => {
    lines = [...lines, line].slice(-LOG_MAX);
    const li = el("li", line.dir === "in" ? undefined : line.dir, line.text);
    log.append(li);
    while (log.children.length > LOG_MAX) log.firstElementChild?.remove();
    log.scrollTop = log.scrollHeight;
  };

  const theme = () => {
    const cs = doc.defaultView?.getComputedStyle(root);
    const out: Record<string, string> = {};
    for (const [to, from] of Object.entries(THEME_MAP)) {
      const v = cs?.getPropertyValue(from).trim();
      if (v) out[to] = v;
    }
    return out;
  };

  const drawHead = () => {
    head.replaceChildren();
    if (!manifest) return;
    const width = manifest.coursewarePlacement?.width;
    head.append(
      el("strong", undefined, manifest.name),
      el("code", undefined, `v${manifest.version}`),
      el(
        "span",
        undefined,
        `${manifest.appName} · ${Array.isArray(width) ? width.join(" / ") : (width ?? "full-row")}`,
      ),
    );
    if (latestId !== null && version && latestId !== version.id)
      head.append(el("span", undefined, "正在看旧版本"));
    frameBox.classList.toggle("half", width === "half-row");
  };

  const drawTabs = () => {
    tabs.replaceChildren(
      ...cases.map((c) => {
        const b = button("", c.name);
        b.setAttribute("role", "tab");
        b.setAttribute("aria-selected", String(c === current));
        b.title = c.description;
        b.addEventListener("click", () => {
          if (c !== current) void selectCase(c);
        });
        return b;
      }),
    );
  };

  const drawSteps = () => {
    stepRows.length = 0;
    if (!current) {
      steps.replaceChildren();
      return;
    }
    const c = current;
    stepsTitle.textContent = `指令 · ${executed}/${c.steps.length}`;
    steps.replaceChildren(
      ...c.steps.map((s, i) => {
        const li = el("li", "tp-step");
        const err = errors.find((e) => e.caseId === c.id && e.step === i + 1);
        if (i < executed) li.classList.add(err ? "error" : "done");
        if (i === executed) li.setAttribute("aria-current", "step");
        li.tabIndex = 0;
        li.setAttribute("aria-label", `第 ${i + 1} 步 ${stepText(s)}`);
        li.append(
          el("span", "tp-n", i < executed ? (err ? "✕" : "✓") : String(i + 1)),
          el("code", undefined, stepText(s)),
        );
        const add = button("btn sm tp-add", "提意见", `在第 ${i + 1} 步上提意见`);
        add.disabled = !canComment();
        add.addEventListener("click", (e) => {
          e.stopPropagation();
          ctx.threads.openAt(ctx.anchors.make("step", { ...stepPayload(c, i) }, stepText(s)));
        });
        li.append(add);
        if (err) li.append(el("small", undefined, err.message));
        else if (s.note) li.append(el("small", undefined, s.note));
        // 点一行：跑到这一步之后（往回点就重置后重放）
        const go = () => void runTo(i + 1);
        li.addEventListener("click", go);
        li.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            go();
          }
        });
        stepRows.push(li);
        return li;
      }),
    );
    desc.textContent = c.description;
    drawControls();
    notify();
  };

  const drawControls = () => {
    const total = current?.steps.length ?? 0;
    const ready = toolReady && !busy;
    resetBtn.disabled = !ready || executed === 0;
    prevBtn.disabled = !ready || executed === 0;
    nextBtn.disabled = !ready || executed >= total;
    allBtn.disabled = !ready || executed >= total;
    errBtn.hidden = errors.length === 0;
    errBtn.textContent = `预览报错 ${errors.length}`;
    errBtn.title = "在最近一条报错上开线程，交给 Rondo 修";
  };

  // ── 运行 ──
  const load = () => {
    if (!hostReady || !manifest || !current) return;
    epoch++;
    executed = 0;
    toolReady = false;
    for (const [, done] of pending) done(false);
    pending.clear();
    rects.clear();
    stateBox.textContent = "（还没有状态）";
    veil.hidden = false;
    veil.textContent = "加载中…";
    post({
      tp: 1,
      type: "load",
      source,
      appName: manifest.appName,
      elementId: "preview-1",
      initData: current.initData,
      theme: theme(),
    });
    post({ tp: 1, type: "annotate", on: ctx.anchors.annotating.get() && canComment() });
    drawSteps();
  };

  const step = (): Promise<boolean> => {
    const c = current;
    if (!c || executed >= c.steps.length) return Promise.resolve(false);
    const s = c.steps[executed];
    if (!s) return Promise.resolve(false);
    const uuid = `preview-${++uuidSeq}`;
    const mine = epoch;
    pushLog({ dir: "out", text: `→ action ${stepText(s)}` });
    return new Promise<boolean>((resolve) => {
      const timer = doc.defaultView?.setTimeout(() => {
        if (!pending.delete(uuid)) return;
        fail(
          { code: "ACK_TIMEOUT", message: `${s.action} ${ACK_TIMEOUT / 1000} 秒内没有回执` },
          executed + 1,
        );
        resolve(false);
      }, ACK_TIMEOUT);
      pending.set(uuid, (ok) => {
        doc.defaultView?.clearTimeout(timer);
        resolve(ok && mine === epoch);
      });
      post({ tp: 1, type: "action", action: s.action, payload: s.attrs ?? {}, uuid });
    }).then((ok) => {
      if (mine !== epoch) return false;
      executed++;
      drawSteps();
      syncTracking();
      return ok;
    });
  };

  /** 跑到「已执行 n 步」：往回就重置后重放。 */
  /** 中途换用例、重置（epoch 变了）或卸载就停，不把新用例跑到旧目标。 */
  const runTo = async (n: number) => {
    if (!current || busy) return;
    if (n < executed) load();
    await whenReady();
    const mine = epoch;
    if (!alive) return;
    busy = true;
    drawControls();
    try {
      while (alive && mine === epoch && current && executed < n) {
        await step();
      }
    } finally {
      busy = false;
      if (alive) drawControls();
    }
  };

  let readyWaiters: (() => void)[] = [];
  const whenReady = () =>
    toolReady ? Promise.resolve() : new Promise<void>((r) => readyWaiters.push(r));

  const fail = (e: { code: string; message: string }, stepNo: number) => {
    if (!current) return;
    errors = [...errors, { ...e, caseId: current.id, step: stepNo }];
    pushLog({ dir: "bad", text: `✕ ${e.message}` });
    drawControls();
  };

  const selectCase = async (c: ToolCase) => {
    current = c;
    drawTabs();
    load();
  };

  // ── iframe 消息 ──
  const onMessage = (e: MessageEvent) => {
    if (e.source !== iframe.contentWindow) return;
    const m = e.data as FromHost;
    if (!m || m.tp !== 1) return;
    switch (m.type) {
      case "ready-host":
        hostReady = true;
        load();
        break;
      case "ready":
        break;
      case "height":
        iframe.style.height = `${Math.max(200, Math.min(m.height, 640))}px`;
        notify();
        break;
      case "ack":
        pending.get(m.uuid)?.(true);
        pending.delete(m.uuid);
        break;
      case "error": {
        // 带 uuid 的是那一步的报错：这一步算执行过（带错），不再等回执，免得超时再记一条
        const done = m.uuid ? pending.get(m.uuid) : undefined;
        fail(m, toolReady ? executed + 1 : 0);
        if (m.uuid && done) {
          pending.delete(m.uuid);
          done(true);
        }
        break;
      }
      case "event": {
        if (m.name === "render-complete") {
          toolReady = true;
          veil.hidden = true;
          const w = readyWaiters;
          readyWaiters = [];
          for (const r of w) r();
          drawControls();
          syncTracking();
        } else if (m.name === "render-error") {
          const msg = (m.payload as { message?: string } | null)?.message ?? "渲染失败";
          veil.textContent = `渲染失败：${msg}`;
          fail({ code: "RENDER", message: msg }, executed);
        } else if (m.name === "state-committed") {
          const state = (m.payload as { state?: unknown } | null)?.state ?? m.payload;
          stateBox.textContent = JSON.stringify(state, null, 2);
        }
        pushLog({ dir: "in", text: `← ${m.name}` });
        break;
      }
      case "pick":
        onPick(m.target);
        break;
      case "layout":
        for (const [id, r] of Object.entries(m.rects)) rects.set(id, r);
        notify();
        break;
    }
  };
  doc.defaultView?.addEventListener("message", onMessage);

  const onPick = (t: PickedTarget) => {
    if (!current || !canComment()) return;
    const payload = elementPayload(current, executed, t);
    ctx.threads.openAt(ctx.anchors.make("element", { ...payload }, t.text || t.toolId));
  };

  // ── 锚点宿主 ──
  const isMine = (a: Anchor) => a.kind === kind.step || a.kind === kind.element;
  /** 当前画面上该跟踪的元素锚点交给 iframe。 */
  const syncTracking = () => {
    post({
      tp: 1,
      type: "track",
      items: [...tracked].map(([id, selector]) => ({ id, selector })),
    });
  };
  const rel = (r: DOMRect, base: DOMRect): AnchorRect => ({
    x: r.left - base.left,
    y: r.top - base.top,
    width: r.width,
    height: r.height,
  });
  const locate = (a: Anchor): AnchorPlace => {
    if (!isMine(a)) return { at: "none" };
    const p = a.payload;
    const c = cases.find((x) => x.id === p.caseId);
    if (!c) return cases.length === 0 ? { at: "pending" } : { at: "none" };
    if (a.kind === kind.step) {
      const i = typeof p.step === "number" ? p.step : -1;
      if (!resolveStep(p, new Map([[c.id, c]]))) return { at: "none" };
      if (c !== current) return { at: "elsewhere" };
      const row = stepRows[i];
      if (!row) return { at: "pending" };
      return {
        at: "rects",
        rects: [rel(row.getBoundingClientRect(), root.getBoundingClientRect())],
      };
    }
    if (!resolveElement(p, new Map([[c.id, c]]))) return { at: "none" };
    if (c !== current || p.step !== executed || !toolReady) return { at: "elsewhere" };
    if (!tracked.has(a.id)) {
      tracked.set(a.id, String(p.selector));
      syncTracking();
      return { at: "pending" };
    }
    if (!rects.has(a.id)) return { at: "pending" };
    const r = rects.get(a.id);
    if (!r) return { at: "none" };
    const f = rel(iframe.getBoundingClientRect(), root.getBoundingClientRect());
    return {
      at: "rects",
      rects: [{ x: f.x + r.x, y: f.y + r.y, width: r.width, height: r.height }],
    };
  };

  const reveal = async (a: Anchor): Promise<boolean> => {
    if (!isMine(a)) return false;
    const c = cases.find((x) => x.id === a.payload.caseId);
    if (!c) return false;
    if (c !== current) {
      await selectCase(c);
      await whenReady();
    }
    if (
      a.kind === kind.element &&
      typeof a.payload.step === "number" &&
      a.payload.step !== executed
    ) {
      await runTo(a.payload.step);
    }
    if (!alive) return false;
    if (a.kind === kind.step && typeof a.payload.step === "number") {
      stepRows[a.payload.step]?.scrollIntoView?.({ block: "nearest" });
    } else frameBox.scrollIntoView?.({ block: "nearest" });
    notify();
    return locate(a).at !== "none";
  };

  const cleanups: (() => void)[] = [
    ctx.anchors.host({
      kinds: [kind.step, kind.element],
      locate,
      reveal,
      onLayout(fn) {
        layoutListeners.add(fn);
        return () => layoutListeners.delete(fn);
      },
      annotate: true,
    }),
    ctx.anchors.annotating.subscribe((on) => {
      frameBox.classList.toggle("annotating", on);
      post({ tp: 1, type: "annotate", on: on && canComment() });
    }),
    ...EVENT_GROUPS.versions.map((p) => ctx.events.subscribe(p, () => void loadLatest())),
  ];

  // 主题：根元素的 data-theme 或系统深浅色变了，重发 token
  const resend = () => post({ tp: 1, type: "theme", theme: theme() });
  const mo = new (doc.defaultView?.MutationObserver ?? MutationObserver)(resend);
  mo.observe(doc.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "class", "style"],
  });
  const mq = doc.defaultView?.matchMedia?.("(prefers-color-scheme: dark)");
  mq?.addEventListener?.("change", resend);
  cleanups.push(() => {
    mo.disconnect();
    mq?.removeEventListener?.("change", resend);
  });
  const ro = doc.defaultView?.ResizeObserver
    ? new doc.defaultView.ResizeObserver(() => notify())
    : null;
  ro?.observe(view);
  cleanups.push(() => ro?.disconnect());

  resetBtn.addEventListener("click", () => {
    load();
  });
  prevBtn.addEventListener("click", () => void runTo(Math.max(0, executed - 1)));
  nextBtn.addEventListener("click", () => void runTo(executed + 1));
  allBtn.addEventListener("click", () => void runTo(current?.steps.length ?? 0));
  errBtn.addEventListener("click", () => {
    const e = errors.at(-1);
    // 报错直接交给 Agent 修，推动流程：仍只在最新版上（历史版本的报错可能早已修掉）
    if (!e || !canComment() || version === null || latestId !== version.id) return;
    const c = cases.find((x) => x.id === e.caseId);
    const page = `${c?.name ?? e.caseId} · ${e.step === 0 ? "渲染" : `第 ${e.step} 步`}`;
    ctx.threads.openAt(
      ctx.anchors.make(
        "runtime-error",
        { label: `报错：${e.message.slice(0, 40)}`, page, errorKind: e.code, message: e.message },
        e.message,
      ),
      { draft: `教具在「${page}」报错：${e.message}\n请修复。`, handToAgent: true },
    );
  });

  const loadLatest = async () => {
    if (!artifactId && !version) return;
    try {
      const list = await ctx.version.list(artifactId ?? version?.artifactId ?? "");
      if (!alive) return;
      latestId = list.at(-1)?.id ?? null;
    } catch {
      return;
    }
    drawHead();
    drawSteps();
  };

  // ── 读版本 ──
  const start = async () => {
    if (!version) {
      veil.textContent = "没有可预览的版本";
      return;
    }
    const dec = new TextDecoder();
    try {
      manifest = parseManifest(dec.decode(await ctx.version.readFile("manifest.json")));
      source = dec.decode(await ctx.version.readFile(manifest.entry));
      cases = [...(await readCases(version, (p) => ctx.version.readFile(p))).values()];
    } catch (e) {
      veil.textContent = `读不了构建产物：${e instanceof Error ? e.message : e}`;
      return;
    }
    if (!alive) return;
    if (cases.length === 0) {
      veil.textContent = "这个版本里没有场景用例（cases/*.json）";
      drawHead();
      return;
    }
    current = cases[0] ?? null;
    drawHead();
    drawTabs();
    drawSteps();
    iframe.srcdoc = hostPage();
    await loadLatest();
  };
  void start();

  return () => {
    alive = false;
    // 让在途的步骤、等渲染的 reveal / runTo 都收场：epoch 变了，步骤的后续不再画
    epoch++;
    doc.defaultView?.removeEventListener("message", onMessage);
    for (const off of cleanups) off();
    for (const [, done] of pending) done(false);
    pending.clear();
    const w = readyWaiters;
    readyWaiters = [];
    for (const r of w) r();
    style.remove();
    view.remove();
  };
}
