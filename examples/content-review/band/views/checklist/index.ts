/**
 * 内容审校工坊的面板（一个插件两个面板，只用公开 ctx）：
 * - `intake` 交稿：作者粘贴稿子或选一个 .md / .txt 文件，`ctx.propose.deliver` 交成原稿的新版本；
 *   建项目时的表单（稿子类型、稿名）已经是原稿的第一个版本，稿子并进同一版本，`form.json` 照搬。
 * - `checklist` 审校清单：扫当前版本里的 `manuscript.md`，按稿子类型的规则列错别字、口径、事实、缺失项；
 *   点一项在原文那几个字上开线程（`ctx.anchors.make` + `ctx.threads.openAt`），已经开过的显示意见编号。
 * 稿子类型取自原稿里的 `form.json`。规则在 rules.ts。
 */
import { canComment as commentAllowed } from "@kanyun-ai-infra/band-plugin-react/comment-gate";
import {
  type Anchor,
  EVENT_GROUPS,
  type ProjectCtx,
  type ThreadView,
  type Version,
  definePlugin,
} from "@kanyun-ai-infra/band-plugin-sdk";
import {
  CATEGORY_TITLE,
  type Category,
  type Hit,
  VARIANT_TITLE,
  type Variant,
  isVariant,
  scan,
} from "./rules.ts";

export * from "./rules.ts";

export const MANUSCRIPT = "manuscript.md";
/** 交稿面板共享状态的项目级服务 id，对应 plugin.yaml 的 `provides.intake`。 */
const INTAKE_SERVICE = "intake";
const FORM = "form.json";
/** 交稿框字数不够时状态行的开头，只用于拼短稿提示文案。 */
const SHORT_FLASH = "稿子太短";
/** 还没有原稿时状态行写什么（建项目表单都没有，只能从工坊页新建）。 */
const NO_SOURCE = "还没有原稿：请从工坊页「用这个工坊新建项目」进来，先选稿子类型、填稿名";
/** 没有提交修改权限时「交稿」的悬停说明。 */
const NO_PERMISSION = "没有提交修改的权限";
/** 命中前后各带几个字的上下文。 */
const CONTEXT = 8;
/** 锚点 quote 的前后文长度，与官方文字查看器的写法一致。 */
const QUOTE_CONTEXT = 16;

const STYLE = `
.cr-root { display: grid; gap: 10px; padding: 12px; min-width: 0; }
.cr-sum { margin: 0; font-size: var(--fs-dense); color: var(--muted); }
.cr-group { display: grid; gap: 4px; }
.cr-group h3 { margin: 0; font-size: var(--fs-dense); font-weight: 600; color: var(--muted); }
.cr-hit { display: grid; grid-template-columns: 1fr auto; gap: 2px 8px; align-items: center; padding: 8px 10px;
  border-radius: var(--r); background: var(--panel); box-shadow: var(--shadow-card); cursor: pointer; }
.cr-hit[aria-selected="true"] { outline: 2px solid var(--accent); outline-offset: 0; }
.cr-hit q { font-size: var(--fs-row); color: var(--ink); quotes: none; }
.cr-hit q mark { background: var(--accent-soft, var(--fill-2)); color: inherit; border-radius: var(--r-sm); }
.cr-hit small { grid-column: 1; font-size: var(--fs-meta); color: var(--muted); }
.cr-hit button { grid-row: 1 / span 2; grid-column: 2; }
.cr-hit button.cr-pin { background: var(--accent); color: var(--accent-ink); font-weight: 700; }
.cr-form { display: grid; gap: 8px; }
.cr-form textarea { width: 100%; min-width: 0; box-sizing: border-box; min-height: 120px; resize: vertical; }
.cr-file-name { font-size: var(--fs-dense); color: var(--muted); overflow-wrap: anywhere; min-width: 0; }
.cr-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
`;

