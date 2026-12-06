import { get, post, put, del } from './interceptor'
import type {
  APIKey,
  KeyCreateRequest,
  KeyCreateResponse,
  KeyImportRequest,
  KeyImportResponse,
  KeyTransferRequest,
} from '@/types'

export const keyApi = {
  list: () => get<APIKey[]>('/keys'),
  create: (data: KeyCreateRequest) => post<KeyCreateResponse>('/keys', data),
  import: (data: KeyImportRequest) => post<KeyImportResponse>('/keys/import', data),
  update: (id: number, data: Partial<KeyCreateRequest & { status?: number }>) =>
    put<void>(`/keys/${id}`, data),
  delete: (id: number) => del<void>(`/keys/${id}`),
  regenerate: (id: number) => post<KeyCreateResponse>(`/keys/${id}/regenerate`),

  // 转移所有权:目标须为同组织活跃用户;可选同时换团队(≤200 个 key)
  transfer: (data: KeyTransferRequest) =>
    post<{ transferred: number; key_ids: number[]; target_username: string }>(
      '/keys/transfer',
      data,
    ),
}
