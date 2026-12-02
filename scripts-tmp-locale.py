import io

def build(title, subtitle, entries):
    lines = [f"  promptSecurity: {{", f"    title: '{title}',", f"    subtitle: '{subtitle}',"]
    for k, v in entries:
        lines.append(f"    {k}: '{v}',")
    lines.append("  },")
    return "\n".join(lines) + "\n"

ZH = build('应用安全档案',
  '应用的长期安全策略（用途/允许任务/禁项/数据边界），发布后绑定到 API Key 随请求注入审核上下文',
  [("tabProfiles","安全档案"),("tabBindings","Key 绑定"),("tabReviews","审核服务"),
   ("orgRequired","此模块需要组织上下文——请先在右上角选择组织。"),
   ("newProfile","新建档案"),("editProfile","编辑档案"),("profileName","名称"),("profilePurpose","应用用途"),
   ("purposeTip","只表达应用长期策略，不能作为当前用户授权"),("allowedTasks","允许的任务"),("forbidden","禁项"),
   ("dataBoundary","数据边界"),("revision","草稿版本"),("published","已发布"),("draftOnly","未发布"),
   ("boundKeys","绑定 Key"),("updatedAt","更新时间"),("history","历史"),("historyTitle","发布历史 — {0}"),
   ("versionCol","版本"),("actorCol","发布人"),("publish","发布"),("publishTip","发布草稿 r{0} 为正式版本（可绑定到 Key）？"),
   ("publishSuccess","已发布"),("deleteTip","删除后不可恢复；仅无绑定的档案可删除。"),
   ("deleteBound","该档案仍绑定着 API Key，请先在「Key 绑定」中解绑。"),
   ("revisionConflict","版本已变化（他人已修改或已发布），已刷新，请重试。"),
   ("namePurposeRequired","请填写名称和应用用途"),
   ("bindingsTip","勾选 Key 后选择目标档案应用；只有已发布的档案可绑定，「解绑」会清除所选 Key 的档案。"),
   ("pickProfile","选择目标档案"),("unbind","（解绑）"),("applyBinding","应用到 {0} 个 Key"),("keyName","API Key"),
   ("boundProfile","绑定的档案"),("bindFail","绑定失败：档案未发布或 Key 不可用"),
   ("connectReview","接入审核服务"),("reviewName","名称"),("reviewKind","类型"),("kindLocal","网关内模型"),
   ("kindRemote","外部端点"),("kindLocalTip","经网关内 openai 兼容模型路由，凭据由网关托管"),("reviewModel","模型"),
   ("pickModel","选择模型"),("endpoint","端点"),("token","访问令牌"),("modelVersion","模型版本"),
   ("reviewThreshold","阈值"),("reviewTimeout","超时"),("reviewHealth","健康"),("checkHealth","健康检查")])

EN = build('Application Security Profiles',
  'Long-lived app security policy (purpose / allowed tasks / forbidden / data boundary); publish and bind to API keys so it rides the review context of every request',
  [("tabProfiles","Profiles"),("tabBindings","Key bindings"),("tabReviews","Review services"),
   ("orgRequired","This module requires an organization context — pick one in the top-right switcher first."),
   ("newProfile","New profile"),("editProfile","Edit profile"),("profileName","Name"),("profilePurpose","Purpose"),
   ("purposeTip","Expresses long-lived app policy only — never a grant for the current user"),
   ("allowedTasks","Allowed tasks"),("forbidden","Forbidden"),("dataBoundary","Data boundary"),
   ("revision","Draft rev"),("published","Published"),("draftOnly","draft"),("boundKeys","Bound keys"),
   ("updatedAt","Updated"),("history","History"),("historyTitle","Publish history — {0}"),
   ("versionCol","Version"),("actorCol","Published by"),("publish","Publish"),
   ("publishTip","Publish draft r{0} as an official version (bindable to keys)?"),
   ("publishSuccess","Published"),("deleteTip","Irreversible; only profiles with no bindings can be deleted."),
   ("deleteBound","The profile is still bound to API keys — unbind them in Key bindings first."),
   ("revisionConflict","Revision changed (edited or published elsewhere) — refreshed, retry."),
   ("namePurposeRequired","Name and purpose are required"),
   ("bindingsTip","Select keys and apply a target profile; only published profiles bind, and unbind clears the selection."),
   ("pickProfile","Pick target profile"),("unbind","(unbind)"),("applyBinding","Apply to {0} key(s)"),("keyName","API key"),
   ("boundProfile","Bound profile"),("bindFail","Binding failed: profile not published or key unavailable"),
   ("connectReview","Connect review service"),("reviewName","Name"),("reviewKind","Kind"),
   ("kindLocal","In-gateway model"),("kindRemote","External endpoint"),
   ("kindLocalTip","Routed through an in-gateway OpenAI-compatible model; credentials stay gateway-side"),
   ("reviewModel","Model"),("pickModel","Pick a model"),("endpoint","Endpoint"),("token","Access token"),
   ("modelVersion","Model version"),("reviewThreshold","Threshold"),("reviewTimeout","Timeout"),
   ("reviewHealth","Health"),("checkHealth","Health check")])

