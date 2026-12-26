<template>
  <a-modal
    :visible="visible"
    :width="720"
    :mask-closable="false"
    :footer="false"
    unmount-on-close
    @cancel="onClose"
  >
    <template #title>
      <!-- Arco 的标题容器是横向 flex，标题和副标题不包一层会并排重叠 -->
      <div class="wizard-heading">
        <div class="wizard-title">{{ t('firstRun.title') }}</div>
        <div class="wizard-subtitle">{{ t('firstRun.subtitle') }}</div>
      </div>
    </template>

    <a-spin :loading="loading" style="width: 100%">
      <div class="wizard-body">
        <!-- 第二步里接入流程有自己的步骤条，这里不再叠一层 -->
        <!-- Arco 的 current 从 1 开始计，stage 从 0 开始 -->
        <a-steps v-if="stage !== 1" :current="stage + 1" size="small" class="wizard-steps">
          <a-step :title="t('firstRun.steps.basics')" />
          <a-step :title="t('firstRun.steps.provider')" />
          <a-step :title="t('firstRun.steps.done')" />
        </a-steps>

        <div v-show="stage === 0" class="wizard-panel">
          <StepBasics ref="basicsRef" @saved="onBasicsSaved" />
        </div>

        <div v-show="stage === 1" class="wizard-panel">
          <OnboardingFlow
            v-if="canOnboardProviders"
            @submitted="onProviderSubmitted"
            @later="onProviderLater"
          />
          <a-alert v-else type="info">{{ t('firstRun.providerBlocked') }}</a-alert>
        </div>

        <div v-show="stage === 2" class="wizard-panel">
          <LockedSummary />
          <!-- 接入了供应商：一次性密钥 + 调用示例 -->
          <StepResult v-if="onboarded" @done="onDone" />
          <!-- 跳过了：之后可以随时修改的配置 -->
          <template v-else>
            <StepChecklist :report="readinessReport" @navigate="close" />
            <div class="wizard-footer wizard-footer--end">
              <a-button type="primary" @click="onDone">{{ t('onboarding.finish') }}</a-button>
            </div>
          </template>
        </div>

        <div v-if="stage === 0" class="wizard-footer">
          <a-button @click="onClose">{{ t('firstRun.later') }}</a-button>
          <a-button
            type="primary"
            :loading="basicsLoading"
            :disabled="!basicsCanSave"
            @click="saveBasicsStep"
          >
            {{ t('firstRun.saveAndContinue') }}
          </a-button>
        </div>
        <div v-else-if="stage === 1 && !canOnboardProviders" class="wizard-footer">
          <a-button @click="onProviderLater">{{ t('firstRun.providerLater') }}</a-button>
        </div>
      </div>
    </a-spin>
  </a-modal>
</template>

<script setup lang="ts">
import { computed, provide, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import StepBasics from './first-run-wizard/step-basics.vue'
import StepResult from './onboarding-wizard/step-result.vue'
import LockedSummary from './first-run-wizard/locked-summary.vue'
import StepChecklist from './first-run-wizard/step-checklist.vue'
import OnboardingFlow from './onboarding-flow.vue'
import { useFirstRunSetup } from '@/composables/use-first-run-setup'
import {
  useOnboardingWizard,
  OnboardingWizardKey,
  ONBOARDING_DONE_KEY,
} from '@/composables/use-onboarding-wizard'

/**
 * 首装向导，三步：
 *   1 基础设定 —— 保存后不可修改（统计时区、结算币种），必须保存才能继续
 *   2 接入供应商 —— 可跳过；沿用原配置向导的流程
 *   3 完成 —— 已锁定的设定 + 结果页（一次性密钥、调用示例）或后续配置清单
 *
 * 打开时按状态决定落点：两项都已配好直接到第 2 步，否则从第 1 步开始。
 */
const props = defineProps<{ visible: boolean }>()
const emit = defineEmits<{ 'update:visible': [boolean] }>()

const { t } = useI18n()
const { basicsSettled, canOnboardProviders, loadFirstRunState, markDismissed, readinessReport } =
  useFirstRunSetup()

// 接入供应商的流程状态：第二步的面板和完成页的结果页都从这里取
const onboarding = useOnboardingWizard()
provide(OnboardingWizardKey, onboarding)

const stage = ref(0)
const loading = ref(false)
const onboarded = ref(false)
// 这次是从第 1 步开始的：之后「稍后再接入」要走到完成页看清单；
// 反之（只为接入供应商而打开）就等同于取消，直接关闭
const startedAtBasics = ref(false)
const basicsRef = ref<InstanceType<typeof StepBasics>>()

const basicsCanSave = computed(() => basicsRef.value?.canSave ?? false)
const basicsLoading = computed(() => basicsRef.value?.saving ?? false)

watch(
  () => props.visible,
  async (v) => {
    if (!v) return
    stage.value = 0
    onboarded.value = false
    loading.value = true
    onboarding.resetState()
    await loadFirstRunState()
    // 加载期间用户可能已经关掉了
    if (!props.visible) return
    loading.value = false
    startedAtBasics.value = !basicsSettled.value
    stage.value = startedAtBasics.value ? 0 : 1
  },
)

function close() {
  emit('update:visible', false)
}

/**
 * 关闭分两种：
 * - 基础设定还没保存（停在第一步）：按「稍后处理」记下，本次会话不再自动弹，
 *   提醒条会留到配好为止。
 * - 基础设定已完成、只是没接入供应商：沿用原接入向导的行为，记下「已处理」，
 *   之后不再自动弹——否则每次新会话都会被弹一次。顶栏入口和仪表盘提示条仍在。
 */
function onClose() {
  if (stage.value === 0 && startedAtBasics.value) markDismissed()
  else localStorage.setItem(ONBOARDING_DONE_KEY, 'skip')
  close()
}

async function saveBasicsStep() {
  // 保存成功后 step-basics 会 emit saved，由 onBasicsSaved 推进
  await basicsRef.value?.save()
}

function onBasicsSaved() {
  stage.value = 1
}

function onProviderSubmitted() {
  onboarded.value = true
  stage.value = 2
}

function onProviderLater() {
  if (startedAtBasics.value) stage.value = 2
  else close()
}

function onDone() {
  localStorage.setItem(ONBOARDING_DONE_KEY, '1')
  close()
}
</script>

<style scoped lang="less">
.wizard-heading {
  display: flex;
  flex-direction: column;
  line-height: 1.4;
}

.wizard-title {
  font-size: 16px;
  font-weight: 600;
}

.wizard-subtitle {
  font-size: 13px;
  color: var(--color-text-3);
  margin-top: 2px;
}

.wizard-body {
  min-height: 360px;
}

.wizard-steps {
  margin-bottom: 24px;
}

.wizard-panel {
  padding: 4px 2px;
}

.wizard-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--color-fill-2);

  &--end {
    justify-content: flex-end;
  }
}
</style>
