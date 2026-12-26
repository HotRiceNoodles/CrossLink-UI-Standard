import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import ArcoVue from '@arco-design/web-vue'
import i18n from '@/locale'
import StatusCard from '../status-card.vue'
import type { LicenseStatus } from '@/types'

// verify_note 是后端对「许可证令牌为什么会被拒绝」的解释（没配公钥的 auto 模式、配置错误等）。
// 真正的社区版构建没有导入许可证的入口，也没有加载过许可证，不存在会被拒绝的令牌，
// 这条提示对它只是噪音。节点身份错误（identity_error）与此无关，照常显示。

const KEYLESS_NOTE =
  'auto mode has no trusted public keys (CL_LICENSE_VERIFY_KEYS / license.verify_keys) — ' +
  'licensed tokens are REJECTED and the node runs as Community until keys are configured'

function status(overrides: Partial<LicenseStatus> = {}): LicenseStatus {
  return {
    tier: 'community',
    edition: 'Community',
    is_valid: false,
    // 真正的社区版构建不返回指纹
    fingerprint: '',
    crypto_mode: 'standard',
    license_management: false,
    license_id: null,
    expires_at: null,
    max_nodes: null,
    verify_mode: 'enforce',
    verify_configured: 'auto',
    verify_note: KEYLESS_NOTE,
    ...overrides,
  }
}

function mountCard(license: LicenseStatus | null) {
  return mount(StatusCard, { props: { license }, global: { plugins: [i18n, ArcoVue] } })
}

const text = (wrapper: ReturnType<typeof mountCard>) => wrapper.text()

describe('status-card 的验证提示', () => {
  it('社区版、没有加载许可证：不显示 verify_note', () => {
    const wrapper = mountCard(status())
    expect(text(wrapper)).not.toContain('trusted public keys')
    wrapper.unmount()
  })

  it('社区版没有其它问题时，整个警告框都不渲染', () => {
    const wrapper = mountCard(status({ verify_note: undefined }))
    expect(wrapper.find('.verify-issue').exists()).toBe(false)
    wrapper.unmount()
  })

  it('社区版同时有节点身份错误：错误照常显示，verify_note 仍然不显示', () => {
    const wrapper = mountCard(status({ identity_error: 'node-id file is unwritable' }))
    expect(text(wrapper)).toContain('node-id file is unwritable')
    expect(text(wrapper)).not.toContain('trusted public keys')
    wrapper.unmount()
  })

  it('能加载许可证的构建（有指纹）还没激活：保留提示，导入许可证会被拒绝正是它要说的', () => {
    const wrapper = mountCard(status({ fingerprint: 'ab12cd34' }))
    expect(text(wrapper)).toContain('trusted public keys')
    wrapper.unmount()
  })

  it('已加载许可证的部署：提示照常显示', () => {
    const wrapper = mountCard(
      status({
        tier: 'pro',
        edition: 'Pro',
        is_valid: true,
        fingerprint: 'ab12cd34',
        license_id: 'lic-1',
      }),
    )
    expect(text(wrapper)).toContain('trusted public keys')
    wrapper.unmount()
  })
})
