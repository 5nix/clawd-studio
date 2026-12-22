# Clawd 片场

说一句话，Clawd 就演给你看。大模型写剧本，像素引擎来演，导出 GIF、PNG、SVG 和精灵图。

只需要 Node 20.12 以上，不用安装依赖。

## 用法一：放进 coding agent（不用 API 密钥）

用 Claude Code、Codex 等打开这个仓库，直接说：

> 做一个 Clawd 偷吃蛋糕被发现的动画

Claude Code 会用自带的 `clawd` 技能；其他 agent 读 `AGENTS.md`。它自己写剧本、体检、看分镜图，GIF 放在 `out/`。

## 用法二：网页版（接 API）

```bash
cp .env.example .env
```

在 `.env` 里填好密钥，然后：

```bash
npm start
```

打开 http://localhost:5180 。输入框上面选“拍新的”，或者改正在放的那部；“拍完自查”会在体检没过时自动重拍，“让它自己挑毛病”会让模型看着画面再改一版。逐帧、手改剧本、导出和小剧场也都在。不知道拍什么，就点输入框下面的灵感，旁边的黄色按钮换一批，能翻完 300 个。没填密钥也能打开，但输入一句话时只能按关键词拼装。

## 用法三：命令行（接 API）

```bash
node bin/clawd.js make "骑着扫把送信，信掉了赶紧去捡"
```

全部命令看 `node bin/clawd.js help`。

## 素材库

小伙伴、道具、布景和过场动作的备用库。Clawd 的世界里没有人类，屏幕外的你以一束光或一个鼠标箭头出现。主戏还是模型自己编、自己画，素材只用在配角和过场上；没接模型时，按关键词拼装会直接用里面的现成小故事。网页版运行时打开 http://localhost:5180/kit.html 能看到全部素材在动，命令行用 `node bin/clawd.js kit` 列出来。

![素材库](docs/kit.png)

想快速拼一个草稿，也可以手写：

```json
{"title":"红包被抢啦","set":"newyear","beats":[
  {"use":"catch","prop":"redpacket"},
  {"use":"admire"},
  {"use":"snatched","who":"thief","say":"HEY!"},
  {"use":"angry"}]}
```

## 纯静态部署 / 网页直连（BYOK）

整个 `web/` 目录就是纯静态页面，不需要后端服务和构建步骤，也能直接托管到静态平台：

1. 打开页面后，点右上角像素菜单打开「API 密钥设置」。
2. 选择服务商并填好 Key：支持 **DeepSeek**、**Claude**、**OpenRouter**（支持一键 OAuth PKCE 登录，免手动复制密钥）、**OpenAI**、**Gemini** 和**自定义接口**（兼容 OpenAI / Anthropic 协议）。
3. 密钥仅保存在你自己的浏览器本地（可勾选仅本次会话保存，关闭标签页自动清除），请求直接从浏览器发往所选模型服务商，不经过托管站点服务器。不填密钥也能浏览示例、手改剧本、按关键词拼装和导出 GIF。

一键部署方式（均直接发布 `web/` 目录，零构建）：

- **GitHub Pages**：已内置 `.github/workflows/pages.yml`。在仓库 Settings → Pages 中将 Source 选为 GitHub Actions，推送到 `main` 分支或手动触发 `workflow_dispatch` 即可发布。
- **Cloudflare Pages**：连接仓库，Framework preset 选 `None`，Build command 留空，Build output directory 填 `web`。
- **Vercel**：直接导入仓库即可。已内置 `vercel.json`，会自动发布 `web/` 目录并附带基础安全响应头。

> 注：浏览器直连需对应服务商支持 CORS，OpenRouter 等接口开箱即用；若某家接口拦截跨域请求，改用上方的本地网页版（`npm start`）即可。

## 发网址给 AI（ChatGPT / Claude Cowork / Gemini Work 模式）+ Cloudflare Workers 部署

部署到 Cloudflare Workers 后，直接把站点网址发给支持联网/工作模式的 AI，它会自动读取 `/llms.txt` → 拉取规范 → 写剧本 → 提交体检 → 看分镜图自检 → 返回可播放链接和 GIF。

```bash
# 直接发布 web/ 静态资源 + Worker API（零依赖、零构建）
npx wrangler deploy
```

- **可选短链存储（KV）**：在 `wrangler.toml` 中取消注释并绑定 `[[kv_namespaces]]` 的 `CLAWD_WORKS`，即可启用 30 天短链：
  - `/?w=<id>`：打开网页自动加载并播放
  - `/w/<id>.gif`、`/w/<id>.contact.png`、`/w/<id>.png`、`/w/<id>.svg`、`/w/<id>.sheet.png`、`/w/<id>.json`
- **内置接口**：
  - `GET /llms.txt`（别名 `/agent.md`）：AI 助手操作说明
  - `GET /api/guide`（支持 `?from=<id>` 续改已有作品）：完整剧本规范
  - `POST /api/works`：体检 + 生成（绑定 KV 返回短链，未绑定自动退回无状态 `#s=` 链接）
  - `POST /api/render`：无状态直接渲染 `gif` / `contact` / `png` / `svg` / `sheet` / `json`
- **无状态 URL 播放（纯静态站也支持）**：
  - `/#s=<base64url>`：支持原始 UTF-8 JSON 或 `deflate-raw` 压缩字节
  - `/#j=<url-encoded-json>`：方便无法 POST 或算 base64 的普通对话模型直接拼出可播放链接

## 接哪家的模型

| | 密钥 | 地址 | 模型名 |
|---|---|---|---|
| Anthropic 官方 | `ANTHROPIC_API_KEY` | 不用填 | 默认 `claude-opus-5-6` |
| 兼容 Anthropic | `ANTHROPIC_API_KEY` | `ANTHROPIC_BASE_URL` | `CLAWD_MODEL` |
| OpenAI 官方 | `OPENAI_API_KEY` | 不用填 | `CLAWD_MODEL` |
| 兼容 OpenAI | `OPENAI_API_KEY` | `OPENAI_BASE_URL`，一般以 `/v1` 结尾 | `CLAWD_MODEL` |

本机模型（如 Ollama）只填 `OPENAI_BASE_URL` 和 `CLAWD_MODEL` 即可。说明书是按 Claude 调的，换别的模型质量会有差别。模型看不了图时设 `CLAWD_VISION=0`。

## 作品

网页和命令行生成的都存在 `works/`，一个作品一个文件，提交后就能带到别的电脑。原理图解在 `web/explain.html`，网页版运行时打开 http://localhost:5180/explain.html 。

非官方同人工具。Clawd 形象归 Anthropic 所有，公开或商用前请先确认授权。
