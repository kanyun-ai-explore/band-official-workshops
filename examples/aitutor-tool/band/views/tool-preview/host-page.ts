/**
 * 预览 iframe 里的宿主页（srcdoc）。它模拟业务课堂宿主给教具的运行环境：`window.Garfish.channel`、
 * `__clog`，读 bundle 的 `exports.provider`，按 props 契约 render；再加两样评审用的能力：
 * 标注模式下点元素报回源码戳与 DOM 路径，按请求报元素位置。
 *
 * iframe 只给 `sandbox="allow-scripts"`：不同源（opaque origin），教具代码碰不到 Band 页面与凭据。
 * 和外层只走 postMessage，消息都带 `tp: 1`；外层按 `event.source` 认 iframe，这里按 `event.source === parent` 认外层。
 *
 * 真教具还要 `window.Vue`（锁版本）、MathJax、Lottie 等外部依赖：由工坊在 `vendor` 里给出地址注入，
 * 本示例的小教具不需要。
 */

/** 外层 → iframe。 */
export type ToHost =
  | {
      tp: 1;
      type: "load";
      source: string;
      appName: string;
      elementId: string;
      initData: Record<string, unknown>;
      theme: Record<string, string>;
    }
  | { tp: 1; type: "action"; action: string; payload: Record<string, unknown>; uuid: string }
  | { tp: 1; type: "theme"; theme: Record<string, string> }
  | { tp: 1; type: "annotate"; on: boolean }
  | { tp: 1; type: "track"; items: { id: string; selector: string }[] };

export interface PickedTarget {
  /** 源码戳 `文件:行`（业务 studio 构建打的 `data-tool-src`）；没有时为空。 */
  src: string;
  /** 实例标识（`data-tool-id`），跨版本按它认元素。 */
  toolId: string;
  /** 定位用的选择器：优先 `[data-tool-id="…"]`。 */
  selector: string;
  text: string;
  rect: { x: number; y: number; width: number; height: number };
}

/** iframe → 外层。 */
export type FromHost =
  /** 宿主页脚本跑起来了，可以发 `load`。 */
  | { tp: 1; type: "ready-host" }
  /** 教具 `onReady`。 */
  | { tp: 1; type: "ready" }
  | { tp: 1; type: "event"; name: string; payload: unknown }
  | { tp: 1; type: "ack"; uuid: string }
  | { tp: 1; type: "error"; code: string; message: string; uuid?: string }
  | { tp: 1; type: "pick"; target: PickedTarget }
  | {
      tp: 1;
      type: "layout";
      rects: Record<string, { x: number; y: number; width: number; height: number } | null>;
    }
  | { tp: 1; type: "height"; height: number };

/** 教具发给宿主的事件（业务运行契约）；外层只关心这些，宿主发给教具的 `action` 不回显。 */
export const TOOL_EVENTS = [
  "render-complete",
  "render-error",
  "state-committed",
  "component-event",
  "student-interaction",
  "interaction-enabled",
  "state-snapshot",
] as const;

