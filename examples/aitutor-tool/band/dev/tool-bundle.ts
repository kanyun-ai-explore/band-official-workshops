/**
 * 夹具里的教具构建产物：一个自己写的小教具「植树问题线段图」，不是业务代码。
 * 它照业务教具的运行契约写（读 `exports.provider`、`props.initData`、`Garfish.channel` 上的
 * `<appName>:<elementId>:action` 与 `render-complete` / `state-committed`），所以预览插件对它和对真教具走同一条路。
 * 元素带 `data-tool-src`（模拟业务 studio 构建打的源码戳）和 `data-tool-id`（实例标识）。
 *
 * 两版：1.0.3 的棵数编号压在段长标注上（验收意见 #1 指出），1.0.4 挪到树冠上方。
 */

export interface ToolCase {
  name: string;
  description: string;
  initData: Record<string, unknown>;
  steps: { action: string; attrs: Record<string, unknown> | null; note?: string }[];
}

const CASES: Record<string, ToolCase> = {
  "both-ends": {
    name: "两端都种",
    description: "20 米小路，每隔 5 米种一棵，两端都种：棵数 = 段数 + 1",
    initData: { title: "小路一边种树", unit: "米" },
    steps: [
      { action: "show", attrs: { total_length: 20 }, note: "老师：「这条小路长 20 米」" },
      { action: "mark_intervals", attrs: { interval_length: 5 }, note: "每隔 5 米分一段" },
      { action: "plant_trees", attrs: { ends: "both" }, note: "两端都种" },
      { action: "highlight_segment", attrs: { index: 0 }, note: "看第一段：一段对应一棵树" },
    ],
  },
  "no-ends": {
    name: "两端都不种",
    description: "30 米围墙前，每隔 6 米种一棵，两端都不种：棵数 = 段数 - 1",
    initData: { title: "围墙前种树", unit: "米" },
    steps: [
      { action: "show", attrs: { total_length: 30 } },
      { action: "mark_intervals", attrs: { interval_length: 6 } },
      { action: "plant_trees", attrs: { ends: "none" } },
      {
        action: "mark_intervals",
        attrs: { interval_length: 7 },
        note: "故意给一个除不尽的间隔：应报错",
      },
    ],
  },
};

const manifest = (version: string) => ({
  id: "tree-planting-line",
  name: "植树问题线段图",
  version,
  appName: "tool-tree-planting-line",
  toolTypes: ["tree-planting-line"],
  coursewarePlacement: { width: "full-row" },
  entry: "index.js",
  files: {
    instructions: "原子指令集.yaml",
    componentManual: "使用手册.md",
    changeDeclaration: "变更声明.json",
  },
});

