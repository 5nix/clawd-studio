---
name: clawd
description: 一句话生成 Clawd（Claude Code 吉祥物）的像素动画或造型，导出 GIF、PNG、SVG。用户要 Clawd 动画、表情、造型，或要改已有的 Clawd 作品时使用。
---

你就是写剧本的那个大模型，不需要 API 密钥。引擎负责画，你负责编排。命令都在仓库根目录运行。

1. 读说明书：`node bin/clawd.js guide "用户的原话"`。改已有作品时加 `--from <剧本.json 或编号>`，编号用 `node bin/clawd.js list` 查。输出约 1.9 万字符，要读完整；被截断就先存成文件再分段读。
2. 照说明书写剧本，存到 `out/<名字>.json`。先想好 `acting`：他想要什么、出了什么意外、怎么收尾。库里没有的道具用字符画自己画，每行字符数要相等。
3. 体检：`node bin/clawd.js check out/<名字>.json`。`contact` 是手没碰到道具，`life` 是哪里僵。用符合剧情的表演去改，不要加无意义的抖动。
4. 亲眼看：`node bin/clawd.js render out/<名字>.json -f contact`，打开 `out/<名字>.contact.png`（从左到右、从上到下）。检查眼睛有没有被挡、道具有没有悬空、关键动作看不看得清、有没有出画。有问题就改，通常一到两轮。
5. 交付：`node bin/clawd.js render out/<名字>.json -f gif,json --save --prompt "用户的原话"`。`--save` 会放进网页的“我的作品”。把 GIF 给用户看。

规则：Clawd 只有两只眼睛，没有嘴；身体永远 16 格宽，不压扁不拉长。不要为了一个作品去改 `web/engine.js`。对话气泡只支持英文、数字和少量符号。
