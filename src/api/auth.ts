import { get, post } from './interceptor'
import type { CaptchaChallenge, LoginRequest, LoginResponse, SwitchOrgResponse } from '@/types'

// The issue endpoint returns either `{ trusted: true }` (device cookie valid,
// skip captcha) or a full slider challenge.
export type CaptchaIssueResult = { trusted: true } | CaptchaChallenge

export const authApi = {
  captchaIssue: () => get<CaptchaIssueResult>('/auth/captcha/issue'),
  login: (data: LoginRequest) => post<LoginResponse>('/auth/login', data),
  logout: () => post<void>('/auth/logout'),
  permissions: () =>
    get<{ permissions: string[]; tier: string; setup_needed?: boolean }>('/auth/permissions'),
  switchOrg: (data: { org_id: number }) => post<SwitchOrgResponse>('/auth/switch-org', data),
  // 审计 #24:必须验证当前密码——持有会话不证明知道密码
  changeForcedPassword: (data: {
    current_password: string
    new_password: string
    confirm_password: string
  }) => post<LoginResponse>('/auth/change-forced-password', data),
}
