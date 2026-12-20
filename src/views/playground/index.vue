<template>
  <div class="playground-page">
    <!-- Loading state: model list still loading -->
    <div v-if="modelsLoading" class="loading-state">
      <a-skeleton
        animation
        :loading="true"
        :title="{ width: '30%' }"
        :paragraph="{ rows: 4 }"
        style="width: 480px; max-width: 80%"
      />
    </div>

    <!-- Empty state: no models configured -->
    <div v-else-if="modelList.length === 0" class="empty-state">
      <a-empty>
        <template #image>
          <icon-robot style="font-size: 48px; color: var(--color-text-4)" />
        </template>
        <template #description>
          <div class="empty-title">{{ t('playground.noModels') }}</div>
          <div class="empty-desc">{{ t('playground.noModelsDesc') }}</div>
        </template>
      </a-empty>
    </div>

    <!-- Main playground layout -->
    <div v-else class="playground-layout">
      <div class="content-area">
        <!-- Tab bar -->
        <div class="tab-bar">
          <div class="tab-bar-left">
            <div
              class="tab-item"
              :class="{ active: activeTab === 'chat' }"
              @click="activeTab = 'chat'"
            >
              <icon-message class="tab-icon" />
              {{ t('playground.tabChat') }}
            </div>
            <div
              class="tab-item"
              :class="{ active: activeTab === 'image' }"
              @click="activeTab = 'image'"
            >
              <icon-image class="tab-icon" />
              {{ t('playground.tabImage') }}
            </div>
            <div
              class="tab-item"
              :class="{ active: activeTab === 'tts' }"
              @click="activeTab = 'tts'"
            >
              <icon-sound class="tab-icon" />
              {{ t('playground.tabTts') }}
            </div>
            <div
              class="tab-item"
              :class="{ active: activeTab === 'stt' }"
              @click="activeTab = 'stt'"
            >
              <icon-voice class="tab-icon" />
              {{ t('playground.tabStt') }}
            </div>
            <div
              class="tab-item"
              :class="{ active: activeTab === 'video' }"
              @click="activeTab = 'video'"
            >
              <icon-video-camera class="tab-icon" />
              {{ t('playground.tabVideo') }}
            </div>
            <div
              class="tab-item"
              :class="{ active: activeTab === 'responses' }"
              @click="activeTab = 'responses'"
            >
              <icon-experiment class="tab-icon" />
              {{ t('playground.tabResponses') }}
            </div>
          </div>
        </div>

        <!-- Chat tab -->
        <div v-if="activeTab === 'chat'" class="chat-area">
          <div ref="messagesContainer" class="messages-container" @scroll="handleScroll">
            <!-- 100 条上限提示：最早的消息不再随请求发送（buildRequest 静默截断） -->
            <div v-if="contextOverflow" class="context-overflow">
              <icon-info-circle style="font-size: 14px" />
              {{ t('playground.contextTruncated', { max: 100 }) }}
            </div>
            <div v-if="messages.length === 0" class="chat-empty">
              <div class="chat-empty-icon">
                <icon-message style="font-size: 32px; color: var(--color-text-4)" />
              </div>
              <div class="chat-empty-title">{{ t('playground.emptyChat') }}</div>
              <div class="chat-empty-desc">{{ t('playground.emptyChatDesc') }}</div>
            </div>
            <template v-else>
              <message-item
                v-for="(msg, idx) in messages"
                :key="idx"
                :message="msg"
                :usage="messageUsages[idx]"
                :streaming="streaming && idx === messages.length - 1 && msg.role === 'assistant'"
                :can-regenerate="
                  !streaming && !sending && idx === messages.length - 1 && msg.role === 'assistant'
                "
                @regenerate="handleRegenerate"
              />
            </template>
            <div v-if="errorMessage" class="error-message">
              <icon-exclamation-circle style="font-size: 14px" />
              <span class="error-text">{{ errorMessage }}</span>
              <a-button size="mini" type="text" status="danger" @click="handleRetry">
                {{ t('playground.retry') }}
              </a-button>
            </div>
            <!-- 全链失败：逐行尝试仍可诊断（谁失败/谁被跳过） -->
            <!-- usePlaygroundStream 对模板暴露的是深只读视图；fallback-chain 只读不写，但其 prop 声明为可变类型，
                 这里是只读→可变的收窄断言（不改运行时）。更干净的做法是把 fallback-chain 的 prop 改成 DeepReadonly。 -->
            <div v-if="errorMessage && streamErrorFallback" class="error-fallback">
              <fallback-chain :fallback="streamErrorFallback as PlaygroundFallback" />
            </div>
          </div>
          <chat-input
            :disabled="!selectedModel || modelList.length === 0"
            :streaming="streaming"
            :sending="sending"
            @send="handleSend"
            @stop="handleStop"
          />
        </div>

        <!-- Image tab -->
        <div v-if="activeTab === 'image'" class="image-area">
          <image-playground
            ref="imagePlaygroundRef"
            :selected-model="selectedModel"
            :image-params="imageParams"
          />
        </div>

        <!-- TTS tab -->
        <div v-if="activeTab === 'tts'" class="tts-area">
          <tts-playground
            ref="ttsPlaygroundRef"
            :selected-model="selectedModel"
            :tts-params="ttsParams"
          />
        </div>

        <!-- STT tab -->
        <div v-if="activeTab === 'stt'" class="stt-area">
          <stt-playground
            ref="sttPlaygroundRef"
            :selected-model="selectedModel"
            :stt-params="sttParams"
          />
        </div>

        <!-- Video tab -->
        <div v-if="activeTab === 'video'" class="video-area">
          <video-playground
            ref="videoPlaygroundRef"
            :selected-model="selectedModel"
            :video-params="videoParams"
          />
        </div>

        <!-- Responses tab -->
        <div v-if="activeTab === 'responses'" class="responses-area">
          <responses-playground
            ref="responsesPlaygroundRef"
            :selected-model="selectedModel"
            :resp-params="respParams"
          />
        </div>
      </div>

      <!-- Parameter panel -->
      <parameter-panel
        :mode="activeTab"
        :model-list="tabModelList"
        :selected-model="selectedModel"
        :chat-params="params"
        :image-params="imageParams"
        :tts-params="ttsParams"
        :stt-params="sttParams"
        :video-params="videoParams"
        :resp-params="respParams"
        :use-streaming="useStreaming"
        :collapsed="panelCollapsed"
        :streaming="streaming || sending"
        @update:selected-model="selectedModel = $event"
        @update:use-streaming="useStreaming = $event"
        @update:collapsed="panelCollapsed = $event"
        @param-change="handleParamChange"
        @image-param-change="handleImageParamChange"
        @tts-param-change="handleTtsParamChange"
        @stt-param-change="handleSttParamChange"
        @video-param-change="handleVideoParamChange"
        @resp-param-change="handleRespParamChange"
        @clear="handleClear"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, watch, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { Message } from '@arco-design/web-vue'
