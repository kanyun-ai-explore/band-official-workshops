/**
 * 时间轴。和镜头表（官方 viewer-storyboard）共享选中：点镜头段 → 选中镜头；点「标记此刻」→ 选中时间点；
 * 别的插件选中镜头或时间点 → 这里移动播放头、高亮镜头段。意见挂在内置 `timecode` 锚点上。
 * 纯 DOM；镜头数据与选中规则在 `../shots.ts`。
 */
import { type ProjectCtx, definePlugin } from "@kanyun-ai-infra/band-plugin-sdk";
import { STORYBOARD_FILE, type Shot, readShots, secondsOf, shotOf } from "../shots.ts";

/** 只用 Band Design token（宿主页面提供 CSS 变量），不写死颜色。 */
const STYLE = `
.timeline-bar { display: flex; gap: 2px; padding: 12px 12px 6px; }
.timeline-segment.btn { text-align: left; padding: 8px; min-width: 0; border-radius: 0; display: block;
  overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.timeline-segment.btn:first-child { border-radius: var(--r-sm) 0 0 var(--r-sm); }
.timeline-segment.btn:last-child { border-radius: 0 var(--r-sm) var(--r-sm) 0; }
.timeline-segment.btn[aria-current="true"] { background: var(--accent-soft); color: var(--accent-text); }
.timeline-controls { display: flex; align-items: center; gap: 6px; padding: 0 12px 10px; }
.timeline-head { min-width: 3em; font-family: var(--mono); font-size: var(--fs-meta); }
`;

export default definePlugin({
  surfaces: {
    timeline(ctx: ProjectCtx, mount: unknown) {
      const root = mount as HTMLElement;
      const doc = root.ownerDocument;
      const style = doc.createElement("style");
      style.textContent = STYLE;
      root.appendChild(style);
      const bar = doc.createElement("div");
      bar.className = "timeline-bar";
      const head = doc.createElement("output");
      head.className = "timeline-head";
      const mark = doc.createElement("button");
      mark.type = "button";
      mark.className = "btn sm";
      mark.textContent = "标记此刻";
      const comment = doc.createElement("button");
      comment.type = "button";
      comment.className = "btn sm";
      comment.textContent = "在此刻提意见";
      // 播放头和按钮自己排成一行：宿主给的挂载点可能是 flex 列，不能指望它按行内排
      const controls = doc.createElement("div");
      controls.className = "timeline-controls";
      controls.append(head, mark, comment);
      root.append(bar, controls);

      let shots: Shot[] = [];
      let alive = true;
      let gen = 0;

      const sync = () => {
        const sel = ctx.selection.get();
        const at = secondsOf(shots, sel);
        head.value = at === null ? "" : `${at}s`;
        const picked = shotOf(shots, sel);
        for (const seg of bar.querySelectorAll<HTMLElement>("[data-shot]")) {
          seg.setAttribute("aria-current", String(seg.dataset.shot === picked));
        }
      };

      const draw = () => {
        bar.replaceChildren(
          ...shots.map((shot) => {
            const seg = doc.createElement("button");
            seg.type = "button";
            seg.className = "btn sm timeline-segment";
            seg.dataset.shot = shot.id;
            seg.textContent = shot.title;
            seg.style.flexGrow = String(shot.end - shot.start);
            seg.addEventListener("click", () =>
              ctx.selection.set({ kind: "entity", entityType: "shot", id: shot.id }),
            );
            return seg;
          }),
        );
        sync();
      };

      /** 「此刻」：当前选中的时间点；没有选中时取片头。 */
      const now = () => secondsOf(shots, ctx.selection.get()) ?? 0;
      mark.addEventListener("click", () => ctx.selection.set({ kind: "timecode", seconds: now() }));
      comment.addEventListener("click", () => {
        // 只取一次：两次之间选中可能变；label 里的秒数取一位小数
        const seconds = now();
        ctx.threads.openAt(
          ctx.anchors.make("timecode", {
            path: STORYBOARD_FILE,
            seconds,
            label: `时间轴 ${Math.round(seconds * 10) / 10} 秒`,
          }),
        );
      });

      const load = async () => {
        const my = ++gen;
        const hasShots = ctx.version.current()?.entries.some((e) => e.path === STORYBOARD_FILE);
        const read = hasShots ? await readShots(ctx.version.readFile) : null;
        if (!alive || my !== gen) return;
        shots = read ?? [];
        draw();
      };
      const offSel = ctx.selection.subscribe(sync);
      const offVer = ctx.version.subscribe(() => void load());
      void load();
      return () => {
        alive = false;
        offSel();
        offVer();
      };
    },
  },
});
