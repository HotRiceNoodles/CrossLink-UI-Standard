<div align="center">

# CrossLink

**Enterprise-grade LLM API Gateway Management Platform**

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)
[![Vue 3](https://img.shields.io/badge/Vue-3.5-4FC08D?logo=vuedotjs&logoColor=white)](https://vuejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)

[English](#-overview) | [中文](README_zh.md) | [العربية](README_ar.md)

</div>

---

CrossLink is a production-ready API gateway designed for teams that need unified access to multiple LLM providers. It provides intelligent routing, real-time observability, and fine-grained access control through an intuitive management dashboard.

**This repository contains the web dashboard (frontend).** The backend service lives at [CrossLink](https://github.com/HotRiceNoodles/CrossLink).

## Why CrossLink?

Managing multiple LLM APIs is painful. Different providers, different pricing models, different failure modes. CrossLink solves this by sitting between your applications and LLM providers, giving you a single consistent API endpoint with:

- **Smart routing** that sends requests to the best model based on cost, latency, or custom weights
- **Automatic failover** so your users never see an outage
- **Real-time cost tracking** across all providers and models
- **Token-level access control** with budget limits and rate limiting

## ✨ Highlights

### Dashboard & Analytics

Real-time overview of your entire LLM infrastructure at a glance — request volumes, token consumption, cost breakdowns, and model usage distribution, all with interactive charts.

<img src="img/homePage.png" alt="Dashboard" width="800">

### Multi-Provider Management

Connect to DeepSeek, Qwen, OpenAI, Anthropic, and more through a pluggable adapter system. Each provider gets connectivity health checks, status monitoring, and unified configuration.

<img src="img/Providers.png" alt="Provider Management" width="800">

### Intelligent Model Routing

Six routing strategies to match your priorities:

| Strategy            | Best For                     |
| ------------------- | ---------------------------- |
| **Weighted Random** | Gradual traffic shifting     |
| **Round Robin**     | Even load distribution       |
| **Least Latency**   | Speed-optimized applications |
| **Least Cost**      | Budget-conscious deployments |
| **Canary**          | Safe model rollouts          |
| **Least Busy**      | Maximum throughput           |

### API Key Governance

Create keys with scoped model access, TPM/RPM limits, and daily/weekly/monthly budget caps. Secrets are shown only once at creation — just like they should be.

### Request Observability

Every request is logged with full traceability: which model was requested vs. which actually served, token breakdown, TTFT (Time To First Token), latency percentiles, fallback chains, cache hits, and guardrail events.

<img src="img/logs.png" alt="Request Logs" width="800">

### Built-in Fault Tolerance

Automatic retry and fallback when a provider goes down. The system silently reroutes to healthy models while you see exactly what happened in the logs.

### Content Safety & Guardrails <sub>Pro</sub>

Guardrail rules for requests and responses, app security profiles for prompt-injection defense, alert logs for review — plus a behavior baseline guard with anomaly verdicts and coverage tracking (observe-only).

### Prompt Templates <sub>Pro</sub>

Versioned prompt templates for context engineering: manage, iterate, and reference your prompts from API calls instead of hard-coding them in applications.

### MCP Server Management

Register and inspect MCP (Model Context Protocol) servers — connectivity status and details in a unified registry.

### Team & RBAC <sub>Enterprise</sub>

Members, roles, and organizations with fine-grained permission bits. Menu entries and API access are both gated by permission, so each role sees exactly what it should.

### Playground

Test models, routing strategies, and prompts directly from the dashboard with streaming responses — no curl required.

### Operations Screen

A large-screen operations view for NOC / wall-display monitoring of the gateway in real time.

### Editions

| Capability                                       | Community | Pro | Enterprise |
| ------------------------------------------------ | :-------: | :-: | :--------: |
| Routing, keys, dashboard, logs, MCP, playground  |    ✅     | ✅  |     ✅     |
| Content safety, behavior guard, prompt templates |     —     | ✅  |     ✅     |
| Members / roles / organizations (RBAC)           |     —     |  —  |     ✅     |

## 🛠 Tech Stack

| Layer         | Choice                                                                          |
| ------------- | ------------------------------------------------------------------------------- |
| **Framework** | [Vue 3](https://vuejs.org/) + [TypeScript 5.7](https://www.typescriptlang.org/) |
| **Build**     | [Vite 6](https://vitejs.dev/)                                                   |
| **UI**        | [Arco Design Vue](https://arco.design/vue)                                      |
| **State**     | [Pinia](https://pinia.vuejs.org/)                                               |
| **Charts**    | [ECharts 5](https://echarts.apache.org/)                                        |
| **i18n**      | [vue-i18n](https://vue-i18n.intlify.dev/) — English, 简体中文, 한국어, العربية  |
| **Testing**   | [Vitest](https://vitest.dev/) + happy-dom                                       |

## 🚀 Getting Started

### Prerequisites

- **Node.js** >= 18
- **pnpm** (recommended) or npm
- **CrossLink backend** running on `localhost:8080` — see [CrossLink](https://github.com/HotRiceNoodles/CrossLink) for setup

### Install & Run

```bash
# Clone the repository
git clone https://github.com/HotRiceNoodles/CrossLinkweb.git
cd CrossLinkweb

# Install dependencies
pnpm install

# Start dev server (runs at http://localhost:5180)
pnpm dev
```

API requests are automatically proxied to `http://localhost:8080` in development mode.

### Build for Production

```bash
pnpm build
```

### Type Checking

```bash
pnpm type-check
```

### Testing & Linting

```bash
pnpm test        # run unit tests (Vitest)
pnpm lint        # lint & auto-fix (ESLint)
```

## 📁 Project Structure

```
src/
├── api/              # API request layer (Axios + interceptors)
├── assets/           # Static assets & global styles
├── components/       # Shared components
├── composables/      # Cross-page composables (CRUD, onboarding, playground streaming…)
├── hooks/            # UI hooks (useLoading, useVisible, etc.)
├── layout/           # Layout shells (sidebar, navbar, breadcrumbs)
├── locale/           # i18n bundles (en-US, zh-CN, ko-KR, ar-EG)
├── logger/           # Frontend logging module
├── router/           # Route definitions & guards (permission / tier gating)
├── store/            # Pinia state management
├── types/            # TypeScript type definitions
├── utils/            # Utility functions
└── views/            # Page components
    ├── dashboard/    # Analytics & system overview
    ├── provider/     # Provider CRUD & health checks
    ├── model/        # Model configuration & routing
    ├── key/          # API key lifecycle management
    ├── ops/          # Request logs, request debugging, usage statistics
    ├── error-rule/   # Error classification rules for observability
    ├── mcp/          # MCP server registry & detail
    ├── playground/   # Interactive model testing with streaming
    ├── prompt-templates/ # Prompt template management (Pro+)
    ├── safety/       # Guardrail rules, app security profiles, alert logs (Pro+)
    ├── behavior/     # Behavior baseline guard (Pro+)
    ├── auth/         # Members, roles & organizations (Enterprise)
    ├── global/       # Cross-organization admin views
    ├── screen/       # Large-screen operations view
    ├── settings/     # System settings
    ├── license/      # License & edition management
    ├── pat/          # Personal access tokens
    └── login/        # Authentication
```

## 🧭 Roadmap

- [ ] Custom alerting rules
- [ ] Cost budget alerts (email/webhook)
- [ ] Dark mode support
- [ ] Docker Compose one-click deployment

_Have an idea? [Open an issue](https://github.com/HotRiceNoodles/CrossLinkweb/issues) or start a discussion!_

## 🤝 Contributing

We welcome contributions of all sizes — bug fixes, features, docs, or even just reporting issues.

1. **Fork** the repository
2. **Create** a feature branch: `git checkout -b feat/my-feature`
3. **Commit** your changes: `git commit -m 'feat: add amazing feature'`
4. **Push** to your fork: `git push origin feat/my-feature`
5. **Open** a Pull Request

Please make sure `pnpm type-check`, `pnpm lint` and `pnpm test` pass before submitting.

## 📄 License

This project is licensed under the [Apache License 2.0](LICENSE).

---

<div align="center">

**If CrossLink helps you manage your LLM APIs, consider giving us a star — it helps others find the project.**

[![Star History Chart](https://api.star-history.com/svg?repos=HotRiceNoodles/CrossLink-UI-Standard&type=Date)](https://star-history.com/#HotRiceNoodles/CrossLink-UI-Standard&Date)

</div>