const RUNTIME = String.raw`
(function () {
  var post = function (m) { m.tp = 1; parent.postMessage(m, "*"); };
  var handlers = {};
  var prefix = "";
  var EVENTS = __EVENTS__;
  window.__clog = { info: function () {}, warn: function () {}, error: function () {} };
  window.Garfish = { channel: {
    on: function (n, f) { (handlers[n] = handlers[n] || []).push(f); },
    removeListener: function (n, f) { handlers[n] = (handlers[n] || []).filter(function (x) { return x !== f; }); },
    emit: function (n, p) {
      (handlers[n] || []).slice().forEach(function (f) { try { f(p); } catch (e) { post({ type: "error", code: "HANDLER", message: String(e && e.message || e) }); } });
      var name = n.indexOf(prefix + ":") === 0 ? n.slice(prefix.length + 1) : "";
      if (EVENTS.indexOf(name) !== -1) post({ type: "event", name: name, payload: p });
    },
  } };
  var stage = document.getElementById("stage");
  var ctx = null, provider = null;
  function setTheme(t) { for (var k in t) document.documentElement.style.setProperty(k, t[k]); }
  function reportHeight() { post({ type: "height", height: Math.ceil(document.documentElement.scrollHeight) }); }
  function load(m) {
    setTheme(m.theme);
    if (provider && ctx) { try { provider.destroy(ctx); } catch (e) {} }
    stage.textContent = "";
    // 不指望教具的 destroy 都摘干净监听：换用例、重置时清空，免得动作被旧处理函数重复执行
    handlers = {};
    prefix = m.appName + ":" + m.elementId;
    var exp = {};
    try {
      new Function("window", "document", "exports", m.source)(window, document, exp);
      provider = exp.provider;
      if (!provider || typeof provider.render !== "function") throw new Error("bundle 没有导出 provider.render");
      ctx = { dom: stage, basename: "/", appName: m.appName, props: {
        elementId: m.elementId, initData: m.initData,
        onReady: function () { post({ type: "ready" }); reportHeight(); },
        onActionExecuted: function (uuid) { post({ type: "ack", uuid: uuid }); reportHeight(); track(); },
        onError: function (e) { post({ type: "error", code: String(e && e.code || "ERROR"), message: String(e && e.message || e), uuid: e && e.uuid }); },
      } };
      provider.render(ctx);
    } catch (e) {
      post({ type: "event", name: "render-error", payload: { message: String(e && e.message || e) } });
    }
  }
  // ── 标注：悬停描边，点击报回元素 ──
  var annotating = false, hover = null;
  var box = document.createElement("div");
  box.id = "pick-box";
  document.body.appendChild(box);
  function target(el) {
    while (el && el !== stage && !(el.getAttribute && el.getAttribute("data-tool-src"))) el = el.parentNode;
    return el && el !== stage ? el : null;
  }
  function selectorOf(el) {
    var id = el.getAttribute("data-tool-id");
    if (id) return '[data-tool-id="' + id.replace(/"/g, '\\"') + '"]';
    var parts = [];
    while (el && el !== stage) {
      var i = 1, s = el;
      while ((s = s.previousElementSibling)) if (s.tagName === el.tagName) i++;
      parts.unshift(el.tagName.toLowerCase() + ":nth-of-type(" + i + ")");
      el = el.parentElement;
    }
    return "#stage > " + parts.join(" > ");
  }
  function rectOf(el) { var r = el.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }
  function showBox(el) {
    if (!el) { box.style.display = "none"; return; }
    var r = rectOf(el);
    box.style.cssText = "display:block;left:" + r.x + "px;top:" + r.y + "px;width:" + r.width + "px;height:" + r.height + "px";
  }
  document.addEventListener("mousemove", function (e) {
    if (!annotating) return;
    hover = target(e.target); showBox(hover);
  }, true);
  document.addEventListener("click", function (e) {
    if (!annotating) return;
    e.preventDefault(); e.stopPropagation();
    var el = target(e.target);
    if (!el) return;
    post({ type: "pick", target: {
      src: el.getAttribute("data-tool-src") || "", toolId: el.getAttribute("data-tool-id") || "",
      selector: selectorOf(el), text: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 80), rect: rectOf(el),
    } });
  }, true);
  // ── 位置跟踪：外层把要画意见编号的元素交过来，变了就整表报 ──
  var tracked = [];
  function track() {
    var rects = {};
    tracked.forEach(function (t) { var el = document.querySelector(t.selector); rects[t.id] = el ? rectOf(el) : null; });
    post({ type: "layout", rects: rects });
  }
  window.addEventListener("resize", function () { reportHeight(); track(); });
  window.addEventListener("message", function (e) {
    if (e.source !== parent || !e.data || e.data.tp !== 1) return;
    var m = e.data;
    if (m.type === "load") load(m);
    else if (m.type === "action") window.Garfish.channel.emit(prefix + ":action", { type: m.action, payload: m.payload, uuid: m.uuid });
    else if (m.type === "theme") setTheme(m.theme);
    else if (m.type === "annotate") { annotating = m.on; document.body.classList.toggle("annotating", m.on); if (!m.on) showBox(null); }
    else if (m.type === "track") { tracked = m.items; track(); }
  });
  window.addEventListener("error", function (e) { post({ type: "event", name: "render-error", payload: { message: String(e.message) } }); });
  post({ type: "ready-host" });
})();
`;

/** iframe 的 srcdoc。主题变量（`--ds-*`）由外层按 Band 当前主题下发。 */
export function hostPage(): string {
  const runtime = RUNTIME.replace("__EVENTS__", JSON.stringify(TOOL_EVENTS));
  return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;background:var(--ds-bg,transparent);color:var(--ds-ink,inherit)}
body.annotating, body.annotating *{cursor:crosshair !important}
#pick-box{position:fixed;display:none;pointer-events:none;border:2px solid var(--ds-accent,currentColor);border-radius:var(--ds-radius);
  background:color-mix(in srgb,var(--ds-accent,currentColor) 8%,transparent);z-index:10}
</style></head><body><div id="stage"></div><script>${runtime}</script></body></html>`;
}
