# GitHub 发布与付费转化指南

## 1. 上传前检查

不要上传这些内容：

- `.env.local`
- `.vercel`
- `.next`
- `node_modules`
- `outputs`
- 生成的视频、图片、zip、dmg
- 任何真实 API Key

当前 `.gitignore` 已经默认忽略这些文件。

## 2. 初始化 Git 仓库

```bash
cd /Users/caoyuan/Desktop/未命名文件夹
git init
git add .
git status
```

确认没有 `.env.local`、`.next`、`node_modules`、`outputs`、zip 包后提交：

```bash
git commit -m "Initial public release"
```

## 3. 创建 GitHub 仓库

在 GitHub 创建一个新仓库，例如：

```text
seedance-video-remix
```

建议仓库描述：

```text
AI product video remix workbench for Seedance, Gemini prompt reverse engineering, and ecommerce short-video workflows.
```

## 4. 推送到 GitHub

把下面地址换成你的仓库地址：

```bash
git branch -M main
git remote add origin https://github.com/YOUR_NAME/seedance-video-remix.git
git push -u origin main
```

## 5. 如何让下载的人愿意付费

这个项目不要靠“源码加密”赚钱，因为公开 GitHub 无法真正加密。更适合靠以下方式赚钱：

### 5.1 免费源码只给基础能力

公开仓库提供：

- 可运行的基础版
- 本地启动脚本
- 环境变量模板
- 基础 README

不提供：

- 你的 API Key
- 模型额度
- 私有部署
- 一对一排错
- 商业授权
- 高级模板和提示词库

### 5.2 把难点变成付费服务

用户最容易卡在：

- 本地环境装不上
- ffmpeg 不工作
- Vercel 上传视频超限
- Gemini / 云雾模型不返回图片
- Seedance 任务卡住
- APIMart / 魔芋状态查询失败
- 想部署到腾讯云
- 复刻效果不像原视频

这些都可以设计成付费支持。

### 5.3 推荐定价

```text
基础部署支持：299-599 元/次
接口配置跑通：599-999 元/次
腾讯云私有部署：1999 元起
定制功能开发：按需求报价
商业授权：按团队/用途报价
```

### 5.4 GitHub 页面怎么写

README 里保留这段：

```text
免费源码不包含部署支持。如果你需要本地跑通、Vercel/腾讯云部署、API Key 配置、视频复刻精度优化或商业授权，请通过 Issues 联系作者购买付费支持。
```

### 5.5 Issues 自动转化话术

当有人提 Issue 说跑不通，可以这样回复：

```text
这个问题通常和本地 ffmpeg / API Key / 模型供应商额度有关。你可以先按 README 检查 .env.local 和 npm run build。

如果你希望我远程帮你完整部署并跑通视频生成，我提供付费配置服务。基础部署 599 元起，包含环境检查、API 配置、启动验证和一次生成测试。
```

## 6. 私有高级版怎么做

公开仓库只放基础版。高级能力可以放私有仓库或托管版：

- 批量生成
- 多供应商自动切换
- 腾讯云 COS 大视频上传
- 后台任务队列
- 高级提示词模板库
- 更强的口播视频反推
- 商业 UI 白标

公开版用于引流，高级版用于收费。

## 7. 不建议做的事

不建议承诺“源码加密后公开上传 GitHub”。原因：

- 前端代码一定会被看到
- Next.js 服务端代码也在仓库里
- 真正的保护只能靠不公开核心服务、API Key 和商业授权

正确做法：

- 公开基础版
- 私有核心版
- 收费部署和支持
- 商业授权限制
