<div align="center">

<img src="img/crosslink.png" alt="CrossLink" width="100%">

**أي نموذج أجاب عن طلبك؟ وكم استغرق وكم كلّف؟**

[English](README.md) · [简体中文](README_zh.md) · [العربية](README_ar.md)

[**البدء السريع ↓**](#start) · [GitHub Issues](https://github.com/HotRiceNoodles/CrossLink-UI-Standard/issues) · [Apache 2.0](LICENSE)

</div>

هذه واجهة الويب لـ[بوابة CrossLink](https://github.com/HotRiceNoodles/CrossLink). اربط المزوّدين واضبط التوجيه وتتبّع الطلب من التجربة الأولى حتى احتساب التكلفة.

## تتبّع طلبًا واحدًا

| السؤال                | أين تجد الإجابة؟                                                                                                                                                               |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ما الإصدار المستخدم؟  | يعرض **دليل النماذج** الأسماء والإصدارات والوسوم ومراحل دورة الحياة.                                                                                                           |
| هل يناسبني النموذج؟   | جرّب المحادثة والصور وتحويل النص إلى كلام ونسخ الصوت والفيديو وResponses في **Playground**. أعد المحاولة بعد التوقف أو ولّد إجابة أخرى وراجع تكلفتها.                          |
| لماذا تغيّرت النتيجة؟ | تعرض **سجلات الطلبات** النموذج الفعلي وحالة التخزين المؤقت. ويبيّن تقرير المعاملات غير المعروفة عدد مرات تمرير الحقول أو حذفها أثناء تحويل البروتوكول أو رفضها لدى المزوّد.    |
| ما مصدر التكلفة؟      | تجمع **إحصاءات الاستخدام** الطلبات والأخطاء والرموز والتكلفة حسب معرّف الجلسة. عند توفر بيانات الحوكمة يمكنك توزيع النفقات حسب المشروع أو التطبيق أو مركز التكلفة أو المستخدم. |

> **تجربتك الأولى** — اربط مزوّدًا واضبط تعيين النموذج ثم ابدأ محادثة بالبث في Playground. افتح أحدث سجل وقارن النموذج المطلوب بالنموذج الذي أجاب.

## ✨ المزايا البارزة

### لوحة التحكم والتحليلات

نظرة شاملة في الوقت الفعلي على بنيتك التحتية للنماذج اللغوية — أحجام الطلبات، واستهلاك الرموز (Tokens)، وتفصيل التكاليف، وتوزيع استخدام النماذج، كل ذلك عبر رسوم بيانية تفاعلية.

<img src="img/homePage.png" alt="لوحة التحكم" width="800">

### إدارة عدة مزوّدين

اتصل بـ DeepSeek و Qwen و OpenAI و Anthropic وغيرها عبر نظام محوّلات (Adapters) قابل للتوصيل. يحصل كل مزوّد على فحوصات صحة الاتصال، ومراقبة الحالة، وإعدادات موحّدة.

<img src="img/Providers.png" alt="إدارة المزوّدين" width="800">

### توجيه ذكي للنماذج

ست استراتيجيات توجيه تناسب أولوياتك:

| الاستراتيجية             | الأنسب لـ                          |
| ------------------------ | ---------------------------------- |
| **عشوائي موزون**         | النقل التدريجي لحركة المرور        |
| **تناوب (Round Robin)**  | توزيع الحمل بالتساوي               |
| **أقل زمن استجابة**      | التطبيقات الحساسة للسرعة           |
| **أقل تكلفة**            | عمليات النشر الحريصة على الميزانية |
| **إطلاق كناري (Canary)** | الطرح الآمن للنماذج الجديدة        |
| **الأقل انشغالًا**       | أقصى إنتاجية (Throughput)          |

### حوكمة مفاتيح API

أنشئ مفاتيح مع تقييد النماذج المتاحة، وحدود TPM/RPM، وسقوف ميزانية يومية/أسبوعية/شهرية. يُعرض السر (Secret) مرة واحدة فقط عند الإنشاء — كما ينبغي أن يكون.

### مراقبة الطلبات

يتم تسجيل كل طلب مع تتبع كامل: النموذج المطلوب مقابل النموذج الذي خدم فعلًا، تفصيل استهلاك الرموز، زمن أول رمز (TTFT)، نسب مئوية لزمن الاستجابة، سلاسل التجاوز، إصابات الذاكرة المؤقتة، وأحداث الحماية الأمنية.

<img src="img/logs.png" alt="سجلات الطلبات" width="800">

### تحمّل الأعطال المدمج

إعادة محاولة وتجاوز تلقائي عند تعطل أحد المزوّدين. يعيد النظام توجيه الطلبات بصمت إلى النماذج السليمة، بينما ترى أنت بالضبط ما حدث في السجلات.

### السلامة المضمونة وحواجز الحماية <sub>Pro</sub>

قواعد حواجز حماية للطلبات والاستجابات، وملفات تعريف أمان التطبيقات للدفاع ضد حقن الأوامر (Prompt Injection)، وسجلات تنبيهات للمراجعة — بالإضافة إلى حارس السلوك الأساسي مع أحكام الشذوذ وتتبع التغطية (للمراقبة فقط).

### قوالب الأوامر (Prompt Templates) <sub>Pro</sub>

قوالب أوامر مُدارة بالإصدارات لهندسة السياق (Context Engineering): أدِرها وطوّرها واستشهد بها من استدعاءات API بدلًا من تضمينها برمجيًا في تطبيقاتك.

### إدارة خوادم MCP

سجّل وافحص خوادم MCP (بروتوكول سياق النموذج) — حالة الاتصال والتفاصيل في سجل موحّد.

### الفرق والتحكم بالوصول (RBAC) <sub>Enterprise</sub>

أعضاء وأدوار ومؤسسات مع صلاحيات دقيقة. تُضبط عناصر القوائم ووصول الـ API معًا حسب الصلاحية، فيرى كل دور ما يخصه فقط.

### شاشة العمليات

عرض عمليات بشاشة كبيرة لمراقبة مركز التحكم (NOC) أو الشاشات الجدارية لبوابتك في الوقت الفعلي.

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
