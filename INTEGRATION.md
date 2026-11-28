# 2026-11-27 · GrsAI 整合

主入口 `/` 为四步复刻工作台（iframe 内 `/studio/index.html`）；高级工具 `/advanced` 保留原项目产品图视频、九宫格分镜、首尾帧和本地片段工具。

## 统一接口

- 视频：GrsAI MiniMax H3 / Wan-3.0，POST `/v1/api/generate`，replyType=async。
- 查询：GET `/v1/api/result?id=...`。
- 抽帧分析 / 提示词：GrsAI `/v1/chat/completions`，默认 gemini-2.5-flash。
- 九宫格图：GrsAI nano-banana-2。
- 原供应商实现仍在历史兼容代码中，但 UI 与默认服务均已切换 GrsAI，不需要旧供应商密钥。

## Vercel

环境变量 `GRSAI_API_KEY` 必填，不带 NEXT_PUBLIC 前缀。可选 `GRSAI_BASE_URL`（全球/国内）、`GRSAI_TEXT_MODEL`、`GRSAI_IMAGE_MODEL`。使用共享付费密钥时配置 `APP_PASSWORD` 作为站点访问密码。

主工作台不依赖服务器本地磁盘：分析结果用服务端密钥签名后返回客户端，参考图在生成提示词时重新提交并校验；任务 ID 与结果保存在当前浏览器 localStorage。跨设备不共享历史。密钥只配置于环境变量。

Vercel 请求体大小有限，已将图片压缩至800px、视频抽帧640px；若素材总请求仍超限需进一步降低图片大小。原视频在浏览器抽帧，不上传整个原视频给服务端。抖音短链接仍需先下载后上传。

参考视频必须先完成 AI 分析才可生成 5–10 条提示词；生成时发送原片关键帧、拆解、产品图，要求每条说明参考依据。生成视频前逐次确认预估收费；排队中展示动态条，未伪造百分比。视频成功后及时保存，服务商查询有效期有限。

## 本地启动

`npm ci` 后 `npm run dev`（127.0.0.1:3012）。服务端变量写 `.env.local`，不会提交仓库。生产部署前需配置 GrsAI 密钥，真实付费验证单独执行。

## BYY 快速视频服务

设置 Vercel server-only env `BYY_API_KEY`；可选 `BYY_BASE_URL=https://byy.jj.link`。生成使用原生 `/api/open/v1/generations`，参考产品图先导入资产，创建时用 `Idempotency-Key` 幂等；指定 `route_goal: fast`。任务用 `/api/open/v1/generations/{id}` 轮询。只对用户选择的 BYY 测速提交，不自动双发到多个供应商。模型列表和积分价格实时来自 BYY `/models`。

旧版四个高级功能已统一使用 GRSAI_TEXT_MODEL，忽略旧的 LLM_*_MODEL 环境变量，避免历史 gemini-2.5-pro-all 导致 model not found。
