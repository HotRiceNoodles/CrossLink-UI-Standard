<template>
  <div class="stt-playground">
    <!-- Input -->
    <div class="input-area">
      <div class="mode-row">
        <span class="field-label">{{ t('playground.sttMode') }}</span>
        <a-radio-group v-model:model-value="mode" :disabled="processing">
          <a-radio value="transcribe">{{ t('playground.sttModeTranscribe') }}</a-radio>
          <a-radio value="translate">{{ t('playground.sttModeTranslate') }}</a-radio>
        </a-radio-group>
      </div>
      <div class="file-row">
        <span class="field-label">{{ t('playground.sttFile') }}</span>
        <a-upload
          :auto-upload="false"
          :limit="1"
          accept="audio/*,video/mp4,.mp3,.wav,.m4a,.ogg,.webm,.flac,.aac"
          :file-list="fileList"
          @change="handleFileChange"
        >
          <template #upload-button>
            <a-button :disabled="processing">
              <template #icon><icon-upload /></template>
              {{ file ? file.name : t('playground.sttSelectFile') }}
            </a-button>
          </template>
        </a-upload>
        <a-button
          type="primary"
          :disabled="!file || !selectedModel || processing"
          :loading="processing"
          @click="handleRun"
        >
          {{ t('playground.sttRun') }}
        </a-button>
      </div>
    </div>

    <!-- Processing hint -->
    <div v-if="processing" class="processing-hint">
      <icon-loading class="spin" />
      {{ t('playground.sttProcessing') }}
    </div>

    <!-- Error -->
    <div v-if="errorMessage" class="error-message">
      <icon-exclamation-circle style="font-size: 14px" />
      {{ errorMessage }}
    </div>

    <!-- Result -->
    <div v-if="result" class="result">
      <div class="result-meta">
        <span v-if="result.language" class="meta-tag">{{ result.language }}</span>
        <span v-if="result.duration" class="meta-tag">
          {{ t('playground.sttDuration', { s: result.duration.toFixed(1) }) }}
        </span>
        <span v-if="result.provider" class="meta-tag">{{ result.provider }}</span>
        <span v-if="result.model" class="meta-tag">{{ result.model }}</span>
        <span v-if="result.cost > 0" class="meta-tag">
          {{ t('playground.messageCost', { cost: result.cost.toFixed(4) }) }}
        </span>
      </div>
      <div class="result-text">{{ result.text }}</div>
      <div class="result-actions">
        <a-button size="small" type="text" @click="copyResult">
          <template #icon><icon-copy /></template>
          {{ t('common.copy') }}
        </a-button>
      </div>
    </div>

    <!-- Empty state -->
    <div v-if="!result && !processing" class="empty-state">
      <icon-voice style="font-size: 32px; color: var(--color-text-4)" />
      <div class="empty-title">{{ t('playground.sttEmpty') }}</div>
      <div class="empty-desc">{{ t('playground.sttEmptyDesc') }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Message } from '@arco-design/web-vue'
import { playgroundApi } from '@/api/playground'
import { copyToClipboard } from '@/utils/clipboard'
import type { PlaygroundSTTResponse } from '@/types'
import type { FileItem } from '@arco-design/web-vue'

const props = defineProps<{
  selectedModel: string
  sttParams: {
    language: string
  }
}>()

const { t } = useI18n()

const mode = ref<'transcribe' | 'translate'>('transcribe')
const file = ref<File | null>(null)
const fileList = ref<FileItem[]>([])
const processing = ref(false)
const errorMessage = ref('')
const result = ref<PlaygroundSTTResponse | null>(null)

function handleFileChange(_fileList: FileItem[], _file: FileItem) {
  fileList.value = _fileList.slice(-1)
  file.value = _fileList[_fileList.length - 1]?.file ?? null
}

async function handleRun() {
  if (!file.value || !props.selectedModel || processing.value) return

  errorMessage.value = ''
  processing.value = true

  try {
    const res = await playgroundApi.transcribe(file.value, props.selectedModel, {
      language: props.sttParams.language || undefined,
      translate: mode.value === 'translate',
    })
    result.value = res.data
  } catch (e) {
    // 错误体带 `error`（消息字符串或 {type, message}）——优先展示后端原因
    const body = (e as { response?: { data?: Record<string, unknown> } })?.response?.data
    const apiError = body?.error as string | { message?: string } | undefined
    errorMessage.value =
      (typeof apiError === 'string' ? apiError : apiError?.message) || t('playground.sttError')
  } finally {
    processing.value = false
  }
}

function copyResult() {
  if (!result.value?.text) return
  copyToClipboard(result.value.text)
    .then(() => Message.success(t('playground.copySuccess')))
    .catch(() => Message.error(t('common.copyFail')))
}

function clear() {
  file.value = null
  fileList.value = []
  result.value = null
  errorMessage.value = ''
}

defineExpose({ clear })
</script>

<style scoped lang="less">
.stt-playground {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.input-area {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--color-border-2);
  flex-shrink: 0;
}

.field-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-3);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  width: 64px;
  flex-shrink: 0;
}

.mode-row {
  display: flex;
  align-items: center;
}

.file-row {
  display: flex;
  align-items: center;
  gap: 8px;

  :deep(.arco-upload) {
    flex: 1;
  }
}

.processing-hint {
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

.result {
  padding-top: 16px;
}

.result-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}

.meta-tag {
  font-size: 11px;
  color: var(--color-text-4);
}

.result-text {
  padding: 12px;
  border: 1px solid var(--color-border-1);
  border-radius: var(--cl-radius-lg);
  background: var(--color-fill-1);
  font-size: 13px;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
}

.result-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 4px;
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