import { modelApi } from '@/api/model'
import { playgroundApi } from '@/api/playground'
import { useLoading } from '@/hooks/loading'
import { usePlaygroundStream } from '@/composables/use-playground-stream'
import { usePlaygroundPersistence } from '@/composables/use-playground-persistence'
import type {
  PlaygroundFallback,
  PlaygroundMessage,
  PlaygroundRequest,
  PlaygroundUsage,
  ProviderModel,
} from '@/types'
import MessageItem from './components/message-item.vue'
import FallbackChain from './components/fallback-chain.vue'
import ChatInput from './components/chat-input.vue'
import ParameterPanel from './components/parameter-panel.vue'
import ImagePlayground from './components/image-playground.vue'
import TtsPlayground from './components/tts-playground.vue'
import SttPlayground from './components/stt-playground.vue'
import VideoPlayground from './components/video-playground.vue'
import ResponsesPlayground from './components/responses-playground.vue'

const { t } = useI18n()

// Tab
const activeTab = ref<'chat' | 'image' | 'tts' | 'stt' | 'video' | 'responses'>('chat')

// Models
const modelList = ref<ProviderModel[]>([])
const { loading: modelsLoading, setLoading: setModelsLoading } = useLoading(true)
const selectedModel = ref('')

// Messages
const messages = ref<PlaygroundMessage[]>([])
const sending = ref(false)
const errorMessage = ref('')

// Usage per message (keyed by message index)
const messageUsages = reactive<Record<number, PlaygroundUsage>>({})

// Chat parameters
const params = reactive({
  systemPrompt: '',
  temperature: 0.7,
  topP: 1,
  maxTokens: 4096,
})

// Image parameters
const imageParams = reactive({
  size: '1024x1024',
  quality: '',
  n: 1,
})

// TTS parameters
const ttsParams = reactive({
  voice: 'alloy',
  speed: 1,
  format: 'mp3',
})

// STT parameters
const sttParams = reactive({
  language: '',
})

// Video parameters
const videoParams = reactive({
  aspectRatio: '16:9',
  duration: 5,
})

