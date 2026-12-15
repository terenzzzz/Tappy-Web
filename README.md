# Tappy Web

独立前端仪表盘（Vite + Vue）。注册 / 登录后查看云端数据。

同级独立仓库：`tappy-mac`、`tappy-backend`。

## 要求

- Node.js 18+
- 后端 `tappy-backend`（MongoDB）已运行

## 运行

```bash
npm install
npm run dev
```

浏览器打开：`http://127.0.0.1:5173`

构建：

```bash
npm run build
# 产物在 dist/
```

## 后端地址

不在界面配置。通过环境变量 / `.env` 指定：

```bash
# .env
VITE_API_BASE_URL=http://127.0.0.1:3847
```

或直接改 `src/config.js` 的默认值。修改后需重启 `npm run dev`。

## 使用

1. 打开页面 → **注册** 或 **登录**
2. 注册成功后会显示一次性 **API Key**，请保存并填到 macOS 客户端以同步数据
3. 登录后使用会话 token 访问仪表盘；右上角可 **退出**

## 系统状态

打开 `/status` 可查看 API、数据库与登录会话健康状态（无需登录也可访问）。

## 使用教程

打开 `/guide` 可查看从注册、保存 API Key 到配置客户端与查看仪表盘的说明。

## 落地页

未登录访问 `/`（或 `/product`）会看到产品介绍落地页，含功能说明与登录 / 下载客户端入口。登录页为 `/login`；登录后访问 `/` 进入仪表盘。

客户端下载默认指向：`https://github.com/terenzzzz/Tappy`（可用 `VITE_MACOS_DOWNLOAD_URL` / `VITE_WINDOWS_DOWNLOAD_URL` 覆盖）。
