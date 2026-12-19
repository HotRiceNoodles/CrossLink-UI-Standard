<template>
  <div class="video-playground">
    <!-- Input -->
    <div class="input-area">
      <a-textarea
        v-model="prompt"
        :placeholder="t('playground.videoPromptPlaceholder')"
        :auto-size="{ minRows: 2, maxRows: 5 }"
        :disabled="submitting"
        @keydown="handleKeydown"
      />
      <div class="input-side">
        <a-upload
          :auto-upload="false"
          :limit="1"
          accept="image/*"
          :file-list="refFileList"
          @change="handleRefChange"
        >
          <template #upload-button>
            <a-button size="small" :disabled="submitting">
              <template #icon><icon-image /></template>
              {{ refImage ? refImage.name : t('playground.videoSelectRef') }}
            </a-button>
          </template>
        </a-upload>
        <a-button
          type="primary"
          :disabled="!prompt.trim() || !selectedModel || submitting"
          :loading="submitting"
          @click="handleSubmit"
        >
          <template #icon><icon-video-camera /></template>
          {{ t('playground.videoGenerate') }}
        </a-button>
      </div>
    </div>

    <!-- Error -->
    <div v-if="errorMessage" class="error-message">
      <icon-exclamation-circle style="font-size: 14px" />
      {{ errorMessage }}
    </div>

    <!-- Task list -->
    <div v-if="tasks.length > 0" class="tasks">
      <div v-for="task in tasks" :key="task.task_id" class="task-card">
        <div class="task-prompt" :title="task.prompt">{{ task.prompt }}</div>
        <div class="task-meta">
          <span class="status-tag" :class="`status-${task.status}`">{{ task.status }}</span>
          <span v-if="task.provider_name" class="meta-tag">{{ task.provider_name }}</span>
          <span v-if="task.model" class="meta-tag">{{ task.model }}</span>
          <span v-if="task.usage?.duration_seconds" class="meta-tag">
            {{ t('playground.sttDuration', { s: task.usage.duration_seconds.toFixed(0) }) }}
          </span>
          <span v-if="task.usage?.cost && task.usage.cost > 0" class="meta-tag">
            {{ t('playground.messageCost', { cost: task.usage.cost.toFixed(4) }) }}
          </span>
        </div>
        <div v-if="task.status === 'failed' && task.error" class="task-error">{{ task.error }}</div>
        <video
          v-if="task.status === 'completed' && task.video_url"
          controls
          :src="task.video_url"
          :poster="task.thumbnail_url"
          class="task-video"
        />
        <div
          v-else-if="task.status === 'pending' || task.status === 'processing'"
          class="task-pending"
        >
          <icon-loading class="spin" />
          {{ t('playground.videoPending') }}
        </div>
      </div>
    </div>

    <!-- Empty state -->
    <div v-if="tasks.length === 0 && !submitting" class="empty-state">
      <icon-video-camera style="font-size: 32px; color: var(--color-text-4)" />
      <div class="empty-title">{{ t('playground.videoEmpty') }}</div>
      <div class="empty-desc">{{ t('playground.videoEmptyDesc') }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { playgroundApi } from '@/api/playground'
import type { FileItem } from '@arco-design/web-vue'

/** 轮询间隔：视频生成以十秒~分钟计，4s 足够跟手 */
const POLL_INTERVAL_MS = 4000
/** 参考图上限（后端 PlaygroundVideoRequest 校验 base64 长度 ≈ 10MB 解码量） */
const MAX_REF_IMAGE_BYTES = 10 << 20

interface VideoTaskRow {
  task_id: string
  status: string
  video_url?: string
  thumbnail_url?: string
  error?: string
  usage?: { duration_seconds?: number; resolution?: string; cost?: number }
  model?: string
  provider_name?: string
  prompt: string
}

const props = defineProps<{
  selectedModel: string
  videoParams: {
    aspectRatio: string
    duration: number
  }
}>()

const { t } = useI18n()

const prompt = ref('')
const submitting = ref(false)
const errorMessage = ref('')
const tasks = ref<VideoTaskRow[]>([])
const refImage = ref<File | null>(null)
const refFileList = ref<FileItem[]>([])
const pollTimers = new Map<string, ReturnType<typeof setTimeout>>()

function handleKeydown(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    handleSubmit()
  }
}

function handleRefChange(fileList: FileItem[]) {
  refFileList.value = fileList.slice(-1)
  refImage.value = fileList[fileList.length - 1]?.file ?? null
}

