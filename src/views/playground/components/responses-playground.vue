<template>
  <div class="responses-playground">
    <!-- Input -->
    <div class="input-area">
      <a-textarea
        v-model="inputText"
        :placeholder="t('playground.respInputPlaceholder')"
        :auto-size="{ minRows: 2, maxRows: 6 }"
        :disabled="running"
        @keydown="handleKeydown"
      />
      <div class="input-actions">
        <a-button v-if="running" type="outline" status="danger" size="small" @click="handleStop">
          <template #icon><icon-pause /></template>
          {{ t('playground.stop') }}
        </a-button>
        <a-button
          v-else
          type="primary"
          :disabled="!inputText.trim() || !selectedModel"
          @click="handleRun"
        >
          <template #icon><icon-send /></template>
          {{ t('playground.respRun') }}
        </a-button>
      </div>
    </div>

    <!-- Error -->
    <div v-if="errorMessage" class="error-message">
      <icon-exclamation-circle style="font-size: 14px" />
      {{ errorMessage }}
    </div>

    <!-- History -->
    <div v-if="entries.length > 0" class="entries">
      <div v-for="e in entries" :key="e.id" class="entry">
        <div class="entry-input">{{ e.input }}</div>
        <div
          v-if="e.output"
          class="markdown-body entry-output"
          @click="onCodeClick"
          v-html="renderMarkdown(e.output, t('common.copy'))"
        />
        <span v-if="running && streamingThis === e.id" class="streaming-cursor" />
        <div v-if="e.usage && !running" class="entry-meta">
          <span class="meta-tag">
            {{
              t('playground.tokensUsed', { input: e.usage.input ?? 0, output: e.usage.output ?? 0 })
            }}
          </span>
        </div>
      </div>
    </div>

    <!-- Empty state -->
    <div v-if="entries.length === 0 && !running" class="empty-state">
      <icon-experiment style="font-size: 32px; color: var(--color-text-4)" />
      <div class="empty-title">{{ t('playground.respEmpty') }}</div>
      <div class="empty-desc">{{ t('playground.respEmptyDesc') }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { Message } from '@arco-design/web-vue'
import { playgroundApi } from '@/api/playground'
import { renderMarkdown } from '@/utils/render-markdown'
import { copyToClipboard } from '@/utils/clipboard'
import type { PlaygroundResponsesEntry } from '@/types'

const props = defineProps<{
  selectedModel: string
  respParams: {
    instructions: string
    maxTokens: number
    stream: boolean
  }
}>()

const { t } = useI18n()

const inputText = ref('')
const running = ref(false)
const streamingThis = ref<number | null>(null)
const errorMessage = ref('')
const entries = ref<PlaygroundResponsesEntry[]>([])
let entryCounter = 0
let abortController: AbortController | null = null

function handleKeydown(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    handleRun()
  }
}

function handleStop() {
  abortController?.abort()
}

function buildRequest() {
  return {
    model: props.selectedModel,
    input: inputText.value.trim(),
    instructions: props.respParams.instructions || undefined,
    max_output_tokens: props.respParams.maxTokens,
    stream: props.respParams.stream,
  }
}

async function handleRun() {
  const text = inputText.value.trim()
  if (!text || !props.selectedModel || running.value) return

  errorMessage.value = ''
  entryCounter++
  const entry: PlaygroundResponsesEntry = { id: entryCounter, input: text, output: '' }
  entries.value.unshift(entry)
  inputText.value = ''

  running.value = true
  try {
    if (props.respParams.stream) {
      await runStream(entry)
    } else {
      await runNonStream(entry)
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') {
      Message.info(t('playground.aborted'))
    } else {
      errorMessage.value = e instanceof Error ? e.message : t('playground.respError')
    }
  } finally {
    running.value = false
    streamingThis.value = null
    abortController = null
  }
}

/** 非流式：响应体是上游 Responses JSON 原文（无信封），直接取 output[].content[].text */
async function runNonStream(entry: PlaygroundResponsesEntry) {
  // post<T> 对该端点返回的就是响应体本身（见 api 注释）
  const resp = (await playgroundApi.responsesNonStream(buildRequest())) as unknown as {
    usage?: { input_tokens?: number; output_tokens?: number }
    output?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>
  }
  entry.output = extractResponsesText(resp)
  if (resp.usage) {
    entry.usage = { input: resp.usage.input_tokens, output: resp.usage.output_tokens }
  }
}

