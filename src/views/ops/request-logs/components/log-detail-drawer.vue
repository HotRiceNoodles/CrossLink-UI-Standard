<template>
  <a-drawer
    :visible="visible"
    :width="720"
    unmount-on-close
    @cancel="emit('update:visible', false)"
  >
    <template #title>
      <!-- 标题只在有列表行时渲染（沿用 log 判断）；viewLog = 详情 ?? 列表行，一并判断只为让类型收窄 -->
      <div v-if="log && viewLog" class="drawer-title-row">
        <div class="drawer-title-left">
          <span class="drawer-request-id">{{ viewLog.request_id }}</span>
          <a-button size="mini" type="text" @click="handleCopy(viewLog.request_id)">
            <template #icon><icon-copy /></template>
          </a-button>
        </div>
        <a-tag :color="statusCodeColor(viewLog.status_code)" size="large">
          {{ viewLog.status_code }} {{ statusLabel(viewLog.status_code) }}
        </a-tag>
      </div>
    </template>

    <template v-if="viewLog">
      <div class="drawer-subtitle">{{ formatTime(viewLog.created_at) }}</div>

      <!-- 404：日志不存在或已被删除 -->
      <div v-if="detailError === 'not_found'" class="content-empty">
        {{ t('logDetail.notFound') }}
      </div>

      <template v-else>
        <!-- 详情加载失败（非 404）：警告横幅，保留列表行种子数据 -->
        <a-alert v-if="detailError === 'error'" type="warning" class="load-fail-alert">
          {{ t('logDetail.loadFail') }}
        </a-alert>

        <a-spin :loading="detailLoading" style="width: 100%">
          <!-- 基本信息 -->
          <a-card class="detail-section" :bordered="false">
            <template #title>
              <span class="section-title">
                <icon-file />
                {{ t('logDetail.basicInfo') }}
              </span>
            </template>
            <div class="detail-row">
              <span class="detail-label">{{ t('logDetail.routeType') }}</span>
              <!-- playground 族显示译名(与列表页一致),其余协议/探测类型保留原始值 -->
              <span class="detail-value">{{ routeTypeLabel }}</span>
            </div>
            <div v-if="viewLog.agent_type" class="detail-row">
              <span class="detail-label">{{ t('logDetail.agentType') }}</span>
              <span class="detail-value">{{ viewLog.agent_type }}</span>
            </div>

            <!-- 缓存命中:客户视角核心指标,突出展示(命中率大徽标;未命中弱化) -->
            <div v-if="cacheHitBadge" class="cache-banner" :class="cacheHitBadge.cls">
              <icon-storage class="cache-banner-icon" />
              <div class="cache-banner-body">
                <span class="cache-banner-rate">{{ cacheHitBadge.rate }}</span>
                <span class="cache-banner-label">{{ cacheHitBadge.label }}</span>
              </div>
              <span class="cache-banner-detail">{{ cacheHitBadge.detail }}</span>
            </div>
            <div v-else-if="hasAnyCacheSignal" class="cache-banner cache-banner--none">
              <icon-storage class="cache-banner-icon" />
              <span class="cache-banner-label">{{ t('logDetail.cacheNone') }}</span>
            </div>
          </a-card>

          <!-- 错误详情（失败行才有；错误信息集中此卡，含从基本信息移入的错误类型） -->
          <a-card v-if="hasErrorDetail" class="detail-section" :bordered="false">
            <template #title>
              <span class="section-title">
                <icon-exclamation-circle />
                {{ t('logDetail.errorDetail') }}
              </span>
            </template>
            <div v-if="viewLog.error_stage" class="detail-row">
              <span class="detail-label">{{ t('logDetail.errorStage') }}</span>
              <span class="detail-value">
                <a-tag :color="stageColor(viewLog.error_stage)" size="small">
                  {{ stageLabel(viewLog.error_stage) }}
                </a-tag>
              </span>
            </div>
            <div v-if="viewLog.error_type" class="detail-row">
              <span class="detail-label">{{ t('logDetail.errorType') }}</span>
              <span class="detail-value">
                <a-tag color="red" size="small">{{ viewLog.error_type }}</a-tag>
              </span>
            </div>
            <div v-if="viewLog.error_message" class="detail-row error-message-row">
              <span class="detail-label">{{ t('logDetail.errorMessage') }}</span>
              <div class="error-message-block">
                <pre class="content-block">{{ viewLog.error_message }}</pre>
                <a-button
                  size="mini"
                  type="text"
                  class="error-message-copy"
                  @click="handleCopy(viewLog.error_message!)"
                >
                  <template #icon><icon-copy /></template>
                </a-button>
              </div>
            </div>
            <div class="detail-row">
              <span class="detail-label">{{ t('logDetail.upstreamStatus') }}</span>
              <span class="detail-value">
                <template v-if="viewLog.upstream_status != null">
                  <span class="status-pill" :class="statusClass(viewLog.upstream_status)">
                    {{ viewLog.upstream_status }}
                  </span>
                  <a-tag v-if="viewLog.upstream_error_code" class="upstream-code-tag" size="small">
                    {{ viewLog.upstream_error_code }}
                  </a-tag>
                  <a-tag v-if="viewLog.upstream_error_type" class="upstream-code-tag" size="small">
                    {{ viewLog.upstream_error_type }}
                  </a-tag>
                  <a-tooltip
                    v-if="viewLog.upstream_error_param"
                    :content="t('logDetail.upstreamParamHint')"
                  >
                    <a-tag class="upstream-code-tag" size="small">
                      {{ viewLog.upstream_error_param }}
                    </a-tag>
                  </a-tooltip>
                </template>
                <a-tag v-else color="orange" size="small">
                  {{ t('logDetail.gatewayRejected') }}
                </a-tag>
              </span>
            </div>
            <a-alert v-if="isMaskedUpstream" type="warning" class="masked-alert">
              {{
                t('logDetail.maskedUpstream', {
                  gateway: viewLog.status_code,
                  upstream: viewLog.upstream_status,
                })
              }}
            </a-alert>
          </a-card>

          <!-- 用量统计 -->
          <a-card class="detail-section" :bordered="false">
            <template #title>
              <span class="section-title">
                <icon-bar-chart />
                {{ t('logDetail.usageStats') }}
              </span>
            </template>
            <div class="usage-overview">
              <div class="usage-metric">
                <span class="usage-metric-value">
                  {{ formatTokensLocale(viewLog.input_tokens + viewLog.output_tokens) }}
                </span>
                <span class="usage-metric-label">{{ t('logDetail.totalTokens') }}</span>
              </div>
              <div class="usage-metric">
                <span class="usage-metric-value">
                  {{ getCurrencySymbol(viewLog.currency)
                  }}{{ viewLog.cost != null ? viewLog.cost.toFixed(4) : '-' }}
                </span>
                <span class="usage-metric-label">
                  {{ t('logDetail.costWithCurrency', { currency: viewLog.currency }) }}
                </span>
              </div>
              <div v-if="viewLog.billable_cost != null" class="usage-metric">
                <span class="usage-metric-value">
                  {{ getCurrencySymbol(viewLog.currency) }}{{ viewLog.billable_cost.toFixed(4) }}
                </span>
                <span class="usage-metric-label">
                  <a-tooltip :content="billableHint">
                    <span>{{ t('logDetail.billableCost', { currency: viewLog.currency }) }}</span>
                  </a-tooltip>
                </span>
              </div>
            </div>
            <div v-if="totalTokens > 0" class="token-bar-group">
              <div class="token-bar-item">
                <span class="token-bar-label">{{ t('logDetail.input') }}</span>
                <div class="token-bar-track">
                  <div
                    class="token-bar-fill bar-input"
                    :style="{ width: inputPercent + '%' }"
                  ></div>
                </div>
                <span class="token-bar-value">
                  {{ formatTokensLocale(viewLog.input_tokens) }} ({{ inputPercent }}%)
                </span>
              </div>
              <div class="token-bar-item">
                <span class="token-bar-label">{{ t('logDetail.output') }}</span>
                <div class="token-bar-track">
                  <div
                    class="token-bar-fill bar-output"
                    :style="{ width: outputPercent + '%' }"
                  ></div>
                </div>
                <span class="token-bar-value">
                  {{ formatTokensLocale(viewLog.output_tokens) }} ({{ outputPercent }}%)
                </span>
              </div>
            </div>
          </a-card>

          <!-- Token 分析（详情接口专属；null = 未分析） -->
          <a-card v-if="hasTokenAnalysis" class="detail-section" :bordered="false">
            <template #title>
              <span class="section-title">
                <icon-layers />
                {{ t('logDetail.tokenAnalysis') }}
              </span>
            </template>
            <div v-for="bucket in tokenBuckets" :key="bucket.label" class="detail-row">
              <span class="detail-label">{{ bucket.label }}</span>
              <span v-if="bucket.value != null" class="detail-value">
                {{ formatTokensLocale(bucket.value) }}
              </span>
              <span v-else class="detail-value not-analyzed">{{ t('logDetail.notAnalyzed') }}</span>
            </div>
            <div
              v-if="viewLog.context_utilization_bp != null"
              class="token-bar-item context-bar-item"
            >
              <span class="token-bar-label context-bar-label">
                {{ t('logDetail.contextUtilization') }}
              </span>
              <div class="token-bar-track">
                <div
                  class="token-bar-fill bar-context"
                  :style="{ width: contextUtilPercent + '%' }"
                ></div>
              </div>
              <span class="token-bar-value">{{ contextUtilPercent.toFixed(1) }}%</span>
            </div>
            <div v-if="viewLog.context_window != null" class="detail-row">
              <span class="detail-label">{{ t('logDetail.contextWindow') }}</span>
              <span class="detail-value">{{ formatTokensLocale(viewLog.context_window) }}</span>
            </div>
            <div v-if="viewLog.analysis_flags != null" class="detail-row">
              <span class="detail-label">{{ t('logDetail.analysisFlags') }}</span>
              <span class="detail-value mono">{{ viewLog.analysis_flags }}</span>
            </div>
            <div v-if="viewLog.context_snapshot" class="security-collapse">
              <a-collapse :default-active-key="[]" :bordered="false">
                <a-collapse-item key="snapshot" :header="t('logDetail.contextSnapshot')">
                  <pre class="content-block">{{
                    JSON.stringify(viewLog.context_snapshot, null, 2)
                  }}</pre>
                </a-collapse-item>
              </a-collapse>
            </div>
          </a-card>

          <!-- 图片信息（image_count 为 null 表示非图片请求，整卡隐藏） -->
          <a-card v-if="viewLog.image_count != null" class="detail-section" :bordered="false">
            <template #title>
              <span class="section-title">
                <icon-image />
                {{ t('logDetail.imageInfo') }}
              </span>
            </template>
            <div class="detail-row">
              <span class="detail-label">{{ t('logDetail.imageCount') }}</span>
              <span class="detail-value">{{ formatTokensLocale(viewLog.image_count) }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">{{ t('logDetail.imageSize') }}</span>
              <span class="detail-value">{{ viewLog.image_size || '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">{{ t('logDetail.imageQuality') }}</span>
              <span class="detail-value">{{ viewLog.image_quality || '-' }}</span>
            </div>
          </a-card>

          <!-- 模型与路由 -->
          <a-card class="detail-section" :bordered="false">
            <template #title>
              <span class="section-title">
                <icon-swap />
                {{ t('logDetail.modelAndRouting') }}
              </span>
            </template>
            <div class="detail-row">
              <span class="detail-label">{{ t('logDetail.requestModel') }}</span>
              <span class="detail-value mono bold">{{ viewLog.model_requested }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">{{ t('logDetail.actualModel') }}</span>
              <span class="detail-value">
                <template
                  v-if="viewLog.model_used && viewLog.model_used !== viewLog.model_requested"
                >
                  <a-tooltip :content="t('logDetail.modelFallback')">
                    <a-tag color="orangered" size="small">{{ viewLog.model_used }}</a-tag>
                  </a-tooltip>
                </template>
                <template v-else>{{ viewLog.model_used || '-' }}</template>
              </span>
            </div>
            <div class="detail-row">
              <span class="detail-label">{{ t('logDetail.provider') }}</span>
              <span class="detail-value">{{ providerName(viewLog.provider_id) }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">{{ t('logDetail.apiKey') }}</span>
              <span class="detail-value">{{ keyName(viewLog.api_key_id) }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">{{ t('logDetail.team') }}</span>
              <span class="detail-value">{{ viewLog.team_id ?? '-' }}</span>
            </div>
          </a-card>

          <!-- 性能指标 -->
          <a-card class="detail-section" :bordered="false">
            <template #title>
              <span class="section-title">
                <icon-thunderbolt />
                {{ t('logDetail.performanceMetrics') }}
              </span>
            </template>
            <div class="perf-bar-item">
              <span class="perf-bar-label">{{ t('logDetail.totalLatency') }}</span>
              <div class="perf-bar-track">
                <div
                  class="perf-bar-fill"
                  :class="latencyBarClass(viewLog.latency_ms)"
                  :style="{ width: latencyPercent(viewLog.latency_ms) + '%' }"
                ></div>
              </div>
              <span class="perf-bar-value">{{ formatLatency(viewLog.latency_ms) }}</span>
            </div>
            <div class="perf-bar-item">
              <span class="perf-bar-label">{{ t('logDetail.firstToken') }}</span>
              <div class="perf-bar-track">
                <div
                  class="perf-bar-fill bar-ttft"
                  :style="{ width: latencyPercent(viewLog.first_token_ms ?? 0) + '%' }"
                ></div>
              </div>
              <span class="perf-bar-value">
                {{ viewLog.first_token_ms != null ? `${viewLog.first_token_ms}ms` : '-' }}
              </span>
            </div>
          </a-card>

          <!-- 容错与缓存 -->
          <a-card class="detail-section" :bordered="false">
            <template #title>
              <span class="section-title">
                <icon-sync />
                {{ t('logDetail.faultTolerance') }}
              </span>
            </template>
            <div class="detail-row">
              <span class="detail-label">{{ t('logDetail.fallbackCount') }}</span>
              <span class="detail-value">
                <a-tag v-if="viewLog.fallback_count > 0" color="orangered" size="small">
                  {{ viewLog.fallback_count }}
                </a-tag>
                <span v-else>0</span>
              </span>
            </div>
            <div class="detail-row">
              <span class="detail-label">{{ t('logDetail.retryCount') }}</span>
              <span class="detail-value">
                <a-tag v-if="viewLog.retry_count > 0" color="orangered" size="small">
                  {{ viewLog.retry_count }}
                </a-tag>
                <span v-else>0</span>
              </span>
            </div>
            <div v-if="viewLog.service_tier" class="detail-row">
              <span class="detail-label">{{ t('logDetail.serviceTier') }}</span>
              <span class="detail-value">
                <a-tag color="purple" size="small">{{ viewLog.service_tier }}</a-tag>
              </span>
            </div>
            <div v-if="hasToolsUsed" class="detail-row">
              <span class="detail-label">{{ t('logDetail.toolsUsed') }}</span>
              <span class="detail-value">
                <!-- 社区版：字符串数组 -->
                <template v-if="Array.isArray(viewLog.tools_used)">
                  <a-tag
                    v-for="tool in viewLog.tools_used"
                    :key="tool"
                    size="small"
                    class="tool-tag"
                  >
                    {{ tool }}
                  </a-tag>
                </template>
                <!-- 完整版：{requested, executed, cost} 审计对象 -->
                <template v-else-if="viewLog.tools_used">
                  <div v-if="viewLog.tools_used.requested?.length" class="tools-line">
                    <span class="tools-label">{{ t('logDetail.toolsRequested') }}:</span>
                    <a-tag v-for="tool in viewLog.tools_used.requested" :key="tool" size="small">
                      {{ tool }}
                    </a-tag>
                  </div>
                  <div v-if="viewLog.tools_used.executed?.length" class="tools-line">
                    <span class="tools-label">{{ t('logDetail.toolsExecuted') }}:</span>
                    <a-tag
                      v-for="tool in viewLog.tools_used.executed"
                      :key="tool"
                      size="small"
                      color="green"
                    >
                      {{ tool }}
                    </a-tag>
                  </div>
                  <!-- 工具计价：每工具单价 -->
                  <div v-if="toolCostEntries.length" class="tools-line">
                    <span class="tools-label">{{ t('logDetail.toolsCost') }}:</span>
                    <a-tag
                      v-for="[tool, cost] in toolCostEntries"
                      :key="tool"
                      size="small"
                      color="arcoblue"
                    >
                      {{ tool }} × {{ cost }}
                    </a-tag>
                  </div>
                </template>
              </span>
            </div>
            <div v-if="viewLog.cache_creation_tokens" class="detail-row">
              <span class="detail-label">{{ t('logDetail.cacheCreation') }}</span>
              <span class="detail-value">
                {{ viewLog.cache_creation_tokens }}
                <a-tooltip :content="t('logDetail.cacheCreationTip')">
                  <icon-info-circle style="font-size: 12px; color: var(--color-text-4)" />
                </a-tooltip>
              </span>
            </div>
            <div v-if="viewLog.cache_creation_1h_tokens" class="detail-row">
              <span class="detail-label">{{ t('logDetail.cacheCreation1h') }}</span>
              <span class="detail-value">
                {{ viewLog.cache_creation_1h_tokens }}
                <a-tooltip :content="t('logDetail.cacheCreation1hTip')">
                  <icon-info-circle style="font-size: 12px; color: var(--color-text-4)" />
                </a-tooltip>
              </span>
            </div>
            <div v-if="viewLog.engine_cache_created_tokens" class="detail-row">
              <span class="detail-label">{{ t('logDetail.engineCache') }}</span>
              <span class="detail-value">
                {{ viewLog.engine_cache_created_tokens }}
                <a-tooltip :content="t('logDetail.engineCacheTip')">
                  <icon-info-circle style="font-size: 12px; color: var(--color-text-4)" />
                </a-tooltip>
              </span>
            </div>
            <div v-if="viewLog.cache_discount" class="detail-row">
              <span class="detail-label">{{ t('logDetail.cacheDiscount') }}</span>
              <span class="detail-value">
                {{ viewLog.cache_discount }}
                <a-tooltip :content="t('logDetail.cacheDiscountTip')">
                  <icon-info-circle style="font-size: 12px; color: var(--color-text-4)" />
                </a-tooltip>
              </span>
            </div>
          </a-card>

          <!-- 调用尝试（fallback 时间线；null = 干净单次成功，整卡隐藏） -->
          <a-card v-if="viewLog.attempts?.length" class="detail-section" :bordered="false">
            <template #title>
              <span class="section-title">
                <icon-sync />
                {{ t('logDetail.attempts') }}
              </span>
            </template>
            <attempt-timeline :attempts="viewLog.attempts!" />
          </a-card>

          <!-- 安全与内容 -->
          <a-card class="detail-section" :bordered="false">
            <template #title>
              <span class="section-title">
                <icon-safe />
                {{ t('logDetail.security') }}
              </span>
            </template>
            <div class="detail-row">
              <span class="detail-label">{{ t('logDetail.guardrailTriggered') }}</span>
              <span class="detail-value">
                <a-tag v-if="viewLog.guardrail_triggered" color="red" size="small">
                  {{ t('common.yes') }}
                </a-tag>
                <span v-else>{{ t('common.no') }}</span>
              </span>
            </div>
            <div v-if="viewLog.guardrail_rule" class="detail-row">
              <span class="detail-label">{{ t('logDetail.guardrailRule') }}</span>
              <span class="detail-value">{{ viewLog.guardrail_rule }}</span>
            </div>
            <div v-if="viewLog.guardrail_truncated" class="detail-row">
              <span class="detail-label">{{ t('logDetail.guardrailTruncated') }}</span>
              <span class="detail-value">
                <a-tooltip :content="t('logDetail.guardrailTruncatedTip')">
                  <a-tag color="orange" size="small">
                    {{ t('logDetail.guardrailTruncated') }}
                  </a-tag>
                </a-tooltip>
              </span>
            </div>
            <div v-if="viewLog.security_events?.length" class="security-collapse">
              <a-collapse :default-active-key="[]" :bordered="false">
                <a-collapse-item key="events" :header="t('logDetail.securityEvents')">
                  <pre class="content-block">{{
                    JSON.stringify(viewLog.security_events, null, 2)
                  }}</pre>
                </a-collapse-item>
              </a-collapse>
            </div>
          </a-card>

          <!-- 请求/响应内容 -->
          <a-card class="detail-section" :bordered="false">
            <template #title>
              <span class="section-title">
                <icon-code />
                {{ t('logDetail.requestResponseContent') }}
              </span>
            </template>
            <!-- 无正文时按内容日志开关状态区分：未开启 vs 历史记录（产生于开启之前） -->
            <div v-if="!hasContent" class="content-empty">
              <template v-if="contentLogEnabled === false">
                <span>{{ t('logDetail.contentLogDisabled') }}</span>
                <a-link v-if="canOpenSettings" @click="goSettings">
                  {{ t('logDetail.goSettings') }}
                </a-link>
              </template>
              <span v-else-if="contentLogEnabled === true">{{ t('logDetail.contentLegacy') }}</span>
              <span v-else>{{ t('logDetail.contentUnknown') }}</span>
            </div>
            <a-collapse v-else :default-active-key="[]" :bordered="false">
              <a-collapse-item
                v-if="viewLog.user_message"
                key="req"
                :header="t('logDetail.requestContent')"
              >
                <template #extra>
                  <a-button size="mini" type="text" @click.stop="handleCopy(viewLog.user_message!)">
                    <template #icon><icon-copy /></template>
                  </a-button>
                </template>
                <pre class="content-block">{{ formatContent(viewLog.user_message) }}</pre>
              </a-collapse-item>
              <a-collapse-item
                v-if="viewLog.model_response"
                key="res"
                :header="t('logDetail.responseContent')"
              >
                <template #extra>
                  <a-button
                    size="mini"
                    type="text"
                    @click.stop="handleCopy(viewLog.model_response!)"
                  >
                    <template #icon><icon-copy /></template>
                  </a-button>
                </template>
                <pre class="content-block">{{ formatContent(viewLog.model_response) }}</pre>
              </a-collapse-item>
            </a-collapse>
          </a-card>
        </a-spin>
      </template>
    </template>
  </a-drawer>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import dayjs from 'dayjs'
import { Message } from '@arco-design/web-vue'
import type { ToolsUsedAudit, UsageLog } from '@/types'
import { getCurrencySymbol } from '@/utils/currency'
import { copyToClipboard } from '@/utils/clipboard'
import { formatLatency, formatTokensLocale, statusClass } from '@/utils/format'
import { settingsApi } from '@/api/settings'
import { usageApi } from '@/api/usage'
import AttemptTimeline from './attempt-timeline.vue'
import { useUserStore } from '@/store/modules/user'

const props = defineProps<{
  visible: boolean
  log: UsageLog | null
  providerOptions: { label: string; value: number }[]
  keyOptions: { label: string; value: number }[]
}>()

const emit = defineEmits<{
  'update:visible': [value: boolean]
}>()

const { t } = useI18n()
const router = useRouter()
const userStore = useUserStore()

// 详情拉取：列表接口已不返回内容字段，抽屉打开时用列表行作种子先渲染，
// 再整体替换为 GET /usage/:id 的完整详情
const detail = ref<UsageLog | null>(null)
const detailLoading = ref(false)
const detailError = ref<'not_found' | 'error' | null>(null)

// 渲染目标：详情优先，列表行兜底（抽屉秒开，详情到达后新区块弹出）
const viewLog = computed(() => detail.value ?? props.log)
// 路由类型:playground 族用译名(ops.routePlayground,如「试验场」),
// 子类型以原文后缀保留(playground_image → 试验场 · image)
const routeTypeLabel = computed(() => {
  const rt = viewLog.value?.route_type ?? ''
  if (rt === 'playground') return t('ops.routePlayground')
  if (rt.startsWith('playground_'))
    return `${t('ops.routePlayground')} · ${rt.slice('playground_'.length)}`
  return rt
})
// 竞态守卫：快速连点不同行时丢弃过期响应
let fetchSeq = 0

watch(
  () => [props.visible, props.log?.id] as const,
  ([visible]) => {
    if (!visible || !props.log) return
    const seq = ++fetchSeq
    detail.value = null
    detailError.value = null
    detailLoading.value = true
    usageApi
      .requestLogDetail(props.log.id)
      .then((res) => {
        if (seq !== fetchSeq) return
        detail.value = res.data
        // 拉到的详情仍无内容 → 查内容日志开关，区分「未开启」与「历史记录」
        if (!res.data.user_message && !res.data.model_response) fetchContentLogSetting()
      })
      .catch((err: { response?: { status?: number } }) => {
        if (seq !== fetchSeq) return
        detailError.value = err?.response?.status === 404 ? 'not_found' : 'error'
      })
      .finally(() => {
        if (seq === fetchSeq) detailLoading.value = false
      })
  },
  { immediate: true },
)

// 内容日志：无正文时拉取当前开关，区分「未开启」与「历史记录（产生于开启之前）」两种情况
const hasContent = computed(() => !!(viewLog.value?.user_message || viewLog.value?.model_response))
const canOpenSettings = computed(() => userStore.hasPermission('system:view'))
// null = 拉取失败或无权限（如企业版组织用户），用中性文案兜底
const contentLogEnabled = ref<boolean | null>(null)

function fetchContentLogSetting() {
  contentLogEnabled.value = null
  settingsApi
    .getContentLog()
    .then((res) => {
      contentLogEnabled.value = res.data.enabled
    })
    .catch(() => {
      contentLogEnabled.value = null
    })
}

function goSettings() {
  router.push({ name: 'settings' })
}

// Computed — token usage
const totalTokens = computed(
  () => (viewLog.value?.input_tokens ?? 0) + (viewLog.value?.output_tokens ?? 0),
)
const inputPercent = computed(() => {
  const total = totalTokens.value
  if (total === 0) return 0
  return Math.round(((viewLog.value?.input_tokens ?? 0) / total) * 100)
})
const outputPercent = computed(() => 100 - inputPercent.value)

// Computed — token 分析（null = 未分析，区别于 0）
const tokenBuckets = computed(() => [
  { label: t('logDetail.tokenReasoning'), value: viewLog.value?.reasoning_tokens },
  { label: t('logDetail.tokenSystem'), value: viewLog.value?.system_tokens },
  { label: t('logDetail.tokenHistory'), value: viewLog.value?.history_tokens },
  { label: t('logDetail.tokenQuestion'), value: viewLog.value?.question_tokens },
  { label: t('logDetail.tokenTool'), value: viewLog.value?.tool_tokens },
  { label: t('logDetail.tokenToolOutput'), value: viewLog.value?.tool_output_tokens },
])
// 工具审计：社区版字符串数组 / 完整版 {requested, executed, cost} 对象
const hasToolsUsed = computed(() => {
  const v = viewLog.value?.tools_used
  if (!v) return false
  if (Array.isArray(v)) return v.length > 0
  return Boolean(v.requested?.length || v.executed?.length || v.cost)
})

const toolCostEntries = computed<[string, number][]>(() => {
  const v = viewLog.value?.tools_used as ToolsUsedAudit | string[] | null | undefined
  if (!v || Array.isArray(v)) return []
  return Object.entries(v.cost ?? {}).filter(([, c]) => typeof c === 'number')
})

// 缓存命中徽标:优先展示命中率(token 口径 = 读取 / 输入,输入已含缓存读取),未命中时弱化
const hasAnyCacheSignal = computed(() => {
  const log = viewLog.value
  if (!log) return false
  return Boolean(log.cache_hit || log.cache_read_tokens || log.cache_creation_tokens)
})

const cacheHitBadge = computed(() => {
  const log = viewLog.value
  if (!log) return null
  // 网关响应缓存:整条复用,命中率 100%
  if (log.cache_hit) {
    return {
      cls: 'cache-banner--full',
      rate: '100%',
      label: t('logDetail.cacheHitFull'),
      detail: t('logDetail.cacheHitFullDetail'),
    }
  }
  // prompt-cache:按 token 口径计算命中率 = 读取 / 输入。
  // 后端计费口径(llmGateway translateAnthropicUsageToOpenAI):input_tokens
  // = 未缓存输入 + cache_read + cache_creation,读取/写入均已包含在内,
  // 分母不得再加 read(曾出现 256/606=42.2%,实际应为 256/350=73.1%)
  const read = log.cache_read_tokens ?? 0
  const input = log.input_tokens ?? 0
  if (read > 0) {
    const pctValue = input > 0 ? (read / input) * 100 : 0
    return {
      cls: pctValue >= 50 ? 'cache-banner--high' : 'cache-banner--low',
      rate: `${pctValue.toFixed(1)}%`,
      label: t('logDetail.promptCacheHit'),
      detail: t('logDetail.cacheBannerDetail', [read, input]),
    }
  }
  return null
})

const hasTokenAnalysis = computed(() => {
  const log = viewLog.value
  if (!log) return false
  return [
    log.reasoning_tokens,
    log.system_tokens,
    log.history_tokens,
    log.question_tokens,
    log.tool_tokens,
    log.tool_output_tokens,
    log.context_window,
    log.context_utilization_bp,
    log.analysis_flags,
  ].some((v) => v != null)
})
// 基点 → 百分比（6540bp = 65.4%），显示上限 clamp 到 100
const contextUtilPercent = computed(() => {
  const bp = viewLog.value?.context_utilization_bp
  if (bp == null) return 0
  return Math.min(100, bp / 100)
})

// 计费费用提示：公式 + 由 billable_cost / cost 推导的 Key 单价倍率
const billableHint = computed(() => {
  const base = t('logDetail.billableCostHint')
  const log = viewLog.value
  if (!log || log.billable_cost == null || !(log.cost > 0)) return base
  return `${base} (×${(log.billable_cost / log.cost).toFixed(2)})`
})

// Computed — 错误详情（失败行：error_type 或任一错误字段存在）
const hasErrorDetail = computed(() => {
  const log = viewLog.value
  if (!log) return false
  return !!(
    log.error_type ||
    log.error_message != null ||
    log.upstream_status != null ||
    log.upstream_error_code ||
    log.error_stage != null ||
    log.upstream_error_type ||
    log.upstream_error_param
  )
})
// 修复前的历史记录：上游 4xx 曾被网关记为 5xx（如 502），修复后如实记录
const isMaskedUpstream = computed(() => {
  const log = viewLog.value
  return (
    !!log &&
    log.status_code >= 500 &&
    log.upstream_status != null &&
    log.upstream_status >= 400 &&
    log.upstream_status < 500
  )
})

// 失败阶段（后端枚举 request|resolve|translate|upstream|internal）；未知值灰底显示原文
const STAGE_COLORS: Record<string, string> = {
  request: 'orange',
  resolve: 'purple',
  translate: 'cyan',
  upstream: 'arcoblue',
  internal: 'gray',
}
const STAGE_LABEL_KEYS: Record<string, string> = {
  request: 'logDetail.stageRequest',
  resolve: 'logDetail.stageResolve',
  translate: 'logDetail.stageTranslate',
  upstream: 'logDetail.stageUpstream',
  internal: 'logDetail.stageInternal',
}
function stageColor(stage: string): string {
  return STAGE_COLORS[stage] ?? 'gray'
}
function stageLabel(stage: string): string {
  return STAGE_LABEL_KEYS[stage] ? t(STAGE_LABEL_KEYS[stage]) : stage
}

// Status
function statusLabel(code: number): string {
  if (code >= 200 && code < 300) return t('logDetail.statusSuccess')
  if (code === 429) return t('logDetail.statusRateLimit')
  if (code >= 400 && code < 500) return t('logDetail.statusClientError')
  if (code >= 500) return t('logDetail.statusServerError')
  return ''
}

function statusCodeColor(code: number): string {
  if (code >= 200 && code < 300) return 'green'
  if (code === 429) return 'purple'
  if (code >= 400 && code < 500) return 'orange'
  if (code >= 500) return 'red'
  return 'gray'
}

// Clipboard
async function handleCopy(text: string) {
  try {
    await copyToClipboard(text)
    Message.success(t('common.copied'))
  } catch {
    Message.error(t('common.copyFail'))
  }
}

// ID → name mapping
function providerName(id: number | null | undefined): string {
  if (id == null) return '-'
  const opt = props.providerOptions.find((o) => o.value === id)
  return opt ? opt.label : String(id)
}

function keyName(id: number | null | undefined): string {
  if (id == null) return '-'
  const opt = props.keyOptions.find((o) => o.value === id)
  return opt ? opt.label : String(id)
}

// Latency bar helpers (threshold: 5s = 100%)
function latencyPercent(ms: number): number {
  return Math.min(100, (ms / 5000) * 100)
}

function latencyBarClass(ms: number): string {
  if (ms < 1000) return 'bar-fast'
  if (ms < 3000) return 'bar-medium'
  return 'bar-slow'
}

// Content formatter (auto-detect JSON)
function formatContent(content: string): string {
  try {
    const parsed = JSON.parse(content)
    return JSON.stringify(parsed, null, 2)
  } catch {
    return content
  }
}

// Shared formatters
function formatTime(val: string) {
  return dayjs(val).format('YYYY-MM-DD HH:mm:ss')
}
</script>

<style scoped lang="less">
.cache-banner {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 10px;
  padding: 10px 14px;
  border-radius: var(--cl-radius-lg, 8px);

  .cache-banner-icon {
    font-size: 22px;
  }

  .cache-banner-body {
    display: flex;
    flex-direction: column;
  }

  .cache-banner-rate {
    font-size: 22px;
    font-weight: 700;
    line-height: 1.1;
  }

  .cache-banner-label {
    font-size: 12px;
    opacity: 0.85;
  }

  .cache-banner-detail {
    margin-inline-start: auto;
    font-size: 12px;
    opacity: 0.75;
  }
}

.cache-banner--full,
.cache-banner--high {
  background: rgba(var(--green-1), 0.9);
  color: rgb(var(--green-6));
}

.cache-banner--low {
  background: rgba(var(--orange-1), 0.9);
  color: rgb(var(--orange-6));
}

.cache-banner--none {
  background: var(--color-fill-2);
  color: var(--color-text-3);
}

.tools-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;

  & + .tools-line {
    margin-top: 4px;
  }

  .tools-label {
    color: var(--color-text-3);
    font-size: 12px;
  }
}

// Drawer header
.drawer-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding-inline-end: 24px;
}

.drawer-title-left {
  display: flex;
  align-items: center;
  gap: 4px;
}

.drawer-request-id {
  font-family: var(--cl-font-mono);
  font-size: 14px;
  font-weight: 500;
  color: var(--color-text-1);
}

.drawer-subtitle {
  font-size: 12px;
  color: var(--color-text-3);
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--color-fill-2);
}

// Section title with icon
.section-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

// Detail sections
.detail-section {
  margin-bottom: 16px;

  &:last-child {
    margin-bottom: 0;
  }
}

.detail-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 0;
  font-size: 13px;

  & + .detail-row {
    border-top: 1px solid var(--color-fill-2);
  }
}

.detail-label {
  color: var(--color-text-3);
  flex-shrink: 0;
}

.detail-value {
  color: var(--color-text-1);
  text-align: end;
  word-break: break-all;

  &.mono {
    font-family: var(--cl-font-mono);
    font-size: 12px;
  }

  &.bold {
    font-weight: 600;
  }
}

// Usage overview — big numbers
.usage-overview {
  display: flex;
  gap: 32px;
  margin-bottom: 16px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--color-fill-2);
}

.usage-metric {
  display: flex;
  flex-direction: column;
}

.usage-metric-value {
  font-size: 24px;
  font-weight: 700;
  color: var(--color-text-1);
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.usage-metric-label {
  font-size: 12px;
  color: var(--color-text-3);
  margin-top: 2px;
}

// Token progress bars
.token-bar-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.token-bar-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.token-bar-label {
  font-size: 12px;
  color: var(--color-text-3);
  min-width: 28px;
}

.token-bar-track {
  flex: 1;
  height: 8px;
  background: var(--color-fill-2);
  border-radius: var(--cl-radius-sm);
  overflow: hidden;
}

.token-bar-fill {
  height: 100%;
  border-radius: var(--cl-radius-sm);
  transition: width 0.3s ease;

  &.bar-input {
    background: rgb(var(--cl-primary-6));
  }

  &.bar-output {
    background: rgb(var(--green-6));
  }
}

.token-bar-value {
  font-size: 12px;
  color: var(--color-text-2);
  min-width: 120px;
  text-align: end;
  font-variant-numeric: tabular-nums;
}

// Performance bars
.perf-bar-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;

  & + .perf-bar-item {
    border-top: 1px solid var(--color-fill-2);
  }
}

.perf-bar-label {
  font-size: 12px;
  color: var(--color-text-3);
  min-width: 48px;
}

.perf-bar-track {
  flex: 1;
  height: 8px;
  background: var(--color-fill-2);
  border-radius: var(--cl-radius-sm);
  overflow: hidden;
}

.perf-bar-fill {
  height: 100%;
  border-radius: var(--cl-radius-sm);
  transition: width 0.3s ease;

  &.bar-fast {
    background: rgb(var(--green-6));
  }

  &.bar-medium {
    background: rgb(var(--orange-6));
  }

  &.bar-slow {
    background: rgb(var(--red-6));
  }

  &.bar-ttft {
    background: rgb(var(--cl-primary-6));
  }
}

.perf-bar-value {
  font-size: 13px;
  color: var(--color-text-1);
  font-weight: 500;
  min-width: 64px;
  text-align: end;
  font-variant-numeric: tabular-nums;
}

// Security collapse
.security-collapse {
  margin-top: 8px;
}

// Content block (code / JSON display)
.content-block {
  margin: 0;
  padding: 12px;
  background: var(--color-fill-2);
  border-radius: var(--cl-radius-sm);
  font-size: 12px;
  font-family: var(--cl-font-mono);
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 300px;
  overflow-y: auto;
}

// Empty-content hint (content logging off or legacy record)
.content-empty {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  font-size: 13px;
  color: var(--color-text-3);
}

// Detail fetch failure banner
.load-fail-alert {
  margin-bottom: 16px;
}

// Token bucket not analyzed (null)
.not-analyzed {
  color: var(--color-text-4);
}

// Context utilization bar (reuses token-bar layout, wider label)
.context-bar-item {
  padding: 8px 0;
  border-top: 1px solid var(--color-fill-2);
}

.context-bar-label {
  min-width: 96px;
}

.bar-context {
  background: rgb(var(--purple-6));
}

// Error detail card
.error-message-row {
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
}

.error-message-block {
  position: relative;

  .error-message-copy {
    position: absolute;
    top: 4px;
    inset-inline-end: 4px;
  }
}

.upstream-code-tag {
  margin-inline-start: 8px;
  font-family: var(--cl-font-mono);
}

.status-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 32px;
  height: 20px;
  padding: 0 8px;
  border-radius: var(--cl-radius-sm);
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;

  &.success {
    background: var(--color-success-light-1);
    color: rgb(var(--green-6));
  }

  &.warn {
    background: var(--color-warning-light-1);
    color: rgb(var(--orange-6));
  }

  &.error {
    background: var(--color-danger-light-1);
    color: rgb(var(--red-6));
  }

  &.default,
  &.rate-limit {
    background: var(--color-fill-2);
    color: var(--color-text-2);
  }
}

.masked-alert {
  margin-top: 12px;
}
</style>