AR = build('ملفات أمان التطبيقات',
  'سياسة أمان طويلة الأمد للتطبيق (الغرض/المهام المسموحة/الممنوعات/حدود البيانات)؛ انشرها واربطها بمفاتيح API لتصاحب سياق المراجعة في كل طلب',
  [("tabProfiles","الملفات"),("tabBindings","ربط المفاتيح"),("tabReviews","خدمات المراجعة"),
   ("orgRequired","تتطلب هذه الوحدة سياق مؤسسة — اختر واحدة من المبدّل أعلى اليمين أولًا."),
   ("newProfile","ملف جديد"),("editProfile","تحرير الملف"),("profileName","الاسم"),("profilePurpose","الغرض"),
   ("purposeTip","يعبّر عن سياسة التطبيق طويلة الأمد فقط — وليست منحًا للمستخدم الحالي"),
   ("allowedTasks","المهام المسموحة"),("forbidden","الممنوعات"),("dataBoundary","حدود البيانات"),
   ("revision","إصدار المسودة"),("published","منشور"),("draftOnly","مسودة"),("boundKeys","المفاتيح المرتبطة"),
   ("updatedAt","التحديث"),("history","السجل"),("historyTitle","سجل النشر — {0}"),
   ("versionCol","الإصدار"),("actorCol","نشره"),("publish","نشر"),
   ("publishTip","نشر المسودة r{0} كإصدار رسمي (قابل للربط بالمفاتيح)؟"),
   ("publishSuccess","تم النشر"),("deleteTip","لا يمكن التراجع؛ تُحذف فقط الملفات بلا ربط."),
   ("deleteBound","ما زال الملف مرتبطًا بمفاتيح API — فك الربط من «ربط المفاتيح» أولًا."),
   ("revisionConflict","تغيّر الإصدار (حُرّر أو نُشر من جهة أخرى) — تم التحديث، أعد المحاولة."),
   ("namePurposeRequired","الاسم والغرض مطلوبان"),
   ("bindingsTip","حدد المفاتيح ثم طبّق الملف الهدف؛ الملفات المنشورة فقط قابلة للربط، وفك الربط يمسح الملف عن المحدد."),
   ("pickProfile","اختر الملف الهدف"),("unbind","(فك الربط)"),("applyBinding","تطبيق على {0} مفتاح"),("keyName","مفتاح API"),
   ("boundProfile","الملف المرتبط"),("bindFail","فشل الربط: الملف غير منشور أو المفتاح غير متاح"),
   ("connectReview","ربط خدمة مراجعة"),("reviewName","الاسم"),("reviewKind","النوع"),
   ("kindLocal","نموذج داخل البوابة"),("kindRemote","نقطة خارجية"),
   ("kindLocalTip","يُوجَّه عبر نموذج متوافق مع OpenAI داخل البوابة؛ تبقى بيانات الاعتماد لدى البوابة"),
   ("reviewModel","النموذج"),("pickModel","اختر نموذجًا"),("endpoint","النقطة"),("token","رمز الوصول"),
   ("modelVersion","إصدار النموذج"),("reviewThreshold","العتبة"),("reviewTimeout","المهلة"),
   ("reviewHealth","الصحة"),("checkHealth","فحص الصحة")])

menus = {
  'zh-CN': ("    safetyAlerts: '告警日志',", "    safetyAlerts: '告警日志',\n    promptSecurity: '应用安全档案',"),
  'en-US': ("    safetyAlerts: 'Alert Logs',", "    safetyAlerts: 'Alert Logs',\n    promptSecurity: 'App Security Profiles',"),
  'ar-EG': ("    safetyAlerts: 'سجل التنبيهات',", "    safetyAlerts: 'سجل التنبيهات',\n    promptSecurity: 'ملفات أمان التطبيقات',"),
}
blocks = {'zh-CN': ZH, 'en-US': EN, 'ar-EG': AR}

for name, block in blocks.items():
    path = f'src/locale/{name}.ts'
    s = io.open(path, encoding='utf-8').read()
    anchor = '\n  behavior: {'
    assert s.count(anchor) == 1, (name, 'anchor', s.count(anchor))
    s = s.replace(anchor, '\n' + block + '  behavior: {', 1)
    old, new = menus[name]
    assert s.count(old) == 1, (name, 'menu', s.count(old))
    s = s.replace(old, new, 1)
    io.open(path, 'w', encoding='utf-8', newline='').write(s)
    print('ok', name)
