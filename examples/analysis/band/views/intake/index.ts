/**
 * 数据分析工坊的「交数据」面板（只用公开 ctx）：
 * 上传一份 csv，或点「用演示数据」，`ctx.propose.deliver` 并进「问题与数据」的新版本（建项目时的 form.json 照搬）。
 * 部署没接入大数据平台 / BI 时，这是数据进来的唯一入口。
 */
import {
  EVENT_GROUPS,
  type ProjectCtx,
  type Version,
  definePlugin,
} from "@kanyun-ai-infra/band-plugin-sdk";
import { SAMPLE_CSV } from "./sample-data.ts";

export { SAMPLE_CSV, SAMPLE_QUESTION } from "./sample-data.ts";

export const DATA_FILE = "data.csv";
/** 报告要在网页里画图，行数太少没有分析价值；上限防止把整库导出来塞进回合。 */
export const MIN_ROWS = 5;
export const MAX_BYTES = 5 * 1024 * 1024;

const STYLE = `
.an-root { display: grid; gap: 10px; padding: 12px; min-width: 0; }
.an-sum { margin: 0; font-size: var(--fs-dense); color: var(--muted); }
.an-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.an-file-name { font-size: var(--fs-dense); color: var(--muted); overflow-wrap: anywhere; min-width: 0; }
`;

/** 校验一份 csv：表头 + 至少 MIN_ROWS 行，返回给人看的原因；通过返回 null。 */
export function csvProblem(text: string): string | null {
  if (new TextEncoder().encode(text).byteLength > MAX_BYTES)
    return "文件超过 5 MB，先在表格软件里筛掉用不到的列和行再交";
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
  const header = lines[0];
  if (!header) return "文件是空的，换一份有表头和数据的 csv";
  if (!header.includes(",") && !header.includes("\t") && !header.includes(";"))
    return "第一行不像表头（没有逗号分隔），确认导出的是 csv";
  if (lines.length - 1 < MIN_ROWS)
    return `数据只有 ${lines.length - 1} 行，至少 ${MIN_ROWS} 行才能分析`;
  return null;
}

export default definePlugin({
  surfaces: {
    intake(ctx: ProjectCtx, mount: unknown) {
      return mountIntake(ctx, mount as HTMLElement);
    },
    // 「收数」阶段的阶段界面（plugin.yaml 的 stage-views）：同一份交数据面板，没交数据时挂到项目主区
    "intake-stage"(ctx: ProjectCtx, mount: unknown) {
      return mountIntake(ctx, mount as HTMLElement);
    },
  },
});

async function sourceVersions(ctx: ProjectCtx) {
  const art = (await ctx.artifacts.list()).find((a) => a.artifactType === "source");
  if (!art) return null;
  return { artifactId: art.id, versions: await ctx.version.list(art.id) };
}

const hasData = (v: Version | undefined) => v?.entries.some((e) => e.path === DATA_FILE) ?? false;