// Responses parameters
const respParams = reactive({
  instructions: '',
  maxTokens: 4096,
  stream: true,
})

const useStreaming = ref(true)
const panelCollapsed = ref(false)

// SSE streaming
const {
  streaming,
  streamedContent,
  streamedReasoning,
  error: streamError,
  errorFallback: streamErrorFallback,
  startStream,
  abort,
  setErrorFallback,
} = usePlaygroundStream()

// Refs
const messagesContainer = ref<HTMLElement>()
const imagePlaygroundRef = ref()
const ttsPlaygroundRef = ref()
const sttPlaygroundRef = ref()
const videoPlaygroundRef = ref()
const responsesPlaygroundRef = ref()

// Session persistence: restore last chat session (messages / usages / params /
// model choice) from localStorage, re-save on change (debounced).
const { restore: restoreSession, clear: clearSession } = usePlaygroundPersistence({
  messages,
  usages: messageUsages,
  params,
  useStreaming,
  selectedModel,
})

// Load models
onMounted(async () => {
  restoreSession()
  if (messages.value.length > 0) {
    // 恢复的历史直接停在最下方（最新消息）
    autoFollow.value = true
    scrollToBottom()
  }
  try {
    const res = await modelApi.list()
    modelList.value = res.data || []
    if (modelList.value.length > 0) {
      // 上次会话的模型若仍在当前 Tab 能力集内则沿用，否则回退第一个
      const restored = selectedModel.value
      selectedModel.value = tabModelList.value.some((m) => m.model_name === restored)
        ? restored
        : tabModelList.value[0]?.model_name || ''
    }
  } catch {
    // Models API may fail silently; empty state is shown
  } finally {
    setModelsLoading(false)
  }
})

// Modality 过滤与后端网关同口径（router.FilterRoutesByModality：'' = 未分类、
// 端点无关，所有 Tab 都保留；显式值只出现在匹配能力的 Tab）。此前 image Tab
// 共用全量列表，选中纯 chat 模型点生成必报 no image provider available。
const TAB_MODALITY: Record<typeof activeTab.value, string> = {
  chat: 'text',
  image: 'image',
  tts: 'audio_speech',
  stt: 'audio_transcription',
  video: 'video',
  responses: 'text',
}
const tabModelList = computed(() => {
  const want = TAB_MODALITY[activeTab.value]
  return modelList.value.filter((m) => !m.modality || m.modality === want)
})

// 切 Tab 时当前选中模型若不属于该 Tab 的能力集，换选第一个可用模型
watch(activeTab, () => {
  if (!tabModelList.value.some((m) => m.model_name === selectedModel.value)) {
    selectedModel.value = tabModelList.value[0]?.model_name || ''
  }
})

// buildRequest 只取最后 100 条（后端硬上限）：超过时提示，不再静默截断
const contextOverflow = computed(() => {
  const total = messages.value.length + (params.systemPrompt ? 1 : 0)
  return total > 100
})

// Auto-scroll: only follow the stream while the user is at (near) the bottom —
// scrolling up to read history must not be yanked back down on every delta.
// Plain (non-smooth) scrolling during streaming: smooth animations on every
// chunk fight each other and lag behind.
const autoFollow = ref(true)

function handleScroll() {
  const el = messagesContainer.value
  if (!el) return
  autoFollow.value = el.scrollHeight - el.scrollTop - el.clientHeight < 80
}

function scrollToBottom() {
  nextTick(() => {
    messagesContainer.value?.scrollTo({ top: messagesContainer.value.scrollHeight })
  })
}

// Update live streaming content in the last assistant message
watch(streamedContent, (content) => {
  if (streaming.value && messages.value.length > 0) {
    const last = messages.value[messages.value.length - 1]
    if (last.role === 'assistant') {
      last.content = content
    }
  }
  if (autoFollow.value) {
    scrollToBottom()
  }
})

// Update live streaming reasoning content in the last assistant message
watch(streamedReasoning, (reasoning) => {
  if (streaming.value && messages.value.length > 0) {
    const last = messages.value[messages.value.length - 1]
    if (last.role === 'assistant') {
      last.reasoning_content = reasoning
    }
  }
})

// Build the API request payload
function buildRequest(): PlaygroundRequest {
  const msgs: PlaygroundMessage[] = []
  if (params.systemPrompt) {
    msgs.push({ role: 'system', content: params.systemPrompt })
  }
  msgs.push(...messages.value)
  return {
    model: selectedModel.value,
    messages: msgs.slice(-100), // Enforce 100-message limit
    max_tokens: params.maxTokens,
    temperature: params.temperature,
    top_p: params.topP,
    stream: useStreaming.value,
  }
}

