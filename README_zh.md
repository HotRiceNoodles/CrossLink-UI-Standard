<div align="center">

<img src="img/crosslink.png" alt="CrossLink" width="100%">

**一次请求，哪个模型接了单？等了多久？花了多少钱？**

[English](README.md) · [简体中文](README_zh.md) · [العربية](README_ar.md)

[**快速开始 ↓**](#start) · [GitHub Issues](https://github.com/HotRiceNoodles/CrossLink-UI-Standard/issues) · [Apache 2.0](LICENSE)

</div>

[CrossLink 网关](https://github.com/HotRiceNoodles/CrossLink) 的 Web 控制台。集中试用模型、分配流量、追踪费用。

<img src="img/homePage_zh.png" alt="仪表盘" width="100%">

在 **Playground** 体验对话、图像、语音合成、转写、视频和 Responses。重试一条消息，看看这次花了多少。

## 请求往哪里走？

![请求往哪里走？](img/routing.png)

在模型目录确认版本，再按延迟、成本或负载选路。也可以用加权随机或轮询分流，用金丝雀发布试跑新模型，配置重试与故障降级。

<details>
<summary>查看供应商管理界面</summary>

<img src="img/Providers_zh.png" alt="供应商管理" width="800">

</details>

## 最终由哪个模型回答？

![最终由哪个模型回答？](img/trace.png)

对照请求模型与实际响应模型，查看首个 Token 耗时、缓存命中和降级路径。切换供应商后，还能查出哪些未知参数被移除或拒绝。

按会话汇总费用。配置治理数据后，还能按项目、应用、成本中心或用户拆分支出。

<details>
<summary>查看请求日志界面</summary>

<img src="img/logs_zh.png" alt="请求日志" width="800">

</details>

<details>
<summary>更多管理功能</summary>

按密钥设置预算、限流和模型权限，检查 MCP 服务状态，在运维大屏监控网关。

- **Pro** — 安全护栏与提示词版本管理
- **Enterprise** — 角色与组织权限管理

</details>

## 🛠 技术栈

| 层级         | 选型                                                                                                            |
| ------------ | --------------------------------------------------------------------------------------------------------------- |
| **框架**     | [Vue 3](https://vuejs.org/) + [TypeScript 5.7](https://www.typescriptlang.org/)                                 |
| **构建**     | [Vite 6](https://vitejs.dev/)                                                                                   |
| **UI**       | [Arco Design Vue](https://arco.design/vue)                                                                      |
| **状态管理** | [Pinia](https://pinia.vuejs.org/)                                                                               |
| **图表**     | [ECharts 5](https://echarts.apache.org/)                                                                        |
| **国际化**   | [vue-i18n](https://vue-i18n.intlify.dev/) — 简体中文 · English · 日本語 · 한국어 · Deutsch · Français · العربية |
| **测试**     | [Vitest](https://vitest.dev/) + happy-dom                                                                       |

<a id="start"></a>

## 🚀 快速开始

### 环境要求

- **Node.js** >= 18
- **pnpm**（推荐）或 npm
- **CrossLink 后端**运行在 `localhost:8080` — 安装步骤见 [CrossLink](https://github.com/HotRiceNoodles/CrossLink)

### 安装与运行

```bash
# 克隆仓库
git clone https://github.com/HotRiceNoodles/CrossLink-UI-Standard.git
cd CrossLink-UI-Standard

# 安装依赖
pnpm install

# 启动开发服务器 (运行在 http://localhost:5180)
pnpm dev
```

开发模式下，API 请求会自动代理到 `http://localhost:8080`。

### 生产构建

```bash
pnpm build
```

### 类型检查

```bash
pnpm type-check
```

### 测试与代码检查

```bash
pnpm test        # 运行单元测试 (Vitest)
pnpm lint        # 代码检查并自动修复 (ESLint)
```

## 📁 项目结构

```
src/
├── api/              # API 请求层 (Axios 拦截器)
├── assets/           # 静态资源与全局样式
├── components/       # 通用组件
├── composables/      # 跨页面组合式函数 (CRUD、引导向导、沙箱流式…)
├── hooks/            # UI 组合式函数 (useLoading, useVisible 等)
├── layout/           # 布局组件 (侧边栏, 导航栏, 面包屑)
├── locale/           # 国际化语言包 (zh-CN, en-US, ko-KR, ar-EG, ja-JP, de-DE, fr-FR)
├── logger/           # 前端日志模块
├── router/           # 路由定义与守卫 (权限 / 版本门控)
├── store/            # Pinia 状态管理
├── types/            # TypeScript 类型定义
├── utils/            # 工具函数
└── views/            # 页面组件
    ├── dashboard/    # 数据分析与系统概览
    ├── provider/     # 供应商管理与健康检测
    ├── model/        # 模型配置与路由策略
    ├── key/          # API 密钥生命周期管理
    ├── ops/          # 请求日志、请求调试、用量统计
    ├── error-rule/   # 错误归类规则（可观测性）
    ├── mcp/          # MCP 服务器登记与详情
    ├── playground/   # 交互式模型调试（流式）
    ├── prompt-templates/ # 提示词模板管理 (Pro+)
    ├── safety/       # 护栏规则、应用安全档案、告警日志 (Pro+)
    ├── behavior/     # 行为基线防护 (Pro+)
    ├── auth/         # 成员、角色与组织 (Enterprise)
    ├── global/       # 跨组织管理视图
    ├── screen/       # 运维大屏
    ├── settings/     # 系统设置
    ├── license/      # 许可证与版本管理
    ├── pat/          # 个人访问令牌
    └── login/        # 登录认证
```

## 🤝 参与贡献

我们欢迎各种形式的贡献——Bug 修复、新功能、文档改进，哪怕只是提一个问题。

1. **Fork** 本仓库
2. **创建**功能分支：`git checkout -b feat/my-feature`
3. **提交**更改：`git commit -m 'feat: add amazing feature'`
4. **推送**到你的 Fork：`git push origin feat/my-feature`
5. **发起** Pull Request

提交前请确保 `pnpm type-check`、`pnpm lint` 和 `pnpm test` 通过。

## 📄 许可证

本项目基于 [Apache License 2.0](LICENSE) 开源。

---

<div align="center">

**如果 CrossLink 对你的 LLM API 管理有帮助，欢迎给我们一个 Star — 这能帮助更多人发现这个项目。**

[![Star History Chart](https://api.star-history.com/svg?repos=HotRiceNoodles/CrossLink-UI-Standard&type=Date)](https://star-history.com/#HotRiceNoodles/CrossLink-UI-Standard&Date)

</div>
