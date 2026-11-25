// 自检的探针：check.mjs 原样读这个文件，包成 <script> 插在教具 index.html 的 <head> 开头（照查看器的做法，契约 3.1）。
// 单独成文件，不在 check.mjs 里拼字符串：拼在模板字符串里时反斜杠转义会被吃掉，正则静默失效。
// 宿主（check.mjs 的测试页）发 { ns: "band-tool-probe", type, seq }，探针回同一个 seq：
// - collect（缺省）：回 ids，页面里所有 data-tool-id。收不到回话 = 注入的脚本没跑或 message 被拦。
// - settle（带 cap 毫秒）：无限循环的动画停在第 0 帧（不然两张截图永远对不上），等字体加载完、有限动画结束（最多 cap，
//   check.mjs 传的是单条指令的时长上限）、再过两帧，回 settled，running = 到点时还在播的有限动画个数。
//   收到就先当场回 settling：check.mjs 据此分清「探针哑了」（2 秒就放弃）和「动画还在播」（等到上限）。
//   截图比对前用它代替固定等待：机器负载高时画得慢，固定等 300ms 会截到画了一半的画面。
// - layout：回报画面检查要的东西（判法在 check.mjs 的 layout() 与 rules.mjs）：
//   只看看得见的元素：不是 display:none / visibility:hidden，自身与祖先 opacity 乘积 ≥ 0.05，和各层裁剪祖先求交后还有面积。
//   裁剪祖先 = overflow 不是 visible 的祖先，不含 html / body（它们就是画面，出了画面照报），到 position:fixed 的元素为止
//   （更外层裁不到它）。无限循环动画已在 settle 时停在第 0 帧，按那一帧量。
//   · out：带 data-tool-id 的元素和直接有文字的元素，可见矩形出了画面；
//   · coveredBy：HTML 文字（不含 SVG 文字）文字框的中心和四个四分点上，比它更上层、且画得出东西的元素（看得见，并且有背景色 /
//     背景图 / 边框 / 自己的文字、img / canvas / video / iframe 这类替换元素，或是有填充或描边的 SVG 图形 / SVG image）；
//     量的时候临时让所有元素 pointer-events:auto，装饰浮层设了 none 也算；
//   · fg / bgs / opacity / size / bold：HTML 文字的字色、由内到外各层背景色、opacity 乘积、字号（算对比度）。
//     祖先有背景图、或在禁用的控件里，不算对比度。
// TODO: 教具拦截 message 这一种按设计抓不到：探针在 <head> 开头、捕获阶段最先注册，教具的监听都在它之后，拦不住它；
// 真要验「评审脚本收得到消息」，在教具查看器侧用它自己的注入脚本验。
(() => {
  const NS = "band-tool-probe";
  const REPLACED = new Set(["IMG", "CANVAS", "VIDEO", "IFRAME", "OBJECT", "EMBED"]);
  const SKIP = new Set(["SCRIPT", "STYLE", "TEMPLATE", "NOSCRIPT"]);
  const reply = (msg) => window.parent.postMessage({ ns: NS, ...msg }, "*");
  const animations = () => (document.getAnimations ? document.getAnimations() : []);
  const looping = (a) => a.effect && a.effect.getTiming().iterations === Number.POSITIVE_INFINITY;

  function settle(seq, capMs) {
    reply({ type: "settling", seq });
    for (const a of animations()) {
      if (looping(a)) {
        a.pause();
        a.currentTime = 0;
      }
    }
    const fonts = document.fonts ? document.fonts.ready : Promise.resolve();
    const finite = Promise.all(
      animations()
        .filter((a) => !looping(a))
        .map((a) => a.finished.catch(() => {})),
    );
    const cap = new Promise((r) => setTimeout(r, capMs));
    Promise.race([Promise.all([fonts, finite]), cap]).then(() => {
      const running = animations().filter((a) => !looping(a) && a.playState === "running").length;
      requestAnimationFrame(() =>
        requestAnimationFrame(() => reply({ type: "settled", seq, running })),
      );
    });
  }

  /** 自身与祖先的 opacity 乘积；隐藏的返回 0 */
  function opacity(el) {
    let o = 1;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === "none" || cs.visibility === "hidden") return 0;
      o *= Number(cs.opacity);
    }
    return o;
  }
  const name = (el) => {
    const t = el.closest("[data-tool-id]");
    return t ? t.getAttribute("data-tool-id") : el.tagName.toLowerCase();
  };
  /** 元素自己（不含子元素）的第一段文字，截 24 个字 */
  function ownText(el) {
    for (let c = el.firstChild; c; c = c.nextSibling)
      if (c.nodeType === 3 && c.nodeValue.trim()) return c.nodeValue.trim().slice(0, 24);
    return "";
  }
  /** 和各层裁剪祖先求交后的可见矩形 */
  function clip(el, r) {
    let { left, top, right, bottom } = r;
    for (
      let e = el;
      e && e !== document.body && e !== document.documentElement;
      e = e.parentElement
    ) {
      const cs = getComputedStyle(e);
      if (e !== el) {
        const q = e.getBoundingClientRect();
        if (cs.overflowX !== "visible") {
          left = Math.max(left, q.left);
          right = Math.min(right, q.right);
        }
        if (cs.overflowY !== "visible") {
          top = Math.max(top, q.top);
          bottom = Math.min(bottom, q.bottom);
        }
      }
      if (cs.position === "fixed") break;
    }
    return { left, top, right, bottom };
  }
  /** 背景色的透明度：rgb() 是 1，rgba() 取第四项 */
  function alpha(color) {
    if (color === "transparent") return 0;
    const parts = color.slice(color.indexOf("(") + 1, -1).split(",");
    return parts.length < 4 ? 1 : Number(parts[3]);
  }
  /** 这个元素在这个点上画不画得出东西（盖不盖得住下面的字） */
  function paints(h) {
    if (opacity(h) < 0.05) return false;
    const cs = getComputedStyle(h);
    if (h instanceof SVGGeometryElement) return cs.fill !== "none" || cs.stroke !== "none";
    if (h instanceof SVGImageElement) return true;
    if (h instanceof SVGElement) return false;
    if (REPLACED.has(h.tagName)) return true;
    if (cs.backgroundImage !== "none" || alpha(cs.backgroundColor) > 0) return true;
    const border = ["Top", "Bottom", "Left", "Right"].reduce(
      (n, side) => n + Number.parseFloat(cs[`border${side}Width`]),
      0,
    );
    return border > 0 || Boolean(ownText(h));
  }
  /** 文字框中心和四个四分点上，比它更上层、画得出东西的第一个元素 */
  function coveredBy(el, r) {
    const points = [
      [0.5, 0.5],
      [0.25, 0.25],
      [0.75, 0.25],
      [0.25, 0.75],
      [0.75, 0.75],
    ];
    for (const [fx, fy] of points) {
      const x = r.left + (r.right - r.left) * fx;
      const y = r.top + (r.bottom - r.top) * fy;
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
      for (const h of document.elementsFromPoint(x, y)) {
        if (h === el || el.contains(h) || h.contains(el)) break;
        if (paints(h)) return name(h);
      }
    }
    return undefined;
  }

  function layout(seq) {
    const W = innerWidth;
    const H = innerHeight;
    const items = [];
    const pe = document.createElement("style");
    pe.textContent = "*{pointer-events:auto!important}";
    document.documentElement.appendChild(pe);
    for (const el of document.querySelectorAll("body *")) {
      if (SKIP.has(el.tagName)) continue;
      const text = ownText(el);
      if (!text && !el.hasAttribute("data-tool-id")) continue;
      const o = opacity(el);
      if (o < 0.05) continue;
      const r = clip(el, el.getBoundingClientRect());
      if (r.right - r.left < 1 || r.bottom - r.top < 1) continue;
      const it = {
        id: name(el),
        text,
        box: [r.left, r.top, r.right, r.bottom].map(Math.round),
      };
      if (r.left < -2 || r.top < -2 || r.right > W + 2 || r.bottom > H + 2) it.out = true;
      if (text && !(el instanceof SVGElement)) {
        it.coveredBy = coveredBy(el, r);
        if (!el.closest(":disabled")) {
          const bgs = [];
          let image = false;
          for (let e = el; e; e = e.parentElement) {
            const cs = getComputedStyle(e);
            if (cs.backgroundImage !== "none") {
              image = true;
              break;
            }
            bgs.push(cs.backgroundColor);
          }
          if (!image) {
            const s = getComputedStyle(el);
            Object.assign(it, {
              fg: s.color,
              bgs,
              opacity: o,
              size: Number.parseFloat(s.fontSize),
              bold: Number(s.fontWeight) >= 700,
            });
          }
        }
      }
      if (it.out || it.coveredBy || it.fg) items.push(it);
    }
    pe.remove();
    reply({ type: "layout", seq, w: W, h: H, items });
  }

  window.addEventListener(
    "message",
    (e) => {
      const m = e.data;
      if (e.source !== window.parent || !m || m.ns !== NS) return;
      if (m.type === "settle") return settle(m.seq, m.cap);
      if (m.type === "layout") return layout(m.seq);
      const ids = [...document.querySelectorAll("[data-tool-id]")].map((el) =>
        el.getAttribute("data-tool-id"),
      );
      reply({ type: "ids", seq: m.seq, ids });
    },
    true,
  );
})();
