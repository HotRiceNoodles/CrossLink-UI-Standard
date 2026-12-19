import { get, post, handleUnauthorized } from './interceptor'
import { getToken } from '@/utils/auth'
import type {
  PlaygroundRequest,
  PlaygroundResponse,
  PlaygroundImageRequest,
  PlaygroundImageResponse,
  PlaygroundTTSRequest,
  PlaygroundTTSResponse,
  PlaygroundSTTOptions,
  PlaygroundSTTResponse,
  PlaygroundVideoRequest,
  PlaygroundVideoTask,
  PlaygroundResponsesRequest,
  PlaygroundResponsesLike,
} from '@/types'

export const playgroundApi = {
  /** Non-streaming chat completion. Optional signal lets the caller cancel. */
  chat: (data: PlaygroundRequest, signal?: AbortSignal) =>
    post<PlaygroundResponse>('/playground/chat', { ...data, stream: false }, { signal }),

  /** Streaming chat completion — returns raw fetch Response for SSE parsing */
  stream: async (data: PlaygroundRequest, signal: AbortSignal): Promise<Response> => {
    const token = getToken()
    return fetch('/admin/api/playground/stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ ...data, stream: true }),
      signal,
    })
  },

  /** Image generation */
  imageGenerate: (data: PlaygroundImageRequest) =>
    post<PlaygroundImageResponse>('/playground/image', data),

  /** Text-to-speech */
  tts: (data: PlaygroundTTSRequest) => post<PlaygroundTTSResponse>('/playground/tts', data),

  /** Speech-to-text — multipart form (file + model + optional language hint).
   *  translate=true hits /playground/translate (English output) instead. */
  transcribe: (file: File, model: string, opts: PlaygroundSTTOptions = {}) => {
    const form = new FormData()
    form.append('file', file)
    form.append('model', model)
    if (opts.language) form.append('language', opts.language)
    return post<PlaygroundSTTResponse>(
      opts.translate ? '/playground/translate' : '/playground/transcribe',
      form,
    )
  },

  /** Video generation — async task; poll videoStatus until terminal */
  videoCreate: (data: PlaygroundVideoRequest) =>
    post<PlaygroundVideoTask>('/playground/video', data),

  videoStatus: (taskId: string) =>
    get<PlaygroundVideoTask>(`/playground/video/${encodeURIComponent(taskId)}`),

  /**
   * OpenAI Responses API. NOTE: the non-stream response is the upstream body
   * verbatim — no {data:...} envelope — so callers receive it as-is.
   */
  responsesNonStream: (data: PlaygroundResponsesRequest) =>
    post<PlaygroundResponsesLike>('/playground/responses', { ...data, stream: false }),

  /** Responses streaming — raw fetch for SSE parsing (same pattern as stream) */
  responsesStream: async (
    data: PlaygroundResponsesRequest,
    signal: AbortSignal,
  ): Promise<Response> => {
    const token = getToken()
    return fetch('/admin/api/playground/responses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ ...data, stream: true }),
      signal,
    })
  },

  /** Extract a human-readable message from a failed Response (envelope or raw) */
  responseErrorMessage: async (response: Response): Promise<string> => {
    if (response.status === 401) handleUnauthorized()
    const body = await response.json().catch(() => null)
    const err = body?.error
    return typeof err === 'string' ? err : err?.message || err?.type || `HTTP ${response.status}`
  },
}