// Send a user message
async function handleSend(content: string) {
  errorMessage.value = ''

  // Append user message
  messages.value.push({ role: 'user', content })
  // The user just acted: resume following and bring the new message into view
  autoFollow.value = true
  scrollToBottom()

  await generateReply()
}

// Generate the assistant reply for the conversation as it stands (the last
// message must be a user message). Shared by send / retry / regenerate.
async function generateReply() {
  if (useStreaming.value) {
    await handleStreamSend()
  } else {
    await handleNonStreamSend()
  }
}

// Drop the trailing assistant message together with its usage record —
// a failed partial answer (stream error left non-empty content in place) or
// a completed answer about to be regenerated. Keyed by index, always the tail.
function dropLastAssistant() {
  if (messages.value[messages.value.length - 1]?.role !== 'assistant') return
  messages.value.pop()
  delete messageUsages[messages.value.length]
}

// Retry after failure: discard the half-finished answer (if any) and re-send
// with the full context — the conversation still ends with the user message.
async function handleRetry() {
  if (streaming.value || sending.value) return
  errorMessage.value = ''
  setErrorFallback(null)
  dropLastAssistant()
  autoFollow.value = true
  scrollToBottom()
  await generateReply()
}

// Regenerate the last assistant answer: drop it and answer the same user
// message again (e.g. after tweaking parameters).
async function handleRegenerate() {
  if (streaming.value || sending.value) return
  if (messages.value[messages.value.length - 1]?.role !== 'assistant') return
  errorMessage.value = ''
  setErrorFallback(null)
  dropLastAssistant()
  if (messages.value[messages.value.length - 1]?.role !== 'user') return
  autoFollow.value = true
  scrollToBottom()
  await generateReply()
}

async function handleStreamSend() {
  // Build request FIRST (before adding the placeholder, so it's not sent to the backend)
  const request = buildRequest()

  // Append placeholder assistant message for UI display
  messages.value.push({ role: 'assistant', content: '' })

  try {
    const result = await startStream(request)
    const lastIdx = messages.value.length - 1
    // Finalize the last message
    messages.value[lastIdx].content = result.fullContent
    if (result.reasoningContent) {
      messages.value[lastIdx].reasoning_content = result.reasoningContent
    }
    if (result.usage) {
      messageUsages[lastIdx] = result.usage
    }

    if (result.aborted) {
      Message.info(t('playground.aborted'))
    }
  } catch {
    // Remove empty assistant message on error
    if (messages.value[messages.value.length - 1]?.content === '') {
      messages.value.pop()
    }
    errorMessage.value = streamError.value || t('playground.streamError')
  }
}

// 非流式请求的取消句柄：Stop 按钮在 sending 期间也可用（后端仍会完成并计费，
// 前端只是不再等待）
let nonStreamAbort: AbortController | null = null

// axios 取消（CanceledError, code ERR_CANCELED）与 fetch 取消（AbortError）统一判断
function isAbortError(e: unknown): boolean {
  if (e instanceof DOMException && e.name === 'AbortError') return true
  const err = e as { code?: string; name?: string }
  return err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError'
}

async function handleNonStreamSend() {
  sending.value = true
  nonStreamAbort = new AbortController()
  try {
    const res = await playgroundApi.chat(buildRequest(), nonStreamAbort.signal)
    const data = res.data
    // Extract content from OpenAI response
    const { content, reasoningContent } = extractContent(data.response)
    messages.value.push({ role: 'assistant', content, reasoning_content: reasoningContent })
    const lastIdx = messages.value.length - 1
    messageUsages[lastIdx] = {
      ...data.tokens,
      latency_ms: data.latency_ms,
      provider: data.provider,
      fallback: data.fallback,
    }
  } catch (e) {
    if (isAbortError(e)) {
      // 用户主动停止：不报错，保留已发出的用户消息（与流式中止的语义一致）
      Message.info(t('playground.aborted'))
      return
    }
    // The error body carries `error` as a message string or as
    // {type, message} (guardrail blocks) — prefer the backend message.
    const body = (e as { response?: { data?: Record<string, unknown> } })?.response?.data
    const apiError = body?.error as string | { message?: string } | undefined
    errorMessage.value =
      (typeof apiError === 'string' ? apiError : apiError?.message) || t('playground.chatError')
    // 全链失败时错误体带 fallback（逐行尝试），透出给错误面板。
    // 注意走 setErrorFallback：直接写 readonly ref 会静默失败（面板不显示）。
    setErrorFallback((body?.fallback as PlaygroundFallback | undefined) ?? null)
  } finally {
    sending.value = false
    nonStreamAbort = null
  }
}

