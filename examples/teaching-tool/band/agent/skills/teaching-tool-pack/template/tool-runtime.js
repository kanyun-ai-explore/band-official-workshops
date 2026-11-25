/*
 * 教具运行时：实现 Band 教具包的宿主协议（教具与宿主之间的握手、状态与指令消息），
 * 教具只写「状态、画面、指令」三样。原样内联进 index.html 的 <script>，不要改协议部分。
 *
 *   BandTool.create({
 *     id, version, defaultExample, defaultConfig,   // 与 manifest、examples/<defaultExample>/config.json 一致
 *     actions,                                      // actions.yaml 的 instructions（只要 name 与 params），用来校验参数
 *     validateConfig(config) -> string | null,      // 配置不合法时返回原因
 *     initialState(config) -> state,                // 键 = actions.yaml 的 state.variables
 *     render(root, config, state, tool),            // 画首屏；之后状态变了调 tool.set(...)，自己更新画面
 *     available(state) -> { 指令名: true/false },   // 当前哪些指令满足前置条件
 *     run: { 指令名(args, state, tool) -> void | Promise },   // 执行；不满足条件 throw tool.fail(code, message)
 *   })
 *
 * tool.set(patch, cause)：合并状态并通知宿主（cause 缺省 "action"；人在画面上直接操作时传 "interaction"）。
 * tool.state()：当前状态快照。tool.fail(code, message)：造一个业务错误（code 取 actions.yaml 里声明的）。
 */
(() => {
  const NS = "band-tool";
  const embedded = window.parent !== window;

  function post(msg) {
    msg.ns = NS;
    msg.v = 1;
    if (embedded) window.parent.postMessage(msg, "*");
  }
  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }
  function ToolError(code, message) {
    this.code = code;
    this.message = message;
  }

  function checkArgs(spec, args) {
    const params = spec.params || [];
    if (!args || typeof args !== "object" || Array.isArray(args)) return "args 要是对象";
    for (const k in args) {
      if (!params.some((p) => p.name === k)) return `多余的参数 ${k}`;
    }
    for (let i = 0; i < params.length; i++) {
      const p = params[i];
      const v = args[p.name];
      if (v === undefined) {
        if (p.required) return `缺少参数 ${p.name}`;
        continue;
      }
      const ok =
        p.type === "string"
          ? typeof v === "string"
          : p.type === "number"
            ? typeof v === "number" && Number.isFinite(v)
            : p.type === "integer"
              ? typeof v === "number" && Math.floor(v) === v
              : p.type === "boolean"
                ? typeof v === "boolean"
                : p.type === "enum"
                  ? (p.enum || []).indexOf(v) !== -1
                  : true;
      if (!ok) return `参数 ${p.name} 类型或取值不对`;
      if (
        (p.type === "number" || p.type === "integer") &&
        ((p.minimum !== undefined && v < p.minimum) || (p.maximum !== undefined && v > p.maximum))
      )
        return `参数 ${p.name} 超出范围`;
    }
    return null;
  }

  function create(def) {
    const root = document.getElementById("tool-root") || document.body;
    let state = null;
    let config = null;
    let ready = false;
    let exampleId;
    let queue = Promise.resolve();
    let generation = 0;

    function availableList() {
      const a = def.available(state) || {};
      return def.actions.map((x) => x.name).filter((n) => a[n] === true);
    }
    const tool = {
      state: () => clone(state),
      set: (patch, cause) => {
        for (const k in patch) state[k] = patch[k];
        if (ready)
          post({
            type: "stateChanged",
            state: clone(state),
            available: availableList(),
            cause: cause || "action",
          });
      },
      fail: (code, message) => new ToolError(code, message),
    };

    function start(cfg, exId) {
      const why = def.validateConfig ? def.validateConfig(cfg) : null;
      if (why) {
        post({ type: "error", code: "INVALID_CONFIG", message: String(why) });
        return;
      }
      generation++;
      ready = false;
      config = clone(cfg);
      exampleId = exId;
      state = def.initialState(config);
      root.textContent = "";
      try {
        def.render(root, config, state, tool);
      } catch (e) {
        post({ type: "error", code: "RUNTIME", message: String(e?.message || e) });
        return;
      }
      ready = true;
      const m = {
        type: "ready",
        id: def.id,
        version: def.version,
        state: clone(state),
        available: availableList(),
      };
      if (exampleId) m.exampleId = exampleId;
      post(m);
    }

    function result(id, err) {
      const m = {
        type: "actionResult",
        id: id,
        ok: !err,
        state: clone(state),
        available: availableList(),
      };
      if (err) m.error = err;
      post(m);
    }

    function action(id, name, args) {
      const gen = generation;
      queue = queue.then(() => {
        if (!ready) return result(id, { code: "NOT_READY", message: "教具还没启动完成" });
        const spec = def.actions.filter((x) => x.name === name)[0];
        const fn = def.run[name];
        if (!spec || !fn)
          return result(id, { code: "UNKNOWN_ACTION", message: `没有这条指令：${name}` });
        const bad = checkArgs(spec, args);
        if (bad) return result(id, { code: "INVALID_ARGS", message: bad });
        return Promise.resolve()
          .then(() => fn(clone(args), clone(state), tool))
          .then(
            () => {
              if (gen === generation) result(id);
            },
            (e) => {
              if (gen !== generation) return;
              if (e instanceof ToolError) result(id, { code: e.code, message: e.message });
              else {
                result(id, { code: "RUNTIME", message: String(e?.message || e) });
              }
            },
          );
      });
    }

    window.addEventListener("message", (e) => {
      if (e.source !== window.parent || !e.data || e.data.ns !== NS || e.data.v !== 1) return;
      const m = e.data;
      if (m.type === "init") {
        initSeen = true;
        start(m.config || {}, m.exampleId);
      } else if (m.type === "action") action(String(m.id), String(m.name), m.args || {});
    });
    window.addEventListener("error", (e) => {
      post({ type: "error", code: "RUNTIME", message: String(e.message) });
    });
    window.addEventListener("unhandledrejection", (e) => {
      post({
        type: "error",
        code: "RUNTIME",
        message: String(e.reason?.message || e.reason),
      });
    });

    let initSeen = false;
    if (!embedded) start(def.defaultConfig, def.defaultExample);
    else
      setTimeout(() => {
        if (!initSeen) start(def.defaultConfig, def.defaultExample);
      }, 1000);
    return tool;
  }

  window.BandTool = { create: create };
})();
