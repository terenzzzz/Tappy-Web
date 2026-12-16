# Tappy Web

独立前端仪表盘（Vite + Vue）。注册 / 登录后查看云端数据，支持多台设备（macOS / Windows）合并统计，也可按日期、设备筛选。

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
2. 注册成功后会显示一次性 **API Key**，请保存并填到各台电脑的客户端（macOS / Windows）以同步数据
3. 登录后使用会话 token 访问仪表盘；右上角可 **退出**

## 仪表盘

- **日期**：顶部日期条可前后翻天、点击选择任意日期，查看当天的按键次数、热力图、高频键、组合键与趋势。
- **设备筛选**：默认「全部设备」为各设备求和；也可只看某一台设备。
  - 设备 ≤ 3 台且同一行放得下时，直接展开为按钮组，点击切换；
  - 设备更多或空间不足（窄窗口、查看非今天时多出「回到今天」按钮等）时，自动改用自定义下拉框。
- **设备占比**：「全部设备」下合计数字下方以列表展示各设备的按键量与占比（含系统图标）；只有一台设备有数据时同样显示。点击某一行可切换到该设备。
- **账号设置**（右上角头像）：查看 / 复制 / 重新生成 API Key，并列出**已添加的设备**（名称、系统、最近活跃时间）。

### 设备如何识别

设备信息全部由客户端上报（`deviceId`、`deviceName`、`platform`），服务端不校验，详见后端 README。

- 名称取 `deviceName`；没有名称的显示为「未知设备」（即旧客户端不带 `deviceId` 时记为 `default` 的数据）。
- 系统图标按 `platform` 显示（`macos` / `windows` / `linux`）。
- 「最近活跃」为服务端最后一次收到该设备上报的时间，5 分钟内显示绿点；它反映的是**上报频率**，不是用户最后一次操作键盘的时间，且打开设置面板时计算一次，不会自动刷新。

## 系统状态

打开 `/status` 可查看 API、数据库与登录会话健康状态（无需登录也可访问）。

## 使用教程

打开 `/guide` 可查看从注册、保存 API Key 到配置客户端与查看仪表盘的说明。

## 落地页

未登录访问 `/`（或 `/product`）会看到产品介绍落地页，含功能说明与登录 / 下载客户端入口。登录页为 `/login`；登录后访问 `/` 进入仪表盘。

落地页的「多设备同步」「按日期 / 设备过滤」等功能块带有可点击的交互预览（使用内置演示数据，不请求后端）。

客户端统一从发布页下载，默认指向：`https://github.com/terenzzzz/Tappy/releases`，可用 `VITE_CLIENT_DOWNLOAD_URL` 覆盖（旧的 `VITE_MACOS_DOWNLOAD_URL` / `VITE_WINDOWS_DOWNLOAD_URL` 仍作为兜底）。

## 目录说明

| 路径 | 说明 |
|------|------|
| `src/main.js` | 按路径选择页面：`/` 落地页、`/dashboard` 仪表盘、`/login`、`/status`、`/guide` |
| `src/App.vue` | 仪表盘 |
| `src/devices.js` | 设备名称、平台名称、最近活跃时间等共用逻辑 |
| `src/components/DeviceSelect.vue` | 设备筛选控件（按钮组 / 下拉自动切换） |
| `src/components/PlatformIcon.vue` | macOS / Windows / Linux 系统图标 |
| `src/components/SettingsPanel.vue` | 账号设置（API Key、已添加设备） |
| `src/components/LandingPage.vue` | 落地页 |
