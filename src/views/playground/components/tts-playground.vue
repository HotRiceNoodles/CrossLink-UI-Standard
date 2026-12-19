<template>
  <div class="tts-playground">
    <!-- Input -->
    <div class="input-area">
      <a-textarea
        v-model="inputText"
        :placeholder="t('playground.ttsInputPlaceholder')"
        :auto-size="{ minRows: 2, maxRows: 5 }"
        :disabled="generating"
        show-word-limit
        :max-length="5000"
        @keydown="handleKeydown"
      />
      <div class="input-side">
        <a-button
          type="primary"
          :disabled="!inputText.trim() || !selectedModel || generating"
          :loading="generating"
          @click="handleGenerate"
        >
          <template #icon><icon-sound /></template>
          {{ t('playground.ttsGenerate') }}
        </a-button>
      </div>
    </div>

    <!-- Generating hint -->
    <div v-if="generating" class="generating-hint">
      <icon-loading class="spin" />
      {{ t('playground.generatingTts') }}
    </div>

    <!-- Error -->
    <div v-if="errorMessage" class="error-message">
      <icon-exclamation-circle style="font-size: 14px" />
      {{ errorMessage }}
    </div>

    <!-- History (latest first) -->
    <div v-if="entries.length > 0" class="entries">
      <div v-for="e in entries" :key="e.id" class="entry">
        <div class="entry-prompt" :title="e.input">{{ e.input }}</div>
        <audio controls :src="e.audio" class="entry-audio" />
        <div class="entry-meta">
          <span v-if="e.provider" class="meta-tag">{{ e.provider }}</span>
          <span v-if="e.model" class="meta-tag">{{ e.model }}</span>
          <span v-if="e.cost > 0" class="meta-tag">
            {{ t('playground.messageCost', { cost: e.cost.toFixed(4) }) }}
          </span>
        </div>
      </div>
    </div>

    <!-- Empty state -->
    <div v-if="entries.length === 0 && !generating" class="empty-state">
      <icon-sound style="font-size: 32px; color: var(--color-text-4)" />
      <div class="empty-title">{{ t('playground.ttsEmpty') }}</div>
      <div class="empty-desc">{{ t('playground.ttsEmptyDesc') }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { playgroundApi } from '@/api/playground'
import type { PlaygroundTTSEntry } from '@/types'

const props = defineProps<{
  selectedModel: string
  ttsParams: {
    voice: string
    speed: number
    format: string
  }
}>()

const { t } = useI18n()

const inputText = ref('')
const generating = ref(false)
const errorMessage = ref('')
const entries = ref<PlaygroundTTSEntry[]>([])
let entryCounter = 0

function handleKeydown(e: KeyboardEvent) {
  // IME 组合中的 Enter 是确认候选词，不是提交（同 chat-input）
  if (e.isComposing || e.keyCode === 229) return
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    handleGenerate()
  }
}

async function handleGenerate() {
  const text = inputText.value.trim()
  if (!text || !props.selectedModel || generating.value) return

  errorMessage.value = ''
  generating.value = true

  try {
    const res = await playgroundApi.tts({
      model: props.selectedModel,
      input: text,
      voice: props.ttsParams.voice,
      response_format: props.ttsParams.format || undefined,
      speed: props.ttsParams.speed,
    })
    const data = res.data
    entryCounter++
    entries.value.unshift({
      id: entryCounter,
      input: text,
      audio: data.audio,
      model: data.model,
      provider: data.provider,
      cost: data.cost,
    })
    inputText.value = ''
  } catch (e) {
    // 错误体带 `error`（消息字符串或 {type, message}）——优先展示后端原因
    const body = (e as { response?: { data?: Record<string, unknown> } })?.response?.data
    const apiError = body?.error as string | { message?: string } | undefined
    errorMessage.value =
      (typeof apiError === 'string' ? apiError : apiError?.message) || t('playground.ttsError')
  } finally {
    generating.value = false
  }
}

function clear() {
  entries.value = []
  errorMessage.value = ''
}

defineExpose({ clear })
</script>

<style scoped lang="less">
.tts-playground {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.input-area {
  display: flex;
  gap: 8px;
  align-items: flex-end;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--color-border-2);
  flex-shrink: 0;

  :deep(.arco-textarea-wrapper) {
    flex: 1;
  }
}

.input-side {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
}

.generating-hint {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 0;
  font-size: 13px;
  color: var(--color-text-3);
}

.error-message {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  margin: 8px 0;
  background: rgb(var(--red-1));
  color: rgb(var(--red-6));
  border-radius: var(--cl-radius-md);
  font-size: 13px;
}

.entries {
  flex: 1;
  overflow-y: auto;
  padding-top: 16px;
}

.entry {
  margin-bottom: 16px;
  padding: 12px;
  border: 1px solid var(--color-border-1);
  border-radius: var(--cl-radius-lg);
  background: var(--color-fill-1);
}

.entry-prompt {
  font-size: 13px;
  color: var(--color-text-2);
  margin-bottom: 8px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.entry-audio {
  width: 100%;
  height: 36px;
}

.entry-meta {
  display: flex;
  gap: 8px;
  margin-top: 6px;
}

.meta-tag {
  font-size: 11px;
  color: var(--color-text-4);
}

.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--color-text-3);
}

.empty-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--color-text-2);
  margin-top: 12px;
}

.empty-desc {
  font-size: 13px;
  margin-top: 4px;
}

.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
