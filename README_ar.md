<div align="center">

<img src="img/crosslink.png" alt="CrossLink" width="100%">

**أي نموذج أجاب عن طلبك؟ وكم استغرق وكم كلّف؟**

[English](README.md) · [简体中文](README_zh.md) · [العربية](README_ar.md)

[**البدء السريع ↓**](#start) · [GitHub Issues](https://github.com/HotRiceNoodles/CrossLink-UI-Standard/issues) · [Apache 2.0](LICENSE)

</div>

واجهة الويب لـ[بوابة CrossLink](https://github.com/HotRiceNoodles/CrossLink) لاختبار النماذج وتوجيه الطلبات ومتابعة التكاليف.

<img src="img/homePage.png" alt="لوحة التحكم" width="100%">

جرّب المحادثة والصور وتحويل النص إلى كلام ونسخ الصوت والفيديو وResponses في **Playground**. أعد المحاولة وقارن تكلفة الرسائل.

## إلى أين يذهب الطلب؟

![إلى أين يذهب الطلب؟](img/routing.png)

تحقق من الإصدار في دليل النماذج. وجّه الطلبات حسب زمن الاستجابة أو التكلفة أو الحمل، أو وزّعها بالأوزان أو بالتناوب. جرّب الإطلاق التدريجي واضبط إعادة المحاولة والتحويل الاحتياطي.

<details>
<summary>عرض المزوّدين</summary>

<img src="img/Providers.png" alt="إدارة المزوّدين" width="800">

</details>

## أي نموذج أجاب؟

![أي نموذج أجاب؟](img/trace.png)

قارن النموذج المطلوب بالفعلي وراجع زمن أول رمز والتخزين المؤقت ومسار التحويل. تتبّع المعاملات غير المعروفة التي حُذفت أو رُفضت.

اجمع التكاليف حسب الجلسة أو حسب المشروع والتطبيق ومركز التكلفة والمستخدم عند توفر بيانات الحوكمة.

<details>
<summary>عرض سجل الطلبات</summary>

<img src="img/logs.png" alt="سجلات الطلبات" width="800">

</details>

<details>
<summary>أدوات الإدارة</summary>

اضبط الميزانية وحدود الطلبات والوصول للنماذج لكل مفتاح. افحص خوادم MCP وتابع شاشة العمليات.

- **Pro** — حواجز الحماية وإدارة إصدارات القوالب
- **Enterprise** — صلاحيات الأدوار والمؤسسات

</details>

## 🛠 التقنيات المستخدمة

| الطبقة              | الاختيار                                                                                                        |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| **الإطار**          | [Vue 3](https://vuejs.org/) + [TypeScript 5.7](https://www.typescriptlang.org/)                                 |
| **البناء**          | [Vite 6](https://vitejs.dev/)                                                                                   |
| **واجهة المستخدم**  | [Arco Design Vue](https://arco.design/vue)                                                                      |
| **إدارة الحالة**    | [Pinia](https://pinia.vuejs.org/)                                                                               |
| **الرسوم البيانية** | [ECharts 5](https://echarts.apache.org/)                                                                        |
| **التدويل**         | [vue-i18n](https://vue-i18n.intlify.dev/) — 简体中文 · English · 日本語 · 한국어 · Deutsch · Français · العربية |
| **الاختبارات**      | [Vitest](https://vitest.dev/) + happy-dom                                                                       |

<a id="start"></a>

## 🚀 البدء السريع

### المتطلبات المسبقة

- **Node.js** >= 18
- **pnpm** (موصى به) أو npm
- **الواجهة الخلفية لـ CrossLink** تعمل على `localhost:8080` — راجع [CrossLink](https://github.com/HotRiceNoodles/CrossLink) لخطوات الإعداد

### التثبيت والتشغيل

```bash
# استنساخ المستودع
git clone https://github.com/HotRiceNoodles/CrossLink-UI-Standard.git
cd CrossLink-UI-Standard

# تثبيت الاعتماديات
pnpm install

# بدء خادم التطوير (يعمل على http://localhost:5180)
pnpm dev
```

في وضع التطوير، تُوجَّه طلبات API تلقائيًا إلى `http://localhost:8080`.

### بناء نسخة الإنتاج

```bash
pnpm build
```

### فحص الأنواع

```bash
pnpm type-check
```

### الاختبارات وفحص الكود

```bash
pnpm test        # تشغيل اختبارات الوحدة (Vitest)
pnpm lint        # فحص الكود والإصلاح التلقائي (ESLint)
```

## 📁 هيكل المشروع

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

## 🤝 المساهمة

نرحب بمساهمات من جميع الأحجام — إصلاح الأخطاء، أو الميزات، أو التوثيق، أو حتى مجرد الإبلاغ عن المشكلات.

1. **اعمل Fork** للمستودع
2. **أنشئ** فرع ميزة: `git checkout -b feat/my-feature`
3. **التزم** بتغييراتك: `git commit -m 'feat: add amazing feature'`
4. **ادفع** إلى الـ Fork الخاص بك: `git push origin feat/my-feature`
5. **افتح** طلب سحب (Pull Request)

يرجى التأكد من نجاح `pnpm type-check` و `pnpm lint` و `pnpm test` قبل الإرسال.

## 📄 الترخيص

هذا المشروع مرخّص بموجب [رخصة Apache 2.0](LICENSE).

---

<div align="center">

**إذا ساعدك CrossLink في إدارة واجهات API للنماذج اللغوية الخاصة بك، ففكّر في منحنا نجمة — فهذا يساعد الآخرين على اكتشاف المشروع.**

[![Star History Chart](https://api.star-history.com/svg?repos=HotRiceNoodles/CrossLink-UI-Standard&type=Date)](https://star-history.com/#HotRiceNoodles/CrossLink-UI-Standard&Date)

</div>
