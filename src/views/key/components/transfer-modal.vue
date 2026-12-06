<template>
  <a-modal
    :visible="visible"
    :title="t('key.transferTitle', [keyIds.length])"
    :width="520"
    :mask-closable="false"
    unmount-on-close
    :ok-loading="transferring"
    @cancel="$emit('update:visible', false)"
    @ok="submit"
  >
    <a-space direction="vertical" fill style="width: 100%" :size="12">
      <a-alert type="warning">{{ t('key.transferTip') }}</a-alert>

      <a-form-item :label="t('key.transferTarget')" required>
        <!-- 有用户列表权限时下拉选择;否则(社区版/无权限)回落手输用户 ID -->
        <a-select
          v-if="userOptions.length"
          v-model="targetUserId"
          :placeholder="t('key.transferTargetPh')"
          allow-search
          allow-clear
        >
          <a-option
            v-for="u in userOptions"
            :key="u.id"
            :value="u.id"
            :label="`${u.display_name || u.username} (${u.username})`"
          />
        </a-select>
        <a-input-number
          v-else
          v-model="targetUserId"
          :placeholder="t('key.transferTargetIdPh')"
          :min="1"
          hide-button
          style="width: 100%"
        />
      </a-form-item>

      <a-form-item :label="t('key.transferTeam')">
        <a-select
          v-model="targetTeamId"
          :placeholder="t('common.unlimited')"
          allow-clear
          allow-search
        >
          <a-option v-for="tm in teamOptions" :key="tm.id" :value="tm.id" :label="tm.name" />
        </a-select>
        <template #extra>{{ t('key.transferTeamTip') }}</template>
      </a-form-item>
    </a-space>
  </a-modal>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Message } from '@arco-design/web-vue'
import { keyApi } from '@/api/key'
import { authUserApi, teamApi } from '@/api/rbac'
import type { AuthUser, Team } from '@/types'

const props = defineProps<{
  visible: boolean
  keyIds: number[]
}>()
const emit = defineEmits<{
  'update:visible': [value: boolean]
  transferred: []
}>()

const { t } = useI18n()

const targetUserId = ref<number>()
const targetTeamId = ref<number>()
const userOptions = ref<AuthUser[]>([])
const teamOptions = ref<Team[]>([])
const transferring = ref(false)

watch(
  () => props.visible,
  (v) => {
    if (!v) return
    targetUserId.value = undefined
    targetTeamId.value = undefined
    loadOptions()
  },
)

async function loadOptions() {
  // 用户列表为 enterprise/overlay 端点;失败时回落手输 ID(后端按 ID 校验同组织)
  try {
    const res = await authUserApi.list()
    userOptions.value = (res.data ?? []).filter((u) => u.status === 1)
  } catch {
    userOptions.value = []
  }
  try {
    const res = await teamApi.list()
    teamOptions.value = res.data ?? []
  } catch {
    teamOptions.value = []
  }
}

async function submit() {
  if (!targetUserId.value) {
    Message.warning(t('key.transferTargetPh'))
    return
  }
  transferring.value = true
  try {
    const res = await keyApi.transfer({
      key_ids: props.keyIds,
      target_user_id: targetUserId.value,
      target_team_id: targetTeamId.value ?? undefined,
    })
    Message.success(t('key.transferSuccess', [res.data?.transferred ?? 0]))
    emit('transferred')
  } catch (err: unknown) {
    const e = err as { response?: { data?: { error?: string; error_code?: string } } }
    Message.error(e.response?.data?.error || t('common.operationFail'))
  } finally {
    transferring.value = false
  }
}
</script>
