/**
 * 合规清单：扫当前版本里的外部文档快照，按类列出命中。
 * - 点一项：共享选中设成该处的 `external-block` 锚点，原文查看器滚到那一段并高亮。
 * - 「开线程」：`ctx.anchors.make` + `ctx.threads.openAt`，意见挂在原文那几个字上；
 *   已经有人就这几个字开过线程的，显示意见编号，点开那条线程，不重复开。
 * 快照格式来自平台（`ExternalSnapshotSchema`），不依赖查看器插件的代码。纯 DOM，只用公开 ctx。
 */
import { canComment as commentAllowed } from "@kanyun-ai-infra/band-plugin-react/comment-gate";
import {
  type Anchor,
  EVENT_GROUPS,
  EXTERNAL_SNAPSHOT_MIME,
  ExternalSnapshotSchema,
  type ProjectCtx,
  type ThreadView,
  type Version,
  definePlugin,
} from "@kanyun-ai-infra/band-plugin-sdk";
import { CATEGORY_TITLE, type Category, type Hit, scan } from "./rules.ts";

export * from "./rules.ts";

const STYLE = `
.cc-root { display: grid; gap: 10px; padding: 12px; min-width: 0; }
.cc-root [hidden] { display: none; }
.cc-sum { margin: 0; font-size: var(--fs-dense); color: var(--muted); }
.cc-group { display: grid; gap: 4px; }
.cc-group h3 { margin: 0; font-size: var(--fs-dense); font-weight: 600; color: var(--muted); }
.cc-hit { display: grid; grid-template-columns: 1fr auto; gap: 2px 8px; align-items: center; padding: 8px 10px;
  border-radius: var(--r); background: var(--panel); box-shadow: var(--shadow-card); cursor: pointer; }
.cc-hit[aria-selected="true"] { outline: 2px solid var(--accent); outline-offset: 0; }
.cc-hit q { font-size: var(--fs-row); color: var(--ink); quotes: none; }
.cc-hit q mark { background: var(--accent-soft, var(--fill-2)); color: inherit; border-radius: var(--r-sm); }
.cc-hit small { grid-column: 1; font-size: var(--fs-meta); color: var(--muted); }
.cc-hit button { grid-row: 1 / span 2; grid-column: 2; }
.cc-hit button.cc-pin { background: var(--accent); color: var(--accent-ink); font-weight: 700; }
`;

/** 命中前后各带几个字的上下文。 */
const CONTEXT = 8;

export default definePlugin({
  surfaces: {
    checklist(ctx: ProjectCtx, mount: unknown) {
      return mountChecklist(ctx, mount as HTMLElement);
    },
  },
});

interface Located extends Hit {
  path: string;
  /** 所在块的全文，用来截上下文。 */
  text: string;
}

