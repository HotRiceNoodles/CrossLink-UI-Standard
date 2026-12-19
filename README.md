<div align="center">

<img src="img/crosslink.png" alt="CrossLink" width="100%">

**One gateway. Which model answered, how fast, and at what cost?**

[English](README.md) · [简体中文](README_zh.md) · [العربية](README_ar.md)

[**Quick start ↓**](#start) · [GitHub Issues](https://github.com/HotRiceNoodles/CrossLink-UI-Standard/issues) · [Apache 2.0](LICENSE)

</div>

The web console for the [CrossLink gateway](https://github.com/HotRiceNoodles/CrossLink). Test models, route traffic and track spend across providers.

<img src="img/homePage.png" alt="Dashboard" width="100%">

Try chat, images, speech synthesis, transcription, video and Responses in **Playground**. Retry a message and check its cost.

## Where should a request go?

![Where should a request go?](img/routing.png)

Check versions in the model catalog. Route by latency, cost or load, split traffic with weights or round robin, or test a canary release. Configure retries and fallback for outages.

<details>
<summary>View providers</summary>

<img src="img/Providers.png" alt="Provider Management" width="800">

</details>

## Which model answered?

![Which model answered?](img/trace.png)

Compare requested and served models, time to first token, cache hits and fallback paths. Check which unknown parameters were dropped or rejected.

Group costs by session or, with governance data, by project, application, cost center or user.

<details>
<summary>View request logs</summary>

<img src="img/logs.png" alt="Request Logs" width="800">

</details>

<details>
<summary>More controls</summary>

Set API key budgets, rate limits and model access. Inspect MCP servers and monitor the operations screen.

- **Pro** — Guardrails and versioned prompts
- **Enterprise** — Roles and organization permissions

</details>

## 🛠 Tech Stack

| Layer         | Choice                                                                                                          |
| ------------- | --------------------------------------------------------------------------------------------------------------- |
| **Framework** | [Vue 3](https://vuejs.org/) + [TypeScript 5.7](https://www.typescriptlang.org/)                                 |
| **Build**     | [Vite 6](https://vitejs.dev/)                                                                                   |
| **UI**        | [Arco Design Vue](https://arco.design/vue)                                                                      |
| **State**     | [Pinia](https://pinia.vuejs.org/)                                                                               |
| **Charts**    | [ECharts 5](https://echarts.apache.org/)                                                                        |
| **i18n**      | [vue-i18n](https://vue-i18n.intlify.dev/) — 简体中文 · English · 日本語 · 한국어 · Deutsch · Français · العربية |
| **Testing**   | [Vitest](https://vitest.dev/) + happy-dom                                                                       |

<a id="start"></a>

## 🚀 Getting Started

### Prerequisites

- **Node.js** >= 18
- **pnpm** (recommended) or npm
- **CrossLink backend** running on `localhost:8080` — see [CrossLink](https://github.com/HotRiceNoodles/CrossLink) for setup

### Install & Run

```bash
# Clone the repository
git clone https://github.com/HotRiceNoodles/CrossLink-UI-Standard.git
cd CrossLink-UI-Standard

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
├── locale/           # i18n bundles (en-US, zh-CN, ko-KR, ar-EG, ja-JP, de-DE, fr-FR)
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
