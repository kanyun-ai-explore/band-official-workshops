/* 勾股定理拼图：四个全等直角三角形放进边长 a+b 的大正方形，两种摆法对比面积。样例教具包的教具代码。 */
(() => {
  const SIZE = 440;
  const PAD = 20;
  const SVG = "http://www.w3.org/2000/svg";

  function shapes(a, b, layout) {
    const s = a + b;
    if (layout === "c2")
      return [
        [
          [0, 0],
          [a, 0],
          [0, b],
        ],
        [
          [a, 0],
          [s, 0],
          [s, a],
        ],
        [
          [s, a],
          [s, s],
          [b, s],
        ],
        [
          [b, s],
          [0, s],
          [0, b],
        ],
      ];
    return [
      [
        [a, 0],
        [s, 0],
        [s, a],
      ],
      [
        [a, 0],
        [a, a],
        [s, a],
      ],
      [
        [0, a],
        [a, s],
        [0, s],
      ],
      [
        [0, a],
        [a, a],
        [a, s],
      ],
    ];
  }
  function tray(i) {
    // 托盘里的位置：大正方形右边，竖着排
    const x = 1.15;
    const y = i * 0.25;
    return [
      [x, y],
      [x + 0.18, y],
      [x, y + 0.2],
    ];
  }
  function fmt(n) {
    return Math.abs(n - Math.round(n)) < 1e-9 ? String(Math.round(n)) : n.toFixed(2);
  }
  function el(name, attrs, parent) {
    const e = document.createElementNS(SVG, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  let view = null;

  BandTool.create({
    id: "pythagoras-puzzle",
    version: "1.0.0",
    defaultExample: "classic-3-4-5",
    defaultConfig: __DEFAULT_CONFIG__,
    actions: __ACTIONS__,
    validateConfig: (c) => {
      if (!c || typeof c !== "object") return "配置要是对象";
      if (!(Number.isInteger(c.a) && c.a >= 1 && c.a <= 20)) return "a 要是 1–20 的整数";
      if (!(Number.isInteger(c.b) && c.b >= 1 && c.b <= 20)) return "b 要是 1–20 的整数";
      if (typeof c.title !== "string") return "title 要是文字";
      return null;
    },
    initialState: () => ({ placed: [], layout: "c2", showArea: false }),
    available: (st) => {
      const full = st.placed.length === 4;
      return {
        place_triangle: !full,
        place_all: !full,
        switch_layout: full,
        show_area: full && !st.showArea,
        reset: true,
      };
    },
    render: (root, config, st, tool) => {
      const a = config.a;
      const b = config.b;
      const s = a + b;
      const unit = SIZE / s;
      root.innerHTML =
        '<header class="bar"><h1 data-tool-id="title"></h1><p class="hint" data-tool-id="hint"></p></header>' +
        '<div class="stage"></div><aside class="area" data-tool-id="area-panel" hidden></aside>';
      root.querySelector("h1").textContent = config.title;
      const svg = el(
        "svg",
        { viewBox: `0 0 ${SIZE * 1.5 + PAD * 2} ${SIZE + PAD * 2}`, class: "board" },
        root.querySelector(".stage"),
      );
      const g = el("g", { transform: `translate(${PAD},${PAD})` }, svg);
      el(
        "rect",
        { x: 0, y: 0, width: SIZE, height: SIZE, class: "frame", "data-tool-id": "big-square" },
        g,
      );
      const hole = el("polygon", { class: "hole", "data-tool-id": "inner-square" }, g);
      const tris = [1, 2, 3, 4].map((i) => {
        const p = el(
          "polygon",
          { class: `tri tri-${i}`, "data-tool-id": `triangle-${i}`, tabindex: 0, role: "button" },
          g,
        );
        p.setAttribute("aria-label", `三角形 ${i}`);
        p.addEventListener("click", () => {
          const cur = tool.state();
          if (cur.placed.indexOf(i) !== -1) return;
          animate(i, cur.layout, true).then(() => {
            tool.set({ placed: cur.placed.concat([i]) }, "interaction");
            refresh();
          });
        });
        return p;
      });
      const pts = {};
      function trayPx(i) {
        return tray(i - 1).map((pt) => [pt[0] * SIZE, pt[1] * SIZE + 10]);
      }
      function target(i, layout) {
        return shapes(a, b, layout)[i - 1].map((pt) => [pt[0] * unit, pt[1] * unit]);
      }
      function draw(i, p) {
        pts[i] = p;
        tris[i - 1].setAttribute(
          "points",
          p.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(" "),
        );
      }
      function animate(i, layout, toBoard) {
        const from = pts[i];
        const to = toBoard ? target(i, layout) : trayPx(i);
        return new Promise((done) => {
          let t0 = null;
          function step(t) {
            if (t0 === null) t0 = t;
            const k = Math.min(1, (t - t0) / 350);
            draw(
              i,
              from.map((q, n) => [q[0] + (to[n][0] - q[0]) * k, q[1] + (to[n][1] - q[1]) * k]),
            );
            if (k < 1) requestAnimationFrame(step);
            else done();
          }
          requestAnimationFrame(step);
        });
      }
      function refresh() {
        const cur = tool.state();
        const full = cur.placed.length === 4;
        const c = Math.sqrt(a * a + b * b);
        hole.setAttribute(
          "points",
          cur.layout === "c2"
            ? [
                [a, 0],
                [s, a],
                [b, s],
                [0, b],
              ]
                .map((q) => `${q[0] * unit},${q[1] * unit}`)
                .join(" ")
            : "",
        );
        hole.style.display = full && cur.layout === "c2" ? "" : "none";
        root.querySelector(".hint").textContent = full
          ? cur.layout === "c2"
            ? "中间空出的是边长 c 的正方形"
            : "空出的是边长 a 和 b 的两个正方形"
          : `把四个直角三角形（直角边 ${a}、${b}）放进大正方形：还剩 ${4 - cur.placed.length} 个`;
        const panel = root.querySelector(".area");
        panel.hidden = !cur.showArea;
        panel.textContent = cur.showArea
          ? `a² + b² = ${a * a} + ${b * b} = ${a * a + b * b}，c² = ${fmt(c)}² = ${fmt(c * c)}${config.unit}²`
          : "";
      }
      for (let i = 1; i <= 4; i++) draw(i, trayPx(i));
      refresh();
      view = { animate: animate, draw: draw, trayPx: trayPx, target: target, refresh: refresh };
    },
    run: {
      place_triangle: (args, st, tool) => {
        if (st.placed.indexOf(args.piece) !== -1)
          throw tool.fail("PIECE_ALREADY_PLACED", `三角形 ${args.piece} 已经放好了`);
        return view.animate(args.piece, st.layout, true).then(() => {
          tool.set({ placed: st.placed.concat([args.piece]) });
          view.refresh();
        });
      },
      place_all: (args, st, tool) => {
        const rest = [1, 2, 3, 4].filter((i) => st.placed.indexOf(i) === -1);
        if (rest.length === 0) throw tool.fail("ALL_PLACED", "四个三角形都已经放好了");
        return Promise.all(rest.map((i) => view.animate(i, st.layout, true))).then(() => {
          tool.set({ placed: [1, 2, 3, 4] });
          view.refresh();
        });
      },
      switch_layout: (args, st, tool) => {
        if (st.placed.length < 4) throw tool.fail("NOT_ALL_PLACED", "先把四个三角形都放进去");
        return Promise.all([1, 2, 3, 4].map((i) => view.animate(i, args.layout, true))).then(() => {
          tool.set({ layout: args.layout });
          view.refresh();
        });
      },
      show_area: (args, st, tool) => {
        if (st.placed.length < 4) throw tool.fail("NOT_ALL_PLACED", "先把四个三角形都放进去");
        if (st.showArea) throw tool.fail("AREA_SHOWN", "算式已经在显示了");
        tool.set({ showArea: true });
        view.refresh();
      },
      reset: (args, st, tool) =>
        Promise.all(st.placed.map((i) => view.animate(i, st.layout, false))).then(() => {
          tool.set({ placed: [], layout: "c2", showArea: false });
          view.refresh();
        }),
    },
  });
})();
