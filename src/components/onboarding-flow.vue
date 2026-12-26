<template>
  <div class="onboarding-flow">
    <!-- 步骤条（选择模式后显示） -->
    <a-steps
      v-if="mode !== null"
      :current="currentStep + 1"
      size="small"
      class="flow-steps"
      changeable
      @change="onStepClick"
    >
      <a-step v-for="(label, i) in stepLabels" :key="i" :title="label" />
    </a-steps>

    <!-- 各步面板：v-show 切换，保留探测结果与表单状态 -->
    <div v-show="activePanel === 'welcome'" class="flow-panel">
      <step-welcome @select="onModeSelect" />
    </div>

    <div v-show="activePanel === 'adapter'" class="flow-panel">
      <step-adapter />
    </div>

    <div v-show="activePanel === 'credentials'" class="flow-panel">
      <step-credentials :quick="mode === 'quick'" />
    </div>

    <div v-show="activePanel === 'models'" class="flow-panel">
      <step-models />
      <!-- quick 模式：模型与 Key 命名合并为一步 -->
      <div v-if="mode === 'quick'" class="quick-key">
        <a-form-item field="keyName" :label="t('onboarding.keyName')" required>
          <a-input
            v-model="keyForm.name"
            :placeholder="t('onboarding.keyNamePlaceholder')"
            allow-clear
          />
        </a-form-item>
      </div>
    </div>

    <div v-show="activePanel === 'key'" class="flow-panel">
      <step-key />
    </div>

    <div class="flow-footer">
      <a-button @click="emit('later')">{{ t('firstRun.providerLater') }}</a-button>
      <a-space>
        <a-button v-if="canGoPrev" @click="prev">{{ t('onboarding.prev') }}</a-button>
        <template v-if="isSubmitStep">
          <span v-if="submitError" class="submit-error">{{ submitError }}</span>
          <a-button type="primary" :loading="submitting" :disabled="!canGoNext" @click="onSubmit">
            {{ t('onboarding.submit') }}
          </a-button>
        </template>
        <a-button v-else type="primary" :disabled="!canGoNext" @click="next">
          {{ t('onboarding.next') }}
        </a-button>
      </a-space>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  OnboardingWizardKey,
  type OnboardingWizardStore,
} from '@/composables/use-onboarding-wizard'
import type { OnboardingMode } from '@/types'
import StepWelcome from './onboarding-wizard/step-welcome.vue'
import StepAdapter from './onboarding-wizard/step-adapter.vue'
import StepCredentials from './onboarding-wizard/step-credentials.vue'
import StepModels from './onboarding-wizard/step-models.vue'
import StepKey from './onboarding-wizard/step-key.vue'

/**
 * 接入供应商的流程本体（欢迎 → 凭据 → 模型 → [自定义模式：密钥]）。
 * 首装向导的第二步；状态由父组件通过 OnboardingWizardKey 提供。
 * 提交成功后结果页（一次性密钥 + 调用示例）由父组件在「完成」一步渲染。
 */
const emit = defineEmits<{
  /** 提交成功，父组件进入完成步 */
  submitted: []
  /** 用户选择稍后再接入 */
  later: []
}>()

const { t } = useI18n()

function requireStore(): OnboardingWizardStore {
  const store = inject(OnboardingWizardKey)
  if (!store)
    throw new Error('onboarding-flow must be used inside a provider of OnboardingWizardKey')
  return store
}

// 只能在 setup 里同步调用（inject 的要求），所以在这里取好
const w = requireStore()

const {
  mode,
  currentStep,
  totalSteps,
  keyForm,
  canGoPrev,
  canGoNext,
  submitError,
  submitting,
  prev,
  next,
  submit,
  result,
} = w

const stepLabels = computed<string[]>(() => {
  if (mode.value === 'quick') {
    return [t('onboarding.stepCredentials'), t('onboarding.stepModels')]
  }
  return [
    t('onboarding.stepAdapter'),
    t('onboarding.stepCredentials'),
    t('onboarding.stepModels'),
    t('onboarding.stepKey'),
  ]
})

const activePanel = computed(() => {
  if (mode.value === null) return 'welcome'
  if (mode.value === 'quick') return (['credentials', 'models'] as const)[currentStep.value]
  return (['adapter', 'credentials', 'models', 'key'] as const)[currentStep.value]
})

// 结果步不在本组件里：最后一步就是提交步
const isSubmitStep = computed(
  () => mode.value !== null && currentStep.value === totalSteps.value - 2,
)

function onModeSelect(m: OnboardingMode) {
  w.setMode(m)
}

// 允许点击已完成步骤回退，但不能向前跳过未达步骤
function onStepClick(idx: number) {
  if (idx < currentStep.value) currentStep.value = idx
}

async function onSubmit() {
  await submit()
  if (result.value) emit('submitted')
}
</script>

<style scoped lang="less">
.flow-steps {
  margin-bottom: 24px;
}

.flow-panel {
  padding: 4px 2px;
}

.quick-key {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--color-fill-2);
}

.flow-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--color-fill-2);
}

.submit-error {
  color: rgb(var(--danger-6));
  font-size: 13px;
  margin-inline-end: 8px;
}
</style>
