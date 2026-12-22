# Clawd 片场

一句话生成 Clawd 像素动画。大模型只写 JSON 剧本，`web/engine.js` 把剧本画成像素。

**用户要动画时**，按 `.claude/skills/clawd/SKILL.md` 的五步做：你自己写剧本，不用 API 密钥，也不要运行 `make`、`edit`、`look`（它们会另外调用付费接口）。

## 改代码时
- 零依赖，Node 20.12 以上，没有构建步骤。`npm test` 要全过。
- `web/` 里的文件同时在浏览器和 Node 里跑，也能原样放回 claude.ai 页面，所以保持普通脚本，不用 import。
- 结构：`web/brain.js` 说明书和关键词拼装；`web/engine.js` 引擎；`web/props.js` 道具；`web/cast.js` 配角、更多道具和布景图；`web/kit.js` 表演积木、布景和现成小故事（在引擎里展开成普通拍子）；`web/presets.js` 和 `web/shows.js` 示例；`web/ideas.js` 300 个灵感；`web/pal.js` 站在场记板上的 Clawd；`web/life.js` 体检；`web/theater.js` 等待时的小剧场；`web/local.js` 本地替身；`lib/llm.js` 两种模型协议；`lib/server.js` 本地服务。
- 加素材：道具和配角加在 `cast.js`，积木和故事加在 `kit.js`，说明书、命令行和素材页会自动带上。加完打开 `web/kit.html` 看一眼。
- 说明书里创作排第一，素材只是备用。用真实模型对比过：把积木放在开头，或者把现成故事塞给模型，它就只会拼装。改 `brain.js` 后，拿几句和现成故事相近的话实测一遍。
- 引擎的幅度限制量自官方动画（身体 16 格宽、蹲 0 到 5、歪 1 格、每秒 12 张画），不要放宽。
- 密钥只放 `.env`，不进 git，不发给浏览器。