// Extract text content and reasoning content from an OpenAI-format response object
function extractContent(response: unknown): { content: string; reasoningContent?: string } {
  if (!response) return { content: '' }
  const resp = response as Record<string, unknown>
  const choices = resp.choices as Array<Record<string, unknown>> | undefined
  if (choices?.[0]?.message) {
    const msg = choices[0].message as Record<string, unknown>
    return {
      content: (msg.content as string) || '',
      reasoningContent: (msg.reasoning_content as string) || undefined,
    }
  }
  return { content: JSON.stringify(response) }
}

function handleStop() {
  abort() // 流式
  nonStreamAbort?.abort() // 非流式等待
}

function handleClear() {
  if (activeTab.value === 'chat') {
    messages.value = []
    errorMessage.value = ''
    Object.keys(messageUsages).forEach((k) => delete messageUsages[Number(k)])
    clearSession()
  } else if (activeTab.value === 'tts') {
    ttsPlaygroundRef.value?.clear()
  } else if (activeTab.value === 'stt') {
    sttPlaygroundRef.value?.clear()
  } else if (activeTab.value === 'video') {
    videoPlaygroundRef.value?.clear()
  } else if (activeTab.value === 'responses') {
    responsesPlaygroundRef.value?.clear()
  }
  // Image playground handles its own clear via ref if needed
}

function handleParamChange(key: string, value: unknown) {
  if (key in params) {
    ;(params as Record<string, unknown>)[key] = value
  }
}

function handleImageParamChange(key: string, value: unknown) {
  if (key in imageParams) {
    ;(imageParams as Record<string, unknown>)[key] = value
  }
}

function handleTtsParamChange(key: string, value: unknown) {
  if (key in ttsParams) {
    ;(ttsParams as Record<string, unknown>)[key] = value
  }
}

function handleSttParamChange(key: string, value: unknown) {
  if (key in sttParams) {
    ;(sttParams as Record<string, unknown>)[key] = value
  }
}

function handleVideoParamChange(key: string, value: unknown) {
  if (key in videoParams) {
    ;(videoParams as Record<string, unknown>)[key] = value
  }
}

function handleRespParamChange(key: string, value: unknown) {
  if (key in respParams) {
    ;(respParams as Record<string, unknown>)[key] = value
  }
}
</script>

<style scoped lang="less">
.playground-page {
  height: calc(100vh - 96px); // navbar (56px) + padding (40px)
  display: flex;
  flex-direction: column;
}

.loading-state {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-state {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text-1);
  margin-top: 8px;
}

.empty-desc {
  font-size: 13px;
  color: var(--color-text-3);
  margin-top: 4px;
}

.playground-layout {
  flex: 1;
  display: flex;
  overflow: hidden;
  background: var(--color-bg-2);
  border-radius: var(--cl-radius-lg);
  border: 1px solid var(--color-border-1);
}

.content-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

// Tab bar
.tab-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  border-bottom: 1px solid var(--color-border-2);
  background: var(--color-bg-2);
  flex-shrink: 0;
}

.tab-bar-left {
  display: flex;
  gap: 0;
}

.tab-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 16px;
  font-size: 13px;
  font-weight: 500;
  color: var(--color-text-3);
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: all 0.2s;
  user-select: none;

  &:hover {
    color: var(--color-text-1);
  }

  &.active {
    color: rgb(var(--cl-primary-6));
    border-bottom-color: rgb(var(--cl-primary-6));
  }
}

.tab-icon {
  font-size: 14px;
}

// Chat area
.chat-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.messages-container {
  flex: 1;
  overflow-y: auto;
  padding: 0 20px;
}

.chat-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--color-text-3);
}

.chat-empty-icon {
  margin-bottom: 12px;
}

.chat-empty-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--color-text-2);
}

.chat-empty-desc {
  font-size: 13px;
  margin-top: 4px;
}

// Image / TTS / STT / Video / Responses areas share the same layout
.image-area,
.tts-area,
.stt-area,
.video-area,
.responses-area {
  flex: 1;
  overflow-y: auto;
  padding: 16px 20px;
  min-height: 0;
}

.error-fallback {
  margin-top: 4px;
}

.context-overflow {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 8px 0 0;
  padding: 6px 12px;
  background: rgb(var(--orange-1));
  color: rgb(var(--orange-6));
  border-radius: var(--cl-radius-md);
  font-size: 12px;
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

  .error-text {
    flex: 1;
  }
}
</style>