export default definePlugin({
  // 交稿面板的项目级共享状态：项目页同一屏上可能同时挂着两份（主区的「收稿」阶段界面 + 右栏「交稿」面板），
  // 它们是同一个插件的两次挂载。稿子贴在哪一份、点哪一份的「交稿」，都得交的是同一份稿子——各自一份草稿时
  // 贴在 A、点 B 的按钮，B 看到空框什么都不发，屏幕上也没有报错（线上走查遇到过）。
  scopes: {
    project(ctx) {
      const intake = createIntake(ctx);
      ctx.services.provide(INTAKE_SERVICE, intake.state);
      return intake.dispose;
    },
  },
  surfaces: {
    intake(ctx: ProjectCtx, mount: unknown) {
      return mountIntake(ctx, mount as HTMLElement);
    },
    checklist(ctx: ProjectCtx, mount: unknown) {
      return mountChecklist(ctx, mount as HTMLElement);
    },
    // 「收稿」阶段的阶段界面（plugin.yaml 的 stage-views）：同一份交稿面板，没交稿时挂到项目主区
    "intake-stage"(ctx: ProjectCtx, mount: unknown) {
      return mountIntake(ctx, mount as HTMLElement);
    },
  },
});

function helpers(root: HTMLElement) {
  const doc = root.ownerDocument;
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const style = el("style");
  style.textContent = STYLE;
  return { el, style };
}

const decode = (b: Uint8Array) => new TextDecoder().decode(b);

/** 原稿产物（`artifactType: source`）的全部版本，从旧到新；产物还不存在返回 null。 */
async function sourceVersions(ctx: ProjectCtx) {
  const art = (await ctx.artifacts.list()).find((a) => a.artifactType === "source");
  if (!art) return null;
  return { artifactId: art.id, versions: await ctx.version.list(art.id) };
}

/** 稿子类型：先看当前版本里的 form.json，没有就取原稿最新版本的。读不到返回 null（只用共用规则）。 */
async function readVariant(ctx: ProjectCtx, v: Version): Promise<Variant | null> {
  const parse = async (version: Version) => {
    if (!version.entries.some((e) => e.path === FORM)) return null;
    try {
      const raw: unknown = JSON.parse(
        decode(await ctx.version.readFile(FORM, { versionId: version.id })),
      );
      const variant = (raw as { variant?: unknown } | null)?.variant;
      return isVariant(variant) ? variant : null;
    } catch {
      return null;
    }
  };
  const here = await parse(v);
  if (here) return here;
  const src = await sourceVersions(ctx).catch(() => null);
  const last = src?.versions.at(-1);
  return last ? parse(last) : null;
}

/** 交稿面板画出来要的几项（共享状态的一份快照）。 */
export interface IntakeView {
  /** 正文草稿（同一项目里几份交稿面板共用一份）。 */
  body: string;
  /**
   * 正文被改过多少次（每次 `setBody` 与交稿成功清空都 +1，从不等）。
   * 组字收尾时用它判「组字期间别处有没有改过」：比「值是否相同」可靠——值可能被改成非空又清回原样
   * （ABA），值比对会误判成没改过。
   */
  bodyRev: number;
  /** 选中的文件名；没选时 null。 */
  fileName: string | null;
  /** 状态行文字。 */
  status: string;
  /** 「交稿」能不能点：没有提交修改的权限、交稿在途、还没有原稿时为 false。 */
  canSend: boolean;
  /**
   * 用户点过多少次「交稿」（单调递增，从不等）。
   *
   * 组字收尾时用它判「这段组字期间有没有人点了交稿」：每份挂载在 `compositionstart` 记下当时的
   * 值（基准），收尾只比基准变没变。**不用布尔**——布尔要有人负责清，而「清不掉」（右键、按钮被置灰、
   * 按下后拖出再松手时 `click` 不派发）会把标记留到下一次组字，吞掉用户已上屏的正文
   * 计数器不需要清：新开一段组字自动重置参照点。
   */
  abandonRequests: number;
}

/** 交稿面板的项目级状态（project 作用域里一份，见 {@link INTAKE_SERVICE}）。 */
export interface Intake {
  get(): IntakeView;
  setBody(body: string): void;
  setFile(fileName: string | null): void;
  /**
   * 记一次「用户要交稿了」：让**所有**挂载上正在进行的组字作废（预编辑串永不进共享正文、
   * 永不交出去）。是项目级事实，不看调用方自己有没有在组字 —— 另一份面板的组字也要作废
   * （A 组字、点 B 的「交稿」）。
   */
  requestAbandon(): void;
  submit(): Promise<void>;
  subscribe(fn: () => void): () => void;
}

/**
 * 建一份交稿状态。项目页上同时挂着几份交稿面板时，它们共用这一份（`scopes.project` 里 provide），
 * 所以稿子贴在哪一份、点哪一份的「交稿」，交出去的都是同一份稿子。
 */