export function mountIntake(ctx: ProjectCtx, root: HTMLElement): () => void {
  const doc = root.ownerDocument;
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const style = el("style");
  style.textContent = STYLE;
  const view = el("div", "an-root");
  view.setAttribute("aria-label", "交数据");
  const status = el("p", "an-sum");
  status.setAttribute("role", "status");
  const file = el("input");
  file.type = "file";
  file.accept = ".csv,text/csv,text/plain";
  // 原生文件框的「选择文件 / 未选择任何文件」跟系统语言走（走查 R2-13）：藏起来，用中文按钮代点、自己写文件名
  file.hidden = true;
  file.tabIndex = -1;
  const pick = el("button", "btn", "选 csv 文件");
  pick.type = "button";
  pick.addEventListener("click", () => file.click());
  const fileName = el("span", "an-file-name", "还没选文件");
  fileName.dataset.fileName = "";
  file.addEventListener("change", () => {
    fileName.textContent = file.files?.[0]?.name ?? "还没选文件";
    syncButtons();
  });
  const picker = el("div", "an-row");
  picker.append(pick, fileName);
  const upload = el("button", "btn primary", "上传这份数据");
  upload.type = "button";
  const demo = el("button", "btn", "用演示数据");
  demo.type = "button";
  const row = el("div", "an-row");
  row.append(upload, demo);
  view.append(status, file, picker, row);
  root.append(style, view);

  let alive = true;
  let busy = false;
  let ready = false;
  let flash = "";
  const allowed = ctx.member.can("submit-change");

  // 「上传这份数据」要先选了文件才亮（走查 R2 P1-6：没选文件时墨色键照亮、点了没反应）；「用演示数据」不等文件
  const syncButtons = () => {
    const off = !allowed || busy || !ready;
    upload.disabled = off || !file.files?.[0];
    demo.disabled = off;
    if (!allowed) {
      upload.title = "没有提交修改的权限";
      demo.title = "没有提交修改的权限";
    } else {
      upload.title = file.files?.[0] ? "" : "先选一个 csv 文件";
    }
  };

  const refresh = async () => {
    const src = await sourceVersions(ctx).catch(() => null);
    if (!alive) return;
    if (!src || src.versions.length === 0) {
      status.textContent =
        "还没有项目的问题：请从工坊页「用这个工坊新建项目」进来，先填分析主题和问题";
      ready = false;
      syncButtons();
      return;
    }
    const base = hasData(src.versions.at(-1))
      ? `已交数据（第 ${src.versions.length} 版）。再交一次会成为新版本`
      : "还没有数据：选一个 csv 上传，或直接用演示数据，交了就开始拆题";
    status.textContent = flash ? `${flash}。${base}` : base;
    ready = true;
    syncButtons();
  };

  const deliver = async (text: string, what: string) => {
    if (busy) return;
    const problem = csvProblem(text);
    if (problem) {
      flash = problem;
      status.textContent = flash;
      return;
    }
    flash = "";
    busy = true;
    syncButtons();
    try {
      const src = await sourceVersions(ctx);
      const base = src?.versions.at(-1);
      if (!src || !base) throw new Error("还没有项目的问题，先从工坊页新建项目");
      const r = await ctx.propose.deliver({
        artifactId: src.artifactId,
        baseVersion: base.id,
        files: [{ path: DATA_FILE, data: new Blob([text], { type: "text/csv" }) }],
      });
      if (!alive) return;
      if (!r.ok) {
        flash =
          r.code === "BASE_MOVED"
            ? "问题与数据刚被别人更新了，刷新后再交"
            : r.code === "BUSY"
              ? "Rondo 正在处理这个项目，等它结束再交"
              : `交数据没成功（${r.code}），重试一次；还不行就联系复核人`;
      } else {
        flash = r.unchanged ? `${what}和上一版一样，没有新版本` : `${what}已进新版本`;
      }
    } catch (e) {
      flash = `交数据没成功：${e instanceof Error ? e.message : e}`;
    } finally {
      busy = false;
      if (alive) await refresh();
    }
  };

  upload.addEventListener("click", () => {
    const f = file.files?.[0];
    if (!f) {
      flash = "还没选文件，先选一个 csv";
      status.textContent = flash;
      return;
    }
    void f.arrayBuffer().then((buf) => {
      let text: string;
      try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(buf);
      } catch {
        flash =
          "文件不是 UTF-8 编码（Excel 导出的 csv 常是 GBK），中文会变乱码；在表格软件里另存为「CSV UTF-8」再交";
        status.textContent = flash;
        return;
      }
      return deliver(text, "刚上传的数据");
    });
  });
  demo.addEventListener("click", () => void deliver(SAMPLE_CSV, "演示数据"));

  const offs = EVENT_GROUPS.versions.map((p) => ctx.events.subscribe(p, () => void refresh()));
  void refresh();
  return () => {
    alive = false;
    for (const off of offs) off();
    style.remove();
    view.remove();
  };
}