/** 流式：标准 Responses SSE —— event: <type> + data，文本增量在
 *  response.output_text.delta，用量在 response.completed.data.response.usage，
 *  终态错误是 event: error（或 data.type === 'stream_error'）。 */
async function runStream(entry: PlaygroundResponsesEntry) {
  streamingThis.value = entry.id
  abortController = new AbortController()
  const response = await playgroundApi.responsesStream(buildRequest(), abortController.signal)

  if (!response.ok) {
    throw new Error(await playgroundApi.responseErrorMessage(response))
  }
  if (!response.body) {
    throw new Error('Stream response has no body')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let currentEvent: string | null = null
  let streamError: string | null = null

  const appendDelta = (delta: string) => {
    entry.output += delta
  }

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''
    for (const line of lines) {
      if (line.startsWith('event: ')) {
        currentEvent = line.slice(7).trim()
        continue
      }
      if (!line.startsWith('data: ')) continue
      const payload = line.slice(6).trim()
      if (!payload || payload === '[DONE]') continue
      let evt: Record<string, unknown>
      try {
        evt = JSON.parse(payload) as Record<string, unknown>
      } catch {
        continue
      }
      const type = (evt.type as string) || currentEvent || ''
      if (type === 'error' || type === 'stream_error') {
        streamError =
          (evt.message as string) || (evt.error as string) || t('playground.streamError')
        continue
      }
      if (type === 'response.output_text.delta') {
        appendDelta(typeof evt.delta === 'string' ? evt.delta : '')
      } else if (type === 'response.completed' || type === 'response.incomplete') {
        const resp = evt.response as
          | { usage?: { input_tokens?: number; output_tokens?: number } }
          | undefined
        if (resp?.usage) {
          entry.usage = { input: resp.usage.input_tokens, output: resp.usage.output_tokens }
        }
      }
    }
  }

  if (streamError) throw new Error(streamError)
  await nextTick()
}

/** 从 Responses 输出数组提取文本（output_text / refusal_text） */
function extractResponsesText(resp: {
  output?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>
}): string {
  const parts: string[] = []
  for (const item of resp.output || []) {
    for (const c of item.content || []) {
      if ((c.type === 'output_text' || c.type === 'refusal_text') && c.text) {
        parts.push(c.text)
      }
    }
  }
  return parts.join('\n')
}

// Event-delegated copy handler（同 message-item 的代码块复制）
function onCodeClick(e: MouseEvent) {
  const target = e.target as HTMLElement | null
  const btn = target?.closest('.code-copy-btn') as HTMLButtonElement | null
  if (!btn) return
  const pre = btn.closest('.code-block')
  const code = pre?.querySelector('code')
  if (!code) return
  copyToClipboard(code.textContent || '')
    .then(() => {
      const original = btn.textContent
      btn.textContent = '✓'
      setTimeout(() => {
        btn.textContent = original
      }, 1500)
    })
    .catch(() => Message.error(t('common.copyFail')))
}

function clear() {
  entries.value = []
  errorMessage.value = ''
}

defineExpose({ clear })
</script>

<style scoped lang="less">
.responses-playground {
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

.input-actions {
  flex-shrink: 0;
  display: flex;
  align-items: center;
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
  margin-bottom: 20px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--color-border-1);
}

.entry-input {
  font-size: 13px;
  color: var(--color-text-3);
  margin-bottom: 8px;
  white-space: pre-wrap;
  word-break: break-word;
}

.entry-output {
  font-size: 14px;
  color: var(--color-text-1);
}

.entry-meta {
  margin-top: 6px;
}

.meta-tag {
  font-size: 11px;
  color: var(--color-text-4);
}

.streaming-cursor {
  display: inline-block;
  width: 6px;
  height: 14px;
  margin-left: 2px;
  background: rgb(var(--cl-primary-6));
  animation: blink 1s step-end infinite;
  vertical-align: middle;
}

@keyframes blink {
  50% {
    opacity: 0;
  }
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
</style>