export function mountChecklist(ctx: ProjectCtx, root: HTMLElement): () => void {
  const doc = root.ownerDocument;
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const style = el("style");
  style.textContent = STYLE;
  const view = el("div", "cc-root");
  view.setAttribute("aria-label", "合规清单");
  const sum = el("p", "cc-sum");
  sum.setAttribute("role", "status");
  const list = el("div");
  view.append(sum, list);
  root.append(style, view);

  let alive = true;
  let gen = 0;
  let version: Version | null = null;
  let hits: Located[] = [];
  let threads: ThreadView[] = [];
  /** 产物的最新版本 id：只为标出「正在看旧版本」；历史版本也能开线程（与查看器一致，判定在 comment-gate）。 */
  let latestId: string | null = null;
  /** 正在扫快照：这期间线程变动只记下，等扫完一起画，免得用空清单画出「没有问题」。 */
  let scanning = false;
  let selected: string | null = null;
  const keyOf = (h: Pick<Located, "path" | "blockId" | "start" | "end">) =>
    `${h.path}#${h.blockId}:${h.start}-${h.end}`;

  const anchorOf = (h: Located): Anchor =>
    ctx.anchors.make(
      "external-block",
      {
        path: h.path,
        blockId: h.blockId,
        start: h.start,
        end: h.end,
        quote: h.quote,
        label: h.quote || h.blockId,
      },
      h.quote,
    );

  /**
   * 已经盖住这处的线程：同文件、同块，线程原文在这一版里的位置与命中区间重叠
   * （法务圈「全网最低价」，清单命中「最低」）。原文按开线程时的区间核对，挪了位置取离原位置最近的一处，
   * 与查看器的落点规则一致；整块的意见不算，关掉的也不算，可以再开。
   */
  const threadOf = (h: Located) =>
    threads.find((t) => {
      if (t.status === "resolved" || t.anchor.kind !== "external-block") return false;
      const { path, blockId, quote, start } = t.anchor.payload;
      if (path !== h.path || blockId !== h.blockId || typeof quote !== "string" || !quote)
        return false;
      const from = typeof start === "number" ? start : 0;
      let at = -1;
      for (let i = h.text.indexOf(quote); i !== -1; i = h.text.indexOf(quote, i + 1)) {
        if (at === -1 || Math.abs(i - from) < Math.abs(at - from)) at = i;
      }
      return at !== -1 && at < h.end && h.start < at + quote.length;
    });

  const draw = () => {
    if (!version) {
      sum.textContent = "没有可检查的版本";
      list.replaceChildren();
      return;
    }
    if (hits.length === 0) {
      sum.textContent = "没有发现极限词、效果承诺或价格标注问题";
      list.replaceChildren();
      return;
    }
    sum.textContent = `${hits.length} 处待法务确认${latestId !== version.id ? "（正在看旧版本）" : ""}`;
    const groups = new Map<Category, Located[]>();
    for (const h of hits) groups.set(h.category, [...(groups.get(h.category) ?? []), h]);
    list.replaceChildren(
      ...[...groups].map(([category, items]) => {
        const group = el("section", "cc-group");
        group.append(el("h3", undefined, `${CATEGORY_TITLE[category]} · ${items.length}`));
        for (const h of items) group.append(row(h));
        return group;
      }),
    );
  };

  const row = (h: Located) => {
    const item = el("div", "cc-hit");
    item.dataset.key = keyOf(h);
    item.setAttribute("role", "option");
    item.setAttribute("aria-selected", String(selected === keyOf(h)));
    const q = el("q");
    const from = Math.max(0, h.start - CONTEXT);
    const to = Math.min(h.text.length, h.end + CONTEXT);
    q.append(
      `${from > 0 ? "…" : ""}${h.text.slice(from, h.start)}`,
      el("mark", undefined, h.quote),
      `${h.text.slice(h.end, to)}${to < h.text.length ? "…" : ""}`,
    );
    item.append(q, el("small", undefined, h.note));
    const existing = threadOf(h);
    const btn = existing
      ? el("button", "btn sm cc-pin", `#${existing.mark}`)
      : el("button", "btn sm", "评论");
    btn.type = "button";
    if (existing) btn.setAttribute("aria-label", `打开意见 #${existing.mark}`);
    else btn.disabled = !commentAllowed(ctx);
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      select(h);
      if (existing) ctx.threads.open(existing.id);
      else ctx.threads.openAt(anchorOf(h));
    });
    item.append(btn);
    item.addEventListener("click", () => select(h));
    return item;
  };

  const select = (h: Located) => {
    selected = keyOf(h);
    ctx.selection.set({ kind: "anchor", anchor: anchorOf(h) });
    for (const n of list.querySelectorAll<HTMLElement>(".cc-hit")) {
      n.setAttribute("aria-selected", String(n.dataset.key === selected));
    }
  };

  const load = async () => {
    const mine = ++gen;
    version = ctx.version.current();
    const v = version;
    hits = [];
    scanning = false;
    selected = null;
    // 旧版本的条目立刻拿掉：在新版本上点它们会造出错版本的锚点
    list.replaceChildren();
    if (!v) return draw();
    scanning = true;
    sum.textContent = "检查中…";
    const paths = v.entries.filter((e) => e.mime === EXTERNAL_SNAPSHOT_MIME).map((e) => e.path);
    const scanFile = async (path: string): Promise<Located[]> => {
      const raw: unknown = JSON.parse(new TextDecoder().decode(await ctx.version.readFile(path)));
      const snap = ExternalSnapshotSchema.parse(raw);
      const text = new Map(snap.blocks.map((b) => [b.id, b.text]));
      return scan(snap.blocks).map((h) => ({ ...h, path, text: text.get(h.blockId) ?? "" }));
    };
    try {
      const [found, current, versions] = await Promise.all([
        Promise.all(paths.map(scanFile)).then((x) => x.flat()),
        ctx.threads.list({ artifactId: v.artifactId }),
        ctx.version.list(v.artifactId),
      ]);
      if (!alive || mine !== gen) return;
      scanning = false;
      hits = found;
      threads = current;
      latestId = versions.at(-1)?.id ?? null;
    } catch (e) {
      if (alive && mine === gen) {
        scanning = false;
        sum.textContent = `读不了快照：${e instanceof Error ? e.message : e}`;
      }
      return;
    }
    draw();
  };

  /** 线程或版本有变动：只重读线程与最新版本，不重扫快照。扫描进行中时交给 load 一起画。 */
  const loadThreads = async () => {
    const v = version;
    if (!v) return;
    const mine = gen;
    const res = await Promise.all([
      ctx.threads.list({ artifactId: v.artifactId }),
      ctx.version.list(v.artifactId),
    ]).catch(() => null);
    if (!alive || mine !== gen || !res) return;
    threads = res[0];
    latestId = res[1].at(-1)?.id ?? null;
    if (!scanning) draw();
  };

  const offs = [
    ctx.version.subscribe(() => void load()),
    ...EVENT_GROUPS.threads.map((p) => ctx.events.subscribe(p, () => void loadThreads())),
    // 出新版本时最新版变了（当前版本没变就不用重扫，换当前版本由 version.subscribe 管）
    ...EVENT_GROUPS.versions.map((p) => ctx.events.subscribe(p, () => void loadThreads())),
    ctx.selection.subscribe(({ value, source }) => {
      if (source === ctx.plugin) return;
      // 别处选了别的东西，这里取消高亮
      selected = null;
      if (value?.kind === "anchor" && value.anchor.kind === "external-block") {
        const p = value.anchor.payload;
        const h = hits.find(
          (x) =>
            x.path === p.path && x.blockId === p.blockId && x.start === p.start && x.end === p.end,
        );
        if (h) selected = keyOf(h);
      }
      for (const n of list.querySelectorAll<HTMLElement>(".cc-hit")) {
        n.setAttribute("aria-selected", String(n.dataset.key === selected));
      }
    }),
  ];
  void load();

  return () => {
    alive = false;
    for (const off of offs) off();
    style.remove();
    view.remove();
  };
}
