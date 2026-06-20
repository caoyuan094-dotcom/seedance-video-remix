# 商品视频复刻生成器

一个面向电商短视频工作流的 AI 视频工具。它可以把参考视频拆分成片段，反推复刻提示词，再结合商品图和卖点调用 Seedance 类视频模型生成新视频。

> 说明：本仓库是可运行的基础版源码，不包含任何 API Key、模型额度、托管服务或一对一部署支持。

![商品视频复刻生成器首页](public/screenshots/01-home.png)

## 适合谁

- 电商卖家：想把商品图快速变成短视频素材。
- 短视频运营：想拆解爆款视频结构，再替换成自己的产品。
- AI 工具开发者：想搭建一个 Seedance / Gemini / 云雾 / APIMart 视频生成工作台。
- 代运营团队：想给客户做商品视频生成、视频复刻和素材批量生产。

## 功能

- 视频复刻：上传参考视频，拆分片段，反推提示词后调用 Seedance 生成。
- 产品图生视频：上传 1-6 张产品图，逐张生成轻运镜片段并串联。
- 九宫格生视频：上传 1-4 张产品图，结合卖点生成 3x3 九宫格分镜，确认后按九宫格路径运镜成视频。
- 首尾帧生视频：上传 2-6 张图，按顺序作为关键帧连续过渡生成视频。
- 本地增强版 / Vercel 轻量版自动区分：
  - 本地增强版支持上传视频拆分。
  - Vercel 轻量版适合图片生视频和轻量 API，不适合上传长视频拆分。

## 版本边界

本仓库适合作为基础版使用，已经包含主要页面、API 路由和本地启动脚本。

不包含：

- 可直接使用的 API Key
- 你的模型额度
- 云服务器
- 对象存储配置
- 付费模型供应商账号
- 免费一对一部署支持

如果你要商用、交付客户、白标改名、私有化部署或接入自己的供应商，请先阅读下面的授权说明。

## 本地启动

推荐双击：

```text
一键启动.command
```

或者在终端运行：

```bash
chmod +x start.sh
./start.sh
```

默认打开：

```text
http://127.0.0.1:3012
```

## 手动安装

```bash
npm install
cp .env.example .env.local
npm run dev
```

然后打开：

```text
http://127.0.0.1:3012
```

## 环境变量

复制 `.env.example` 为 `.env.local` 后填写自己的 API Key。

主要配置：

```bash
APIMART_VIDEO_API_KEY=
APIMART_VIDEO_SUBMIT_URL=https://api.apimart.ai/v1/videos/generations
APIMART_VIDEO_POLL_BASE=https://api.apimart.ai/v1/videos
APIMART_VIDEO_MODEL=doubao-seedance-2.0

LLM_API_KEY=
LLM_BASE_URL=https://yunwu.ai/v1
LLM_VIDEO_ANALYSIS_MODEL=gemini-2.5-pro-all
LLM_FRAME_ANALYSIS_MODEL=gemini-2.5-pro-all
LLM_IMAGE_PROMPT_MODEL=gemini-2.5-pro-all
LLM_NINE_GRID_IMAGE_MODEL=gemini-3.1-flash-image-preview
```

## 部署建议

### Vercel

Vercel 适合部署网页和轻量 API：

- 产品图生视频
- 九宫格生视频
- 首尾帧生视频
- 视频链接模式

Vercel 不适合：

- 上传长视频
- 在线 ffmpeg 拆分大视频
- 大文件 base64 请求

### 腾讯云 / 自有服务器

如果要支持长视频上传、拆分、合并，建议部署到云服务器，并让视频文件走服务器磁盘或对象存储。

## 验证

```bash
npm run build
```

## 授权与商业使用

本项目采用 Business Source License 1.1。

你可以免费用于个人学习、测试和评估。以下用途需要单独购买商业授权：

- 商业项目上线使用
- 给客户交付或代运营
- 二次开发后转售
- 白标改名
- SaaS 托管
- 团队内部生产使用

## 付费支持

免费源码不包含部署支持。以下问题可联系作者购买服务：

- 本地部署失败
- Vercel / 腾讯云部署
- API Key 和模型供应商配置
- Seedance / Gemini / 云雾 / APIMart 接口调试
- 视频拆分、九宫格提示词、复刻精度优化
- 私有化部署和定制功能

建议付费服务定价：

- 基础部署支持：299-599 元/次
- 接口配置和跑通：599-999 元/次
- 私有化部署：1999 元起
- 定制功能开发：按需求报价

联系方式：

```text
请在 GitHub Issues 留言，或在你的发布页面填写微信/邮箱。
```
