# 研发阶段

按指令集写 Model 与 Renderer 源码，构建出 bundle，照 `develop-tool-engineering`。bundle 是构建产物（不进仓库，直接交 store 产物）：IIFE 构建包、`manifest.json`、场景用例 `cases/*.json` —— 把配置说明里的示例场景转成用例放进去，格式是 `initData` 加逐步指令。评审用的预览只读这一版的文件，意见都落在它上面。
