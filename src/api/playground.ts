import { post } from './interceptor'
import { getToken } from '@/utils/auth'
import type {
  PlaygroundRequest,
  PlaygroundResponse,
  PlaygroundImageRequest,
  PlaygroundImageResponse,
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
}
