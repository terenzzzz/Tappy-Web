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
