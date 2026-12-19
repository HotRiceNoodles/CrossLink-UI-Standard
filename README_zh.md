<div align="center">

<img src="img/crosslink.png" alt="CrossLink" width="100%">

**一次请求，哪个模型接了单？等了多久？花了多少钱？**

[English](README.md) · [简体中文](README_zh.md) · [العربية](README_ar.md)

[**快速开始 ↓**](#start) · [GitHub Issues](https://github.com/HotRiceNoodles/CrossLink-UI-Standard/issues) · [Apache 2.0](LICENSE)

</div>

CrossLink 是 [CrossLink 网关](https://github.com/HotRiceNoodles/CrossLink) 的 Web 控制台。你可以在这里接入多家模型服务、配置路由，从第一次试聊一路追踪到费用明细。

## 跟着一次请求走

| 你想知道什么？               | 去哪里看？                                                                                                                               |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 同名模型，用的是哪个版本？   | 在**模型目录**查看展示名、版本、标签和生命周期，区分测试版、正式版和已弃用的模型。                                                       |
| 模型能胜任我的任务吗？       | **Playground** 支持对话、图像、语音合成、语音转写、视频和 Responses。对话中断后可以重试，也可以重新生成回答，查看单条消息的费用。        |
| 换了供应商，为什么结果变了？ | 在**请求日志**核对实际响应模型和缓存命中情况。未知参数统计还会列出哪些字段被透传、在协议转换时被移除，或遭上游拒绝，以及各自的出现次数。 |
| 费用涨在哪里？               | 在**用量统计**按会话 ID 汇总请求数、错误数、Token 和费用。配置治理数据后，还能按项目、应用、成本中心或用户拆分支出。                     |

> **第一次上手** — 接入供应商并配置模型映射，在 Playground 发起一次流式对话。打开最新的请求日志，对照请求模型和实际响应模型，再看看首个 Token 用了多久。

## ✨ 核心特性

### 仪表盘与数据分析

一目了然的 LLM 基础设施全景视图——请求量、Token 消耗、成本拆解和模型使用分布，全部以交互式图表呈现。

<img src="img/homePage_zh.png" alt="仪表盘" width="800">

### 多供应商管理

通过可插拔的适配器体系对接 DeepSeek、通义千问、OpenAI、Anthropic 等。每个供应商支持连通性健康检测、状态监控和统一配置管理。

<img src="img/Providers_zh.png" alt="供应商管理" width="800">

### 智能模型路由

六种路由策略，满足不同优先级需求：

| 策略           | 适用场景           |
| -------------- | ------------------ |
| **加权随机**   | 渐进式流量迁移     |
| **轮询**       | 均匀负载分配       |
| **最低延迟**   | 延迟敏感型应用     |
| **最低成本**   | 预算优先部署       |
| **金丝雀发布** | 安全的模型灰度上线 |
| **最闲优先**   | 最大化吞吐量       |

### API 密钥治理

创建密钥时可限定可用模型、TPM/RPM 限制和日/周/月预算上限。密钥 Secret 仅在创建时展示一次——安全就该如此。

### 请求可观测性

每次请求都有完整链路记录：请求的目标模型与实际服务模型、Token 用量明细、TTFT（首 Token 延迟）、延迟分位数、降级链路、缓存命中和安全护栏触发事件。

<img src="img/logs_zh.png" alt="请求日志" width="800">

### 内置容错

当供应商不可用时自动重试与降级。系统静默地将请求路由到健康模型，同时你在日志中能看到完整的故障链路。

### 内容安全与护栏 <sub>Pro</sub>

请求/响应护栏规则、面向提示词注入防御的应用安全档案、可回溯的告警日志——另有行为基线防护，提供异常裁决与覆盖率追踪（仅观察模式）。

### 提示词模板 <sub>Pro</sub>

面向 Context Engineering 的版本化提示词模板：统一管理、迭代，并在 API 调用中引用，无需在应用中硬编码提示词。

### MCP 服务器管理

注册并查看 MCP（Model Context Protocol）服务器——连通性状态与详情，统一登记管理。

### 团队与 RBAC <sub>Enterprise</sub>

成员、角色与组织，配合细粒度权限位。菜单入口与 API 访问均按权限门控，每个角色只看到它该看到的。

### 运维大屏

面向 NOC / 大屏投放的实时运维视图，全屏监控网关运行状态。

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