export function createIntake(ctx: ProjectCtx): { state: Intake; dispose: () => void } {
  let body = "";
  /** `body` 被改过多少次：单调递增，供组字收尾判「期间有没有别人改过」（值比对会被 ABA 骗）。 */
  let bodyRev = 0;
  /** 用户点过多少次「交稿」：单调递增，供各挂载在组字收尾时比基准（见 {@link IntakeView.abandonRequests}）。 */
  let abandonRequests = 0;
  let fileName: string | null = null;
  /** 上一次交稿的结果，刷新状态行时带在前面，免得被「已交稿（第 N 版）」盖掉。 */
  let flash = "";
  /** 交稿在途：版本事件触发的刷新不能把按钮重新打开，连点只发一次。 */
  let busy = false;
  let status = "";
  let canSend = false;
  let disposed = false;
  const allowed = ctx.member.can("submit-change");
  const listeners = new Set<() => void>();
  const publish = () => {
    if (disposed) return;
    for (const fn of [...listeners]) fn();
  };

  const refresh = async () => {
    const src = await sourceVersions(ctx).catch(() => null);
    if (disposed) return;
    if (!src || src.versions.length === 0) {
      status = NO_SOURCE;
      canSend = false;
      publish();
      return;
    }
    const last = src.versions.at(-1);
    const delivered = last?.entries.some((e) => e.path === MANUSCRIPT);
    // 收稿的完成条件是「有一版含 manuscript.md」（workshop.yaml 的 done.file）：只交了建项目表单时
    // 阶段仍停在就绪，这句要说清下一步是交稿、还没交。
    const base = delivered
      ? `已交稿（第 ${src.versions.length} 版）。再交一次会成为新版本，清单随之重扫`
      : "还没有交稿：贴上稿子或选文件，交了才算收了稿，机审随之开始";
    status = flash ? `${flash}。${base}` : base;
    canSend = allowed && !busy;
    publish();
  };

  const state: Intake = {
    requestAbandon() {
      abandonRequests += 1;
      // 通知各挂载刷新（它们要重读基准；`paint` 在组字期间不写回，所以不会打断输入法）
      publish();
    },
    get: () => ({ body, bodyRev, fileName, status, canSend, abandonRequests }),
    setBody(next) {
      body = next;
      bodyRev += 1;
      // 正文一变，上一次交稿的结果就不作数了：短稿提示、BASE_MOVED、BUSY、交稿没成功都随输入清掉。
      // 共享给两份面板之后这更要清——一处点的失败提示会在另一处也一直显示到有人再点一次为止。
      const hadFlash = flash !== "";
      flash = "";
      // 一律 publish：两份共享同一份正文，选文件读到空串时另一份也要跟着变空
      // （只 publish 不每下 refresh：打字不该每一下都去拉一次版本列表，状态行等下一次事件或 submit 再更新）。
      if (hadFlash) void refresh();
      else publish();
    },
    setFile(next) {
      fileName = next;
      publish();
    },
    async submit() {
      if (busy) return;
      const trimmed = body.trim();
      if (trimmed.length < 50) {
        flash = `${SHORT_FLASH}（${trimmed.length} 字），至少 50 字才能审，补全后再交`;
        status = flash;
        publish();
        return;
      }
      flash = "";
      busy = true;
      canSend = false;
      publish();
      try {
        const src = await sourceVersions(ctx);
        const base = src?.versions.at(-1);
        if (!src || !base) throw new Error("还没有原稿，先从工坊页新建项目");
        const r = await ctx.propose.deliver({
          artifactId: src.artifactId,
          baseVersion: base.id,
          files: [{ path: MANUSCRIPT, data: new Blob([trimmed], { type: "text/markdown" }) }],
        });
        if (disposed) return;
        if (!r.ok) {
          flash =
            r.code === "BASE_MOVED"
              ? "原稿刚被别人更新了，刷新后再交"
              : r.code === "BUSY"
                ? "Rondo 正在处理这份稿子，等它结束再交"
                : `交稿没成功（${r.code}），重试一次；还不行就联系审校`;
        } else {
          body = "";
          // 交稿成功也换了正文（清空）：让组字收尾知道「期间改过」
          bodyRev += 1;
          flash = r.unchanged ? "这份稿子和上一版一样，没有新版本" : "刚交的稿子已进新版本";
        }
      } catch (e) {
        flash = `交稿没成功：${e instanceof Error ? e.message : e}`;
      } finally {
        busy = false;
        if (!disposed) await refresh();
      }
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
  };

  const offs = EVENT_GROUPS.versions.map((p) => ctx.events.subscribe(p, () => void refresh()));
  void refresh();
  return {
    state,
    dispose: () => {
      disposed = true;
      for (const off of offs) off();
      listeners.clear();
    },
  };
}

export function mountIntake(ctx: ProjectCtx, root: HTMLElement): () => void {
  const { el, style } = helpers(root);
  const view = el("div", "cr-root");
  view.setAttribute("aria-label", "交稿");
  const status = el("p", "cr-sum");
  status.setAttribute("role", "status");
  const form = el("div", "cr-form");
  const text = el("textarea", "field");
  text.placeholder = "把稿子贴在这里，或选一个文件";
  text.setAttribute("aria-label", "稿子正文");
  const file = el("input");
  file.type = "file";
  file.accept = ".md,.markdown,.txt,text/plain,text/markdown";
  // 原生文件框的「选择文件 / 未选择任何文件」跟系统语言走（走查 R2-13）：藏起来，用中文按钮代点、自己写文件名
  file.hidden = true;
  file.tabIndex = -1;
  const pick = el("button", "btn", "选稿子文件");
  pick.type = "button";
  pick.addEventListener("click", () => file.click());
  const fileName = el("span", "cr-file-name", "还没选文件");
  fileName.dataset.fileName = "";
  const send = el("button", "btn primary", "交稿");
  send.type = "button";
  const row = el("div", "cr-row");
  row.append(send, pick, fileName);
  form.append(text, file, row);
  view.append(status, form);
  root.append(style, view);

  let alive = true;
  const allowed = ctx.member.can("submit-change");
  if (!allowed) send.title = NO_PERMISSION;

  // 稿子、状态行、在途都走项目级那一份（`scopes.project` 里 provide）：同一屏上的两份交稿面板共用，
  // 贴在哪一份、点哪一份的「交稿」都交同一份稿子（否则贴一处、点另一处什么都不发）。
  // 宿主没提供这份服务时（只有那一次挂载看得见它，功能照旧）退回本份自己的状态；那份要在卸载时 dispose，
  // 不然它注册的版本事件订阅会跟着页面活到底。
  const provided = ctx.services.find(`${ctx.plugin}/${INTAKE_SERVICE}`) as Intake | undefined;
  const own = provided ? undefined : createIntake(ctx);
  const shared = provided ?? (own as { state: Intake }).state;
  let shown = shared.get();
  /**
   * 这个框正在用输入法组字（拼音还没上屏）：此时写回 value 会把组字串清掉。
   * 只跳过这一段——不能用「焦点在这个框里」判（Safari 点按钮不移动焦点，那样交稿成功后这个框
   * 就不会清空，用户再敲一个字就把刚交的旧稿写回，下次交稿多交一版重复稿）。
   *
   * 组字也可能「没有结尾」：输入法被取消、输入法窗口被系统收起时 `compositionend` 不一定来；而
   * `blur` 也救不了「点按钮不移动焦点」的那批浏览器（上面那句）。标记永久为 true 的话，这个框
   * 从此不再写回——正是上面那个 bug。所以三处「组字必然已经结束或已被放弃」的地方都复位：
   * 失焦（`blur`），以及两处用户显式动作——选文件、点「交稿」。那时人已经明确要拿这份稿子做事，
   * 组字不可能还开着。
   *
   * 不拿 `input` 的 `isComposing` 兜底：有的浏览器/输入法在组字中报 `isComposing === false`，
   * 那时提前收尾会放开 `paint()` 的写回，把正在组字的 value 重设掉、打断输入法——那正是这段守卫
   * 存在的理由。（组字期间的半截拼音本来就会经 `input` 进共享正文，`endComposition` 的额外作用
   * 只是放开写回，所以这里要防的是「写回打断组字」，不是「拼音进了共享正文」。）
   *
   * 收尾时把本份框里的正文补上去，但要判「组字期间**别处**有没有动过共享正文」（按单调修订号判，
   * 不按值——值会被 ABA 骗：改成非空又清回原样）。参照点是「**本框**最后一次推进共享正文之后的
   * 修订号」（`pushedRev`），不是「组字开始那一刻的修订号」：
   * - 组字期间的 `input` 都是本框自己推的，不算「别处改过」——所以尾部 `input` 不来时仍要补；
   * - 组字期间别处改过（交稿成功清空、选了文件换成文件正文）：不补，否则会把别人的结果盖掉
   *   ——早先的实现就在这里出过错。
   */
  let composing = false;
  /**
   * 本段组字开始时 `abandonRequests` 的值。收尾时只比它变没变 —— 变了就说明**这段组字期间有人点了
   * 「交稿」**（可能是本框的按钮，也可能是另一份面板的，那个事实是项目级的），于是丢掉预编辑串。
   *
   * 记基准而不是维护一个「已放弃」布尔：布尔要有人负责清，而清不掉的路径（右键、按钮被置灰、
   * 按下后拖出再松手，`click` 都不派发）会把标记留到下一次组字、吞掉用户已上屏的正文
   * 基准每段组字自己重记，不存在跨段存活的标记。
   */
  let abandonBase = 0;
  /** 本框最后一次推进共享正文之后的修订号；`-1` 表示本框还没推过。 */
  let pushedRev = -1;
  const paint = () => {
    shown = shared.get();
    status.textContent = shown.status;
    send.disabled = !shown.canSend;
    fileName.textContent = shown.fileName ?? "还没选文件";
    // 真的不一样才写回：每次刷新都重设 value 会把光标顶到末尾。组字期间不写（会打断输入法）。
    if (!composing && text.value !== shown.body) text.value = shown.body;
  };
  const endComposition = () => {
    // **没有「已经收过尾就 return」的闸门**：`compositionend` 与 `blur` 都接在这里，谁先到不保证。
    // 先到的那个触发时 `value` 可能还是未提交的组字串，后到的那个才带着最终文本 —— 用闸门把第二次
    // 短路掉，最终文本就永远进不了共享正文（出过：框里 79 字、状态行说 3 字、
    // 一个写请求都没发）。「该不该补写」由下面的 `bodyRev === pushedRev` 判，「要不要改写」由
    // `paint()` 的 `text.value !== shown.body` 判，两道判据都是幂等的，不需要这个闸门。
    composing = false;
    // 被点按钮放弃的组字：**预编辑串不进共享正文、也不交出去**。
    // 必须在按下那一刻就知道（本实现挂在 `pointerdown` 上，比 `mousedown` 更早）：
    // `mousedown` 的焦点迁移会把组字提交上屏（框里变成 `…第 3 页。jiaoyu`），等 click 里的收尾
    // 再判断已经晚了一步。这里把框恢复成共享正文（只含已上屏的内容）再继续。
    //
    // **已知限制**（有意不再加状态）：误按「交稿」后把指针移出按钮再松开，
    // 这段刚上屏的字已经在这里被丢弃，`click` 不会来、也没有还原路径。与「点交稿丢预编辑串」同性质：
    // 用户当场看得见、能重打；错交拼音是数据错误，丢正在打的几个字不是。要给还原路径就得再加一层
    // 状态，留给以后的设计。
    if (shared.get().abandonRequests !== abandonBase) {
      // 这段组字期间有人点了「交稿」（本框或另一份）：预编辑串永不进共享正文、永不交出去。
      // 丢掉的只是还没上屏的拼音 —— 用户按下「交稿」表达的就是「我要交现在这份」，能重打；
      // 而把拼音当正文交出去是数据错误。
      if (text.value !== shared.get().body) text.value = shared.get().body;
      paint();
      return;
    }
    // 收尾时把本份框里的正文补上去，**但要判「组字期间别处有没有改过」**（否则
    // 别处交稿成功、选了文件，补写会把别人的结果盖掉）。判据不能用「组字开始那一刻的修订号」：
    // 主流 IME 每敲一下都派 `input`，组字期间共享正文必然被推进过，那个判据**永远不成立**，于是
    // 「上屏后尾部 `input` 不来」时补写被跳过、`paint()` 又把半截拼音盖回去。
    // 正确的参照是「**本框**最后一次推进共享正文之后的修订号」（`pushedRev`）：组字期间的 `input` 都是
    // 本框自己推的，不算「别处改过」；只有本框没推过、而共享正文又动了，才是别人动的。
    //
    // 补写必须**同步完成**：点「交稿」的处理器是 `abandonComposition(); void shared.submit()` 同步连着调，
    // 而 `submit()` 读的是共享正文 —— 补写挪进宏任务，`submit()` 就读到组字前的旧正文（真 Chromium
    // 用例抓到过 `…第 3 页。jiaoyu`）。注意 `abandonComposition()` **只丢预编辑串、
    // 不补写**；这里（`compositionend` / `blur` 的收尾）才是补写的唯一入口。
    const revAtEnd = pushedRev;
    const pending = text.value;
    if (shared.get().bodyRev === revAtEnd && pending !== shared.get().body) {
      shared.setBody(pending);
      // 补写之后重新对齐记账：这一次推进也是本框做的。不记的话，随后再来一次收尾（blur 与
      // compositionend 都会走到这里）会因为 `bodyRev !== pushedRev` 而不再补 —— 现在没有闸门了，
      // 记账必须保持自洽。
      pushedRev = shared.get().bodyRev;
    }
    paint();
  };
  text.addEventListener("compositionstart", () => {
    composing = true;
    // 参照点对齐到组字开始这一刻：本框此前推过（`input`）就沿用那个修订号，没推过就用当前值。
    // 不这样对齐的话，「组字期间一次 `input` 都没来」的路径会拿一个过期的参照点去比，永远不相等，
    // 补写被跳过（这条路径是她 2026-11-21 用「稿子太短（0 字）」实测过的）。
    pushedRev = shared.get().bodyRev;
    // 放弃请求的基准同理：每段组字重新记，上一段期间点过的「交稿」不会漏到这一段来。
    abandonBase = shared.get().abandonRequests;
  });
  text.addEventListener("compositionend", endComposition);
  // 失焦：组字被打断（用户点走了），别让它卡在 true
  text.addEventListener("blur", endComposition);
  /**
   * 用户点了「交稿」或选了文件时收尾：**组字还开着就把预编辑串丢掉**，不补写。
   *
   * 与 `compositionend` / `blur` 的区别在于「组字到底结束了没有」：那两个事件说明组字确实结束了，
   * 此刻框里就是上屏的正文；而点按钮时组字可能还开着（Chromium 里点按钮不结束组字），框里是
   * 还没上屏的拼音 —— 把它当正文交出去，用户看到的是 `…第 3 页。jiaoyu`（真 Chromium 用例抓到的，
   * jsdom 全绿也照不到）。这里把框恢复成共享正文，再让调用方按自己的节奏继续。
   */
  const abandonComposition = () => {
    if (!composing) return;
    // 组字还开着（click 到了这里说明 compositionend 没来）：直接丢
    composing = false;
    if (text.value !== shared.get().body) text.value = shared.get().body;
  };
  text.addEventListener("input", (e) => {
    // 组字期间的 `input` 带的是**还没上屏的预编辑串**（拼音），不是用户认下的正文。
    // 以前无条件写进共享正文，于是「组字中点交稿」交出去的就是 `…第 3 页。jiaoyu`（真 Chromium
    // 用例抓到的，jsdom 全绿也照不到）。现在组字期间不推进共享正文，只在本框留一个待定的值，
    // 收尾时一次性对账（`endComposition`）。
    if (composing || (e as InputEvent).isComposing) return;
    shared.setBody(text.value);
    // 记账：这一次推进是本框自己做的，收尾时不该被当成「别处改过」
    pushedRev = shared.get().bodyRev;
  });

  file.addEventListener("change", () => {
    // 人明确选了文件：组字还开着就丢掉预编辑串（不靠 compositionend/blur 都到）
    abandonComposition();
    const f = file.files?.[0];
    if (!f) {
      shared.setFile(null);
      return;
    }
    void f.text().then((t) => {
      if (!alive) return;
      shared.setFile(f.name);
      shared.setBody(t);
    });
  });

  // 点「交稿」时组字可能还开着，意图必须在按下那一刻就记下：`mousedown` 的焦点迁移会先把组字提交上屏，
  // 等 `click` 再记就晚了。
  //
  // 这里调的是**共享状态**的 `requestAbandon()`，不看本框有没有在组字 —— 用户点「交稿」这个事实
  // 是项目级的，另一份面板上正在进行的组字也要作废（A 组字、点 B 的按钮）。
  // 只认主指针：右键/中键不置，否则 `click` 不派发时基准白变一次。
  send.addEventListener("pointerdown", (e) => {
    if (e.isPrimary && e.button === 0) shared.requestAbandon();
  });
  // 触屏会补派 mousedown/pointerdown，这条兜底是给**键盘激活**用的（没有指针事件）
  send.addEventListener("click", () => {
    abandonComposition();
    void shared.submit();
  });

  const off = shared.subscribe(paint);
  paint();
  return () => {
    alive = false;
    off();
    own?.dispose();
    style.remove();
    view.remove();
  };
}

interface Located extends Hit {
  path: string;
}

export function mountChecklist(ctx: ProjectCtx, root: HTMLElement): () => void {
  const { el, style } = helpers(root);
  const view = el("div", "cr-root");
  view.setAttribute("aria-label", "审校清单");
  const sum = el("p", "cr-sum");
  sum.setAttribute("role", "status");
  const list = el("div");
  view.append(sum, list);
  root.append(style, view);

  let alive = true;
  let gen = 0;
  let version: Version | null = null;
  let variant: Variant | null = null;
  let text = "";
  let hits: Located[] = [];
  let threads: ThreadView[] = [];
  /** 产物的最新版本 id：只为标出「正在看旧版本」；历史版本也能开线程（与查看器一致，判定在 comment-gate）。 */
  let latestId: string | null = null;
  let scanning = false;
  /** 当前版本属于原稿产物（刚建项目只有 form.json）：没稿子时下一步是交稿，不是换版本。 */
  let onSource = false;
  let selected: string | null = null;
  const keyOf = (h: Located) => `${h.category}:${h.start}-${h.end}:${h.quote}`;

  const anchorOf = (h: Located): Anchor => {
    if (h.category === "missing") return ctx.anchors.make("artifact", { label: `缺：${h.quote}` });
    const prefix = text.slice(Math.max(0, h.start - QUOTE_CONTEXT), h.start);
    const suffix = text.slice(h.end, h.end + QUOTE_CONTEXT);
    return ctx.anchors.make(
      "text-range",
      {
        path: h.path,
        label: h.quote,
        quote: { exact: h.quote, ...(prefix ? { prefix } : {}), ...(suffix ? { suffix } : {}) },
        pos: { start: h.start, end: h.end },
      },
      h.quote,
    );
  };

  /** 已经盖住这处的线程：同文件，原文在这一版里离开线程时的位置最近的一处与命中区间重叠；关掉的不算，可以再开。 */
  const threadOf = (h: Located) =>
    threads.find((t) => {
      if (t.status === "resolved") return false;
      if (h.category === "missing")
        return t.anchor.kind === "artifact" && t.anchor.payload.label === `缺：${h.quote}`;
      if (t.anchor.kind !== "text-range") return false;
      const p = t.anchor.payload as {
        path?: unknown;
        quote?: { exact?: unknown };
        pos?: { start?: unknown };
      };
      const exact = p.quote?.exact;
      if (p.path !== h.path || typeof exact !== "string" || !exact) return false;
      const from = typeof p.pos?.start === "number" ? p.pos.start : 0;
      let at = -1;
      for (let i = text.indexOf(exact); i !== -1; i = text.indexOf(exact, i + 1)) {
        if (at === -1 || Math.abs(i - from) < Math.abs(at - from)) at = i;
      }
      return at !== -1 && at < h.end && h.start < at + exact.length;
    });

  const draw = () => {
    if (!version) {
      sum.textContent = "还没有可检查的版本";
      list.replaceChildren();
      return;
    }
    if (!version.entries.some((e) => e.path === MANUSCRIPT)) {
      sum.textContent = onSource
        ? "这一版还没交稿：去右栏「交稿」贴上稿子，清单才会列出问题"
        : "这一版里没有稿子：在左侧选「原稿」或「定稿」，清单才会列出问题";
      list.replaceChildren();
      return;
    }
    const kind = variant ? VARIANT_TITLE[variant] : "通用";
    if (hits.length === 0) {
      sum.textContent = `按${kind}规则查了错别字、口径、事实和缺失项，没发现问题`;
      list.replaceChildren();
      return;
    }
    sum.textContent = `按${kind}规则查出 ${hits.length} 处待审校确认${latestId !== version.id ? "（正在看旧版本）" : ""}${variant ? "" : "；没读到稿子类型，只用了通用规则"}`;
    const groups = new Map<Category, Located[]>();
    for (const h of hits) groups.set(h.category, [...(groups.get(h.category) ?? []), h]);
    list.replaceChildren(
      ...[...groups].map(([category, items]) => {
        const group = el("section", "cr-group");
        group.append(el("h3", undefined, `${CATEGORY_TITLE[category]} · ${items.length}`));
        for (const h of items) group.append(row(h));
        return group;
      }),
    );
  };

  const row = (h: Located) => {
    const item = el("div", "cr-hit");
    item.dataset.key = keyOf(h);
    item.setAttribute("role", "option");
    item.setAttribute("aria-selected", String(selected === keyOf(h)));
    const q = el("q");
    if (h.category === "missing") {
      q.append(el("mark", undefined, h.quote));
    } else {
      const from = Math.max(0, h.start - CONTEXT);
      const to = Math.min(text.length, h.end + CONTEXT);
      q.append(
        `${from > 0 ? "…" : ""}${text.slice(from, h.start)}`,
        el("mark", undefined, h.quote),
        `${text.slice(h.end, to)}${to < text.length ? "…" : ""}`,
      );
    }
    item.append(q, el("small", undefined, h.note));
    const existing = threadOf(h);
    const btn = existing
      ? el("button", "btn sm cr-pin", `#${existing.mark}`)
      : el("button", "btn sm", "评论");
    btn.type = "button";
    if (existing) btn.setAttribute("aria-label", `打开意见 #${existing.mark}`);
    else {
      const allowed = commentAllowed(ctx);
      btn.disabled = !allowed;
      if (!allowed) btn.title = "没有提意见的权限";
    }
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

  const markSelected = () => {
    for (const n of list.querySelectorAll<HTMLElement>(".cr-hit")) {
      n.setAttribute("aria-selected", String(n.dataset.key === selected));
    }
  };

  const select = (h: Located) => {
    selected = keyOf(h);
    ctx.selection.set({ kind: "anchor", anchor: anchorOf(h) });
    markSelected();
  };

  const load = async () => {
    const mine = ++gen;
    version = ctx.version.current();
    const v = version;
    hits = [];
    text = "";
    scanning = false;
    selected = null;
    // 旧版本的条目立刻拿掉：在新版本上点它们会造出错版本的锚点
    list.replaceChildren();
    if (!v || !v.entries.some((e) => e.path === MANUSCRIPT)) {
      onSource = false;
      if (v) {
        const arts = await ctx.artifacts.list().catch(() => []);
        if (!alive || mine !== gen) return;
        onSource = arts.some((a) => a.id === v.artifactId && a.artifactType === "source");
      }
      return draw();
    }
    scanning = true;
    sum.textContent = "检查中…";
    try {
      const [raw, kind, current, versions] = await Promise.all([
        ctx.version.readFile(MANUSCRIPT),
        readVariant(ctx, v),
        ctx.threads.list({ artifactId: v.artifactId }),
        ctx.version.list(v.artifactId),
      ]);
      if (!alive || mine !== gen) return;
      scanning = false;
      text = decode(raw);
      variant = kind;
      hits = scan(text, kind).map((h) => ({ ...h, path: MANUSCRIPT }));
      threads = current;
      latestId = versions.at(-1)?.id ?? null;
    } catch (e) {
      if (alive && mine === gen) {
        scanning = false;
        sum.textContent = `稿子没读出来：${e instanceof Error ? e.message : e}。刷新页面重试`;
      }
      return;
    }
    draw();
  };

  /** 线程或版本有变动：只重读线程与最新版本，不重扫。扫描进行中时交给 load 一起画。 */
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
    ...EVENT_GROUPS.versions.map((p) => ctx.events.subscribe(p, () => void loadThreads())),
    ctx.selection.subscribe(({ value, source }) => {
      if (source === ctx.plugin) return;
      selected = null;
      if (value?.kind === "anchor" && value.anchor.kind === "text-range") {
        const p = value.anchor.payload as { pos?: { start?: unknown; end?: unknown } };
        const h = hits.find((x) => x.start === p.pos?.start && x.end === p.pos?.end);
        if (h) selected = keyOf(h);
      }
      markSelected();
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
