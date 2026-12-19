import { watch, type Ref } from 'vue'
import type { PlaygroundMessage, PlaygroundUsage } from '@/types'

// Chat 会话持久化（localStorage，best-effort）：
// - 持久化消息/逐条用量/聊天参数/流式开关/模型选择，刷新不丢；
// - 图片批次不持久化——b64 大图会撑爆 5MB 配额，留在会话内存里；
// - 隐私模式/配额溢出等一切存储异常都静默降级（功能不受影响）。
const STORAGE_KEY = 'playground-session-v1'
const PERSIST_DEBOUNCE_MS = 500
const MAX_PERSISTED_MESSAGES = 100 // 与后端 bindPlaygroundRequest 的上限一致

interface PersistedChatParams {
  systemPrompt: string
  temperature: number
  topP: number
  maxTokens: number
}

interface PlaygroundSessionSnapshot {
  messages: PlaygroundMessage[]
  /** JSON 序列化后键为字符串，恢复时再转回数字索引 */
  usages: Record<string, PlaygroundUsage>
  params: PersistedChatParams
  useStreaming: boolean
  selectedModel: string
}

export function usePlaygroundPersistence(session: {
  messages: Ref<PlaygroundMessage[]>
  usages: Record<number, PlaygroundUsage>
  params: PersistedChatParams
  useStreaming: Ref<boolean>
  selectedModel: Ref<string>
}) {
  let timer: ReturnType<typeof setTimeout> | null = null

  function persist() {
    try {
      // 空会话（无消息且无系统提示词）直接清键，而不是写入空快照
      if (session.messages.value.length === 0 && !session.params.systemPrompt) {
        localStorage.removeItem(STORAGE_KEY)
        return
      }
      const usages: Record<string, PlaygroundUsage> = {}
      for (const [k, v] of Object.entries(session.usages)) {
        usages[String(k)] = v
      }
      const snapshot: PlaygroundSessionSnapshot = {
        messages: session.messages.value.slice(-MAX_PERSISTED_MESSAGES),
        usages,
        params: { ...session.params },
        useStreaming: session.useStreaming.value,
        selectedModel: session.selectedModel.value,
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
    } catch {
      // 配额溢出 / 隐私模式 —— 持久化是尽力而为，不干扰主流程
    }
  }

  function schedule() {
    if (timer) clearTimeout(timer)
    timer = setTimeout(persist, PERSIST_DEBOUNCE_MS)
  }

  // 深度监听：流式期间的消息内容、逐条用量、参数都会触发（去抖后落盘）
  watch(
    [
      session.messages,
      session.usages,
      () => session.params,
      session.useStreaming,
      session.selectedModel,
    ],
    schedule,
    { deep: true },
  )

  /** 恢复上次会话。返回是否恢复了消息（参数/模型选择总尽力恢复）。 */
  function restore(): boolean {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return false
      const data = JSON.parse(raw) as Partial<PlaygroundSessionSnapshot>
      let restoredMessages = false

      if (Array.isArray(data.messages) && data.messages.length > 0) {
        const msgs = data.messages
          .slice(-MAX_PERSISTED_MESSAGES)
          .filter(
            (m): m is PlaygroundMessage =>
              !!m &&
              (m.role === 'user' || m.role === 'assistant' || m.role === 'system') &&
              typeof m.content === 'string',
          )
        if (msgs.length > 0) {
          session.messages.value = msgs
          restoredMessages = true

          // 用量按索引恢复，越界/畸形条目丢弃（键经 JSON 变成了字符串）
          const count = msgs.length
          for (const [k, v] of Object.entries(data.usages || {})) {
            const idx = Number(k)
            if (
              Number.isInteger(idx) &&
              idx >= 0 &&
              idx < count &&
              v &&
              typeof v.input === 'number'
            ) {
              session.usages[idx] = v
            }
          }
        }
      }

      const p = data.params
      if (p) {
        if (typeof p.systemPrompt === 'string') session.params.systemPrompt = p.systemPrompt
        if (typeof p.temperature === 'number') session.params.temperature = p.temperature
        if (typeof p.topP === 'number') session.params.topP = p.topP
        if (typeof p.maxTokens === 'number') session.params.maxTokens = p.maxTokens
      }
      if (typeof data.useStreaming === 'boolean') session.useStreaming.value = data.useStreaming
      if (typeof data.selectedModel === 'string' && data.selectedModel) {
        session.selectedModel.value = data.selectedModel
      }
      return restoredMessages
    } catch {
      return false
    }
  }

  /** 清除持久化会话（页面「清除对话」时调用）。 */
  function clear() {
    if (timer) clearTimeout(timer)
    timer = null
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      // ignore
    }
  }

  return { restore, clear }
}
