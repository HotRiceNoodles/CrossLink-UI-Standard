<template>
  <a-modal
    :visible="visible"
    :title="t('auth.members.orphanTitle')"
    :width="600"
    :mask-closable="false"
    unmount-on-close
    :footer="false"
    @cancel="$emit('update:visible', false)"
  >
    <a-spin :loading="loading" style="width: 100%">
      <a-space direction="vertical" fill style="width: 100%" :size="12">
        <a-alert type="info">{{ t('auth.members.orphanTip') }}</a-alert>

        <!-- 报告阶段 -->
        <template v-if="report && !report.applied">
          <a-alert v-if="!report.user_count" type="success">
            {{ t('auth.members.orphanNone') }}
          </a-alert>
          <template v-else>
            <div class="orphan-summary">
              {{ t('auth.members.orphanSummary', [report.user_count, report.active_key_count]) }}
            </div>
            <a-table :data="report.users" :pagination="false" row-key="user_id" size="small">
              <template #columns>
                <a-table-column :title="t('profile.displayName')" :width="160">
                  <template #cell="{ record }">
                    {{ record.display_name || record.username }}
                  </template>
                </a-table-column>
                <a-table-column :title="t('login.username')" data-index="username" :width="140" />
                <a-table-column :title="t('common.status')" :width="110" align="center">
                  <template #cell="{ record }">
                    <a-tag :color="record.deleted ? 'red' : 'gray'" size="small">
                      {{ record.deleted ? t('auth.members.orphanDeleted') : t('common.disabled') }}
                    </a-tag>
                  </template>
                </a-table-column>
                <a-table-column
                  :title="t('auth.members.orphanKeys')"
                  data-index="active_keys"
                  :width="90"
                  align="right"
                />
              </template>
            </a-table>
            <a-space>
              <a-popconfirm
                :content="t('auth.members.orphanApplyTip', [report.active_key_count])"
                type="warning"
                @ok="apply"
              >
                <a-button type="primary" status="danger" :loading="applying">
                  {{ t('auth.members.orphanApply', [report.active_key_count]) }}
                </a-button>
              </a-popconfirm>
            </a-space>
          </template>
        </template>

        <!-- 执行结果 -->
        <template v-else-if="report?.applied">
          <a-alert type="success">
            {{
              t('auth.members.orphanDone', [
                report.revoked_key_ids?.length ?? report.active_key_count,
              ])
            }}
          </a-alert>
          <div v-if="report.failures?.length" class="orphan-failures">
            {{ t('auth.members.orphanFailures') }}:
            <div v-for="f in report.failures" :key="f.user_id" class="mono">
              {{ f.username }} — {{ f.error }}
            </div>
          </div>
          <a-button @click="load">{{ t('common.refresh') }}</a-button>
        </template>
      </a-space>
    </a-spin>
  </a-modal>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Message } from '@arco-design/web-vue'
import { authUserApi } from '@/api/rbac'

const props = defineProps<{ visible: boolean }>()
defineEmits<{ 'update:visible': [value: boolean] }>()

const { t } = useI18n()

// 两阶段契约:不带 apply=只盘点;apply=true 才执行停用(逐用户独立处理)
type OrphanReport = Awaited<ReturnType<typeof authUserApi.revokeOrphanedKeys>>['data']

const report = ref<OrphanReport | null>(null)
const loading = ref(false)
const applying = ref(false)

async function load() {
  loading.value = true
  report.value = null
  try {
    const res = await authUserApi.revokeOrphanedKeys(false)
    report.value = res.data
  } catch (err: unknown) {
    const e = err as { response?: { data?: { error?: string } } }
    Message.error(e.response?.data?.error || t('common.operationFail'))
  } finally {
    loading.value = false
  }
}

async function apply() {
  applying.value = true
  try {
    const res = await authUserApi.revokeOrphanedKeys(true)
    report.value = res.data
  } catch (err: unknown) {
    const e = err as { response?: { data?: { error?: string } } }
    Message.error(e.response?.data?.error || t('common.operationFail'))
  } finally {
    applying.value = false
  }
}

watch(
  () => props.visible,
  (v) => {
    if (v) load()
  },
)
</script>

<style scoped lang="less">
.orphan-summary {
  font-size: 14px;
  font-weight: 600;
}

.orphan-failures {
  font-size: 12px;
  color: var(--color-text-3);

  .mono {
    font-family: var(--cl-font-mono);
  }
}
</style>