/** 读参考图为纯 base64（无 data: 前缀，后端 PlaygroundVideoRequest 口径） */
function readRefAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result || '')
      const comma = result.indexOf(',')
      resolve(comma >= 0 ? result.slice(comma + 1) : result)
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

async function handleSubmit() {
  const text = prompt.value.trim()
  if (!text || !props.selectedModel || submitting.value) return

  errorMessage.value = ''

  let referenceImage: string | undefined
  if (refImage.value) {
    if (refImage.value.size > MAX_REF_IMAGE_BYTES) {
      errorMessage.value = t('playground.videoRefTooLarge')
      return
    }
    try {
      referenceImage = await readRefAsBase64(refImage.value)
    } catch {
      referenceImage = undefined
    }
  }

  submitting.value = true
  try {
    const res = await playgroundApi.videoCreate({
      model: props.selectedModel,
      prompt: text,
      aspect_ratio: props.videoParams.aspectRatio || undefined,
      duration: props.videoParams.duration || undefined,
      reference_image: referenceImage,
    })
    const task = res.data
    tasks.value.unshift({ ...task, prompt: text })
    prompt.value = ''
    // 清掉参考图（一次性使用）
    refImage.value = null
    refFileList.value = []
    if (task.status !== 'completed' && task.status !== 'failed') {
      pollTask(task.task_id)
    }
  } catch (e) {
    const body = (e as { response?: { data?: Record<string, unknown> } })?.response?.data
    const apiError = body?.error as string | { message?: string } | undefined
    errorMessage.value =
      (typeof apiError === 'string' ? apiError : apiError?.message) || t('playground.videoError')
  } finally {
    submitting.value = false
  }
}

function pollTask(taskId: string) {
  const timer = setTimeout(async () => {
    pollTimers.delete(taskId)
    try {
      const res = await playgroundApi.videoStatus(taskId)
      const task = res.data
      const row = tasks.value.find((x) => x.task_id === taskId)
      if (row && task) {
        Object.assign(row, task)
      }
      if (task && task.status !== 'completed' && task.status !== 'failed') {
        pollTask(taskId)
      }
    } catch (e) {
      const status = (e as { response?: { status?: number } })?.response?.status
      if (status === 404) {
        // 任务过期/不存在（ErrTaskNotFound）——标记失败并停止，避免无限轮询
        const row = tasks.value.find((x) => x.task_id === taskId)
        if (row) {
          row.status = 'failed'
          row.error = t('playground.videoTaskGone')
        }
        return
      }
      // 瞬时错误（网络/5xx）——下一轮再试
      pollTask(taskId)
    }
  }, POLL_INTERVAL_MS)
  pollTimers.set(taskId, timer)
}

function clear() {
  pollTimers.forEach((timer) => clearTimeout(timer))
  pollTimers.clear()
  tasks.value = []
  errorMessage.value = ''
  refImage.value = null
  refFileList.value = []
}

onBeforeUnmount(() => {
  pollTimers.forEach((timer) => clearTimeout(timer))
  pollTimers.clear()
})

defineExpose({ clear })
</script>

<style scoped lang="less">
.video-playground {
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
  gap: 6px;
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

.tasks {
  flex: 1;
  overflow-y: auto;
  padding-top: 16px;
}

.task-card {
  margin-bottom: 20px;
  padding: 12px;
  border: 1px solid var(--color-border-1);
  border-radius: var(--cl-radius-lg);
  background: var(--color-fill-1);
}

.task-prompt {
  font-size: 13px;
  color: var(--color-text-2);
  margin-bottom: 8px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.task-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}

.status-tag {
  font-size: 11px;
  padding: 1px 8px;
  border-radius: 2px;

  &.status-completed {
    color: rgb(var(--green-6));
    background: rgb(var(--green-1));
  }
  &.status-failed {
    color: rgb(var(--red-6));
    background: rgb(var(--red-1));
  }
  &.status-pending,
  &.status-processing {
    color: rgb(var(--orange-6));
    background: rgb(var(--orange-1));
  }
}

.meta-tag {
  font-size: 11px;
  color: var(--color-text-4);
}

.task-error {
  font-size: 12px;
  color: rgb(var(--red-6));
}

.task-video {
  width: 100%;
  max-height: 360px;
  border-radius: var(--cl-radius-md);
  background: #000;
}

.task-pending {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 16px 0;
  font-size: 13px;
  color: var(--color-text-3);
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
