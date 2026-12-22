import { ref } from 'vue'
import { systemConfigApi } from '@/api/system-config'

// 平台结算币种（单币种设计：system_settings.billing_currency，首装一次写入、之后锁定）。
// 模块级共享：供应商页、模型表单、批量同步弹窗读同一份，并发调用只发一次请求。
const platformCurrency = ref('')
let pending: Promise<void> | null = null

function loadPlatformCurrency(): Promise<void> {
  if (!pending) {
    pending = systemConfigApi
      .get()
      .then((res) => {
        const v = res.data.settings?.billing_currency
        platformCurrency.value = typeof v === 'string' ? v : ''
      })
      .catch(() => {
        // 失败按未知币种处理：getCurrencySymbol 回落到默认符号
        platformCurrency.value = ''
      })
      .finally(() => {
        // 结束后清掉句柄：下次调用会重新拉取（失败可重试，币种也不会过期）
        pending = null
      })
  }
  return pending
}

/** 部署唯一的结算币种代码（如 'CNY'）；'' = 尚未加载或加载失败。 */
export function usePlatformCurrency() {
  loadPlatformCurrency()
  return { platformCurrency, loadPlatformCurrency }
}
