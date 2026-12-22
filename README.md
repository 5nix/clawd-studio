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

打开 http://localhost:5180 。生成、修改、看图精修、逐帧、手改剧本、导出和小剧场都在。没填密钥也能打开，但输入一句话时只能按关键词拼装。

## 用法三：命令行（接 API）

```bash
node bin/clawd.js make "骑着扫把送信，信掉了赶紧去捡" --deep
```

全部命令看 `node bin/clawd.js help`。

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