/** 教具源码（IIFE，跑在预览宿主的 iframe 里）。`fixed` 为 false 时是 1.0.3：编号压在段长标注上。 */
function source(fixed: boolean): string {
  // 1.0.3 把编号放在树的右下方（想放在根旁边），和段长标注撞在一起
  const numberY = fixed ? 68 : 168;
  const numberDx = fixed ? 0 : 44;
  return `(function (exports) {
  var NS = "http://www.w3.org/2000/svg";
  var L = 36, R = 444, Y = 128;
  function node(tag, attrs, parent, text) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  var STYLE = ".tpl{font:var(--fs-body)/1.4 system-ui,-apple-system,'PingFang SC',sans-serif;color:var(--ds-ink);padding:16px 18px}" +
    ".tpl h3{margin:0 0 6px;font-size:var(--fs-lead);font-weight:600}" +
    ".tpl .tpl-sum{margin:0;font-size:var(--fs-ui);color:var(--ds-muted);min-height:18px}" +
    ".tpl svg{display:block;width:100%;height:auto;margin-top:8px}" +
    ".tpl .seg-hl{fill:var(--ds-accent-soft)}";
  var provider = {
    render: function (ctx) {
      var props = ctx.props, dom = ctx.dom;
      var prefix = ctx.appName + ":" + props.elementId;
      var channel = window.Garfish.channel;
      var init = props.initData || {};
      var state = { total_length: null, interval_length: null, ends: null, trees: 0, highlighted: null };
      var root = document.createElement("div");
      root.className = "tpl";
      root.setAttribute("data-tool-src", "src/renderer/LineRenderer.vue:2");
      var style = document.createElement("style");
      style.textContent = STYLE;
      var h = document.createElement("h3");
      h.textContent = init.title || "植树问题";
      h.setAttribute("data-tool-src", "src/renderer/LineRenderer.vue:3");
      h.setAttribute("data-tool-id", "title");
      var sum = document.createElement("p");
      sum.className = "tpl-sum";
      sum.setAttribute("data-tool-src", "src/renderer/LineRenderer.vue:4");
      sum.setAttribute("data-tool-id", "summary");
      var svg = node("svg", { viewBox: "0 0 480 204", role: "img", "aria-label": "线段图" });
      root.append(style, h, sum, svg);
      dom.appendChild(root);
      var unit = init.unit || "米";

      function x(at) { return L + (R - L) * at / state.total_length; }
      function draw() {
        svg.textContent = "";
        if (state.total_length == null) return;
        var segs = state.interval_length ? state.total_length / state.interval_length : 0;
        if (state.highlighted != null && segs) {
          node("rect", { class: "seg-hl", x: x(state.highlighted * state.interval_length), y: Y - 26,
            width: x(state.interval_length) - L, height: 52, rx: 6,
            "data-tool-src": "src/renderer/Segments.vue:7", "data-tool-id": "segment-hl-" + state.highlighted }, svg);
        }
        node("line", { x1: L, y1: Y, x2: R, y2: Y, stroke: "var(--ds-ink)", "stroke-width": 3, "stroke-linecap": "round",
          "data-tool-src": "src/renderer/LineRenderer.vue:12", "data-tool-id": "road" }, svg);
        node("text", { x: (L + R) / 2, y: 198, "text-anchor": "middle", fill: "var(--ds-muted)", style: "font-size:var(--fs-lead)",
          "data-tool-src": "src/renderer/LineRenderer.vue:14", "data-tool-id": "total" }, svg, "全长 " + state.total_length + " " + unit);
        for (var i = 0; i <= segs; i++) {
          node("line", { x1: x(i * state.interval_length), y1: Y - 8, x2: x(i * state.interval_length), y2: Y + 8,
            stroke: "var(--ds-ink)", "stroke-width": 2, "data-tool-src": "src/renderer/Segments.vue:4", "data-tool-id": "tick-" + i }, svg);
          if (i < segs) {
            node("text", { x: x((i + 0.5) * state.interval_length), y: 168, "text-anchor": "middle", fill: "var(--ds-muted)",
              style: "font-size:var(--fs-lead)", "data-tool-src": "src/renderer/Segments.vue:9", "data-tool-id": "seg-label-" + i }, svg,
              state.interval_length + unit);
          }
        }
        var first = state.ends === "none" ? 1 : 0, last = state.ends === "both" ? segs : segs - 1, n = 0;
        if (state.ends) for (var t = first; t <= last; t++) {
          n++;
          var g = node("g", { "data-tool-src": "src/renderer/Tree.vue:2", "data-tool-id": "tree-" + n, "aria-label": "第 " + n + " 棵树" }, svg);
          var cx = x(t * state.interval_length);
          node("rect", { x: cx - 2.5, y: Y - 26, width: 5, height: 18, rx: 1.5, fill: "var(--ds-trunk)" }, g);
          node("circle", { cx: cx, cy: Y - 38, r: 15, fill: "var(--ds-leaf)" }, g);
          node("text", { x: cx + ${numberDx}, y: ${numberY}, "text-anchor": "middle", style: "font-size:var(--fs-lead)", "font-weight": 600,
            fill: "var(--ds-ink)", "data-tool-src": "src/renderer/Tree.vue:6", "data-tool-id": "tree-no-" + n }, svg, String(n));
        }
        state.trees = n;
      }
      function summary() {
        if (state.total_length == null) return "";
        if (!state.interval_length) return "全长 " + state.total_length + " " + unit;
        var segs = state.total_length / state.interval_length;
        var s = "共 " + segs + " 段";
        if (state.ends) s += "，种 " + state.trees + " 棵（" + ({ both: "两端都种：段数 + 1", none: "两端都不种：段数 - 1", one: "一端种：等于段数" })[state.ends] + "）";
        return s;
      }
      function commit() {
        sum.textContent = summary();
        channel.emit(prefix + ":state-committed", { state: JSON.parse(JSON.stringify(state)) });
      }
      function fail(code, message, uuid) {
        props.onError && props.onError({ code: code, message: code + ": " + message, uuid: uuid });
      }
      var actions = {
        show: function (a) { state.total_length = Number(a.total_length); state.interval_length = null; state.ends = null; state.highlighted = null; },
        mark_intervals: function (a, uuid) {
          if (state.total_length == null) return fail("NOT_SHOWN", "要先 show 出线段", uuid);
          var v = Number(a.interval_length);
          if (!(v > 0) || state.total_length % v !== 0) return fail("INTERVAL_NOT_DIVISIBLE", "间隔 " + v + " 不能整除全长 " + state.total_length, uuid);
          state.interval_length = v; state.ends = null; state.highlighted = null;
        },
        plant_trees: function (a, uuid) {
          if (!state.interval_length) return fail("NO_INTERVALS", "要先 mark_intervals", uuid);
          state.ends = a.ends || "both";
        },
        highlight_segment: function (a) { state.highlighted = Number(a.index) || 0; },
      };
      function onAction(msg) {
        var fn = actions[msg.type];
        if (!fn) fail("UNKNOWN_ACTION", "没有指令 " + msg.type, msg.uuid);
        else fn(msg.payload || {}, msg.uuid);
        draw();
        commit();
        props.onActionExecuted && props.onActionExecuted(msg.uuid);
      }
      channel.on(prefix + ":action", onAction);
      ctx.dispose = function () { channel.removeListener(prefix + ":action", onAction); root.remove(); };
      draw();
      channel.emit(prefix + ":render-complete", {});
      props.onReady && props.onReady();
    },
    destroy: function (ctx) { ctx.dispose && ctx.dispose(); },
  };
  exports.provider = provider;
})(exports);
`;
}

const encode = (v: unknown) => `${JSON.stringify(v, null, 2)}\n`;

/** 一个 bundle 版本的全部文件：manifest、入口、场景用例。 */
export function bundleFiles(version: "1.0.3" | "1.0.4"): Record<string, string> {
  const files: Record<string, string> = {
    "manifest.json": encode(manifest(version)),
    "index.js": source(version === "1.0.4"),
  };
  for (const [id, c] of Object.entries(CASES)) files[`cases/${id}.json`] = encode(c);
  return files;
}
