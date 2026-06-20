# 腾讯云临时服务器部署说明

目标：把“商品视频复刻生成器 / Seedance Video Remix”部署到腾讯云 CVM 或轻量应用服务器，方便临时分享给别人访问。

## 服务器要求

- Ubuntu 22.04 LTS
- 建议 2 核 4G 起步，视频上传和 Next 构建更稳
- 临时分享至少开放安全组 `22`、`80`
- 如绑定域名，再开放 `443` 并配置 HTTPS
- 这个项目有 Next API、视频上传、ffmpeg、模型轮询，不建议用纯静态托管

## 上传目录

服务器上建议放到：

```bash
/opt/seedance-video-remix
```

本机打包后上传：

```bash
SERVER=root@服务器IP bash deploy/upload-to-server.sh
```

如果想手动上传，也可以这样：

```bash
ssh root@服务器IP
mkdir -p /opt/seedance-video-remix
scp seedance-video-remix-tencent-cloud.zip root@服务器IP:/tmp/
unzip -o /tmp/seedance-video-remix-tencent-cloud.zip -d /opt/seedance-video-remix
cd /opt/seedance-video-remix
```

## 配置环境变量

首次安装脚本会自动从 `.env.production.example` 创建 `.env.production`。正式启动前需要填真实 Key：

```bash
nano /opt/seedance-video-remix/.env.production
```

至少需要：

- `APIMART_VIDEO_API_KEY`
- `LLM_API_KEY`
- `LLM_BASE_URL=https://yunwu.ai/v1`
- `LLM_VIDEO_ANALYSIS_MODEL=gemini-2.5-pro-all`
- `LLM_FRAME_ANALYSIS_MODEL=gemini-2.5-pro-all`
- `LLM_NINE_GRID_IMAGE_MODEL=gemini-3.1-flash-image-preview`

## 一键安装并启动

```bash
sudo bash deploy/install-server.sh
```

安装脚本会做这些事：

- 安装 Node.js 22、npm、Nginx
- `npm ci`
- `npm run build`
- 创建 systemd 服务 `seedance-video-remix`
- 默认不接管 Nginx 80 端口，避免影响同一台服务器上的其他项目
- 视频项目直接运行在 `3012` 端口

访问：

```text
http://服务器IP:3012
```

## 常用命令

```bash
sudo systemctl status seedance-video-remix --no-pager
sudo journalctl -u seedance-video-remix -f
sudo systemctl restart seedance-video-remix
```

## 可选：配置域名和 HTTPS

如果要让视频项目接管 80 端口，安装时使用：

```bash
sudo INSTALL_NGINX=1 bash deploy/install-server.sh
```

如果有域名，再把 `/etc/nginx/sites-available/seedance-video-remix` 里的 `server_name _;` 改成你的域名。

安装 certbot：

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d 你的域名
```

## 更新版本

上传新压缩包后：

```bash
cd /opt/seedance-video-remix
unzip -o /opt/seedance-video-remix-tencent-cloud.zip -d /opt/seedance-video-remix
npm ci
npm run build
sudo systemctl restart seedance-video-remix
sudo nginx -t
sudo systemctl reload nginx
```
