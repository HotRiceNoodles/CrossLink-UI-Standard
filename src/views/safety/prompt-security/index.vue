<template>
  <div class="prompt-security-page">
    <a-card class="general-card">
      <template #title>
        <div class="page-head">
          <span class="page-title">{{ t('promptSecurity.title') }}</span>
          <span class="page-subtitle">{{ t('promptSecurity.subtitle') }}</span>
        </div>
      </template>

      <a-tabs v-model:active-key="activeTab" type="rounded" @change="onTabChange">
        <!-- ===== 安全档案 ===== -->
        <a-tab-pane key="profiles" :title="t('promptSecurity.tabProfiles')">
          <a-space style="margin-bottom: 12px">
            <a-button v-if="canEdit" type="primary" @click="openProfileForm(null)">
              <template #icon><icon-plus /></template>
              {{ t('promptSecurity.newProfile') }}
            </a-button>
            <a-button size="small" @click="fetchProfiles">
              <template #icon><icon-refresh /></template>
              {{ t('common.refresh') }}
            </a-button>
          </a-space>

          <a-alert v-if="orgError" type="warning" style="margin-bottom: 12px">
            {{ t('promptSecurity.orgRequired') }}
          </a-alert>

          <a-table
            :data="profiles"
            :loading="profilesLoading"
            :pagination="false"
            row-key="id"
            size="small"
          >
            <template #columns>
              <a-table-column :title="t('promptSecurity.profileName')" :width="160">
                <template #cell="{ record }">
                  <span style="font-weight: 600">{{ record.name }}</span>
                </template>
              </a-table-column>
              <a-table-column :title="t('promptSecurity.profilePurpose')" ellipsis tooltip>
                <template #cell="{ record }">{{ record.purpose }}</template>
              </a-table-column>
              <a-table-column :title="t('promptSecurity.revision')" :width="90" align="center">
                <template #cell="{ record }">
                  <a-tag size="small">r{{ record.revision }}</a-tag>
                </template>
              </a-table-column>
              <a-table-column :title="t('promptSecurity.published')" :width="110" align="center">
                <template #cell="{ record }">
                  <a-tag v-if="record.published > 0" color="green" size="small">
                    v{{ record.published }}
                  </a-tag>
                  <a-tag v-else color="gray" size="small">
                    {{ t('promptSecurity.draftOnly') }}
                  </a-tag>
                </template>
              </a-table-column>
              <a-table-column :title="t('promptSecurity.boundKeys')" :width="90" align="right">
                <template #cell="{ record }">{{ record.bound_key_count }}</template>
              </a-table-column>
              <a-table-column :title="t('promptSecurity.updatedAt')" :width="150">
                <template #cell="{ record }">
                  {{ record.updated_at ? formatTime(record.updated_at) : '-' }}
                </template>
              </a-table-column>
              <a-table-column
                v-if="canEdit"
                :title="t('common.actions')"
                :width="230"
                fixed="right"
              >
                <template #cell="{ record }">
                  <a-space :size="4">
                    <a-button type="text" size="small" @click="openProfileForm(record)">
                      {{ t('common.edit') }}
                    </a-button>
                    <a-popconfirm
                      :content="t('promptSecurity.publishTip', [record.revision])"
                      type="warning"
                      @ok="publishProfile(record)"
                    >
                      <a-button type="text" size="small">
                        {{ t('promptSecurity.publish') }}
                      </a-button>
                    </a-popconfirm>
                    <a-button type="text" size="small" @click="openHistory(record)">
                      {{ t('promptSecurity.history') }}
                    </a-button>
                    <a-popconfirm
                      :content="t('promptSecurity.deleteTip')"
                      type="warning"
                      @ok="deleteProfile(record)"
                    >
                      <a-button type="text" size="small" status="danger">
                        {{ t('common.delete') }}
                      </a-button>
                    </a-popconfirm>
                  </a-space>
                </template>
              </a-table-column>
            </template>
          </a-table>
        </a-tab-pane>

        <!-- ===== Key 绑定 ===== -->
        <a-tab-pane key="bindings" :title="t('promptSecurity.tabBindings')">
          <a-alert type="info" style="margin-bottom: 12px">
            {{ t('promptSecurity.bindingsTip') }}
          </a-alert>
          <div class="bind-toolbar">
            <a-select
              v-model="bindProfileId"
              :placeholder="t('promptSecurity.pickProfile')"
              allow-clear
              style="width: 280px"
            >
              <!-- 0 = 解绑 -->
              <a-option :value="0" :label="t('promptSecurity.unbind')" />
              <a-option
                v-for="p in publishedProfiles"
                :key="p.id"
                :value="p.id"
                :label="`${p.name} (v${p.published})`"
              />
            </a-select>
            <a-button
              type="primary"
              :disabled="bindProfileId == null || !selectedKeyIds.length"
              :loading="binding"
              @click="applyBinding"
            >
              {{ t('promptSecurity.applyBinding', [selectedKeyIds.length]) }}
            </a-button>
          </div>

          <a-table
            v-model:selected-keys="selectedKeyIds"
            :data="keys"
            :loading="keysLoading"
            :pagination="false"
            row-key="id"
            size="small"
            :row-selection="{ type: 'checkbox', showCheckedAll: true }"
          >
            <template #columns>
              <a-table-column :title="t('promptSecurity.keyName')" :width="200">
                <template #cell="{ record }">
                  {{ record.name }}
                  <span class="mono muted">{{ record.key_prefix }}…</span>
                </template>
              </a-table-column>
              <a-table-column :title="t('promptSecurity.boundProfile')">
                <template #cell="{ record }">
                  <a-tag v-if="profileNameOf(record.profile_id)" color="arcoblue" size="small">
                    {{ profileNameOf(record.profile_id) }}
                  </a-tag>
                  <span v-else class="muted">-</span>
                </template>
              </a-table-column>
            </template>
          </a-table>
        </a-tab-pane>

        <!-- ===== 审核服务 ===== -->
        <a-tab-pane key="reviews" :title="t('promptSecurity.tabReviews')">
          <a-space style="margin-bottom: 12px">
            <a-button v-if="canEdit" type="primary" @click="reviewModalVisible = true">
              <template #icon><icon-plus /></template>
              {{ t('promptSecurity.connectReview') }}
            </a-button>
            <a-button size="small" @click="fetchReviews">
              <template #icon><icon-refresh /></template>
              {{ t('common.refresh') }}
            </a-button>
          </a-space>

          <a-table
            :data="reviews"
            :loading="reviewsLoading"
            :pagination="false"
            row-key="id"
            size="small"
          >
            <template #columns>
              <a-table-column :title="t('promptSecurity.reviewName')" :width="160">
                <template #cell="{ record }">
                  <span style="font-weight: 600">{{ record.name }}</span>
                </template>
              </a-table-column>
              <a-table-column :title="t('promptSecurity.reviewKind')" :width="90" align="center">
                <template #cell="{ record }">
                  <a-tag :color="record.kind === 'local' ? 'cyan' : 'purple'" size="small">
                    {{
                      record.kind === 'local'
                        ? t('promptSecurity.kindLocal')
                        : t('promptSecurity.kindRemote')
                    }}
                  </a-tag>
                </template>
              </a-table-column>
              <a-table-column
                :title="t('promptSecurity.reviewModel')"
                :width="220"
                ellipsis
                tooltip
              >
                <template #cell="{ record }">
                  <span v-if="catalogLabelOf(record.provider_model_id)" class="mono">
                    {{ catalogLabelOf(record.provider_model_id) }}
                  </span>
                  <span v-else class="mono">{{ record.endpoint || '-' }}</span>
                </template>
              </a-table-column>
              <a-table-column
                :title="t('promptSecurity.reviewThreshold')"
                :width="90"
                align="right"
              >
                <template #cell="{ record }">{{ record.threshold || '-' }}</template>
              </a-table-column>
              <a-table-column :title="t('promptSecurity.reviewTimeout')" :width="90" align="right">
                <template #cell="{ record }">{{ record.timeout_ms }}ms</template>
              </a-table-column>
              <a-table-column :title="t('promptSecurity.reviewHealth')" :width="150" align="center">
                <template #cell="{ record }">
                  <a-tag :color="healthColorOf(record.id)" size="small">
                    {{ healthOf(record.id) || t('promptSecurity.checkHealth') }}
                  </a-tag>
                </template>
              </a-table-column>
              <a-table-column :title="t('common.actions')" :width="110" fixed="right">
                <template #cell="{ record }">
                  <a-button
                    type="text"
                    size="small"
                    :loading="healthCheckingId === record.id"
                    @click="checkHealth(record)"
                  >
                    {{ t('promptSecurity.checkHealth') }}
                  </a-button>
                </template>
              </a-table-column>
            </template>
          </a-table>
        </a-tab-pane>
      </a-tabs>
    </a-card>

    <!-- 档案表单抽屉 -->
    <a-drawer
      :visible="formVisible"
      :width="520"
      :title="editingProfile ? t('promptSecurity.editProfile') : t('promptSecurity.newProfile')"
      :mask-closable="false"
      unmount-on-close
      :ok-loading="saving"
      @cancel="formVisible = false"
      @ok="saveProfile"
    >
      <a-form :model="profileForm" layout="vertical">
        <a-form-item :label="t('promptSecurity.profileName')" required>
          <a-input v-model="profileForm.name" :max-length="128" />
        </a-form-item>
        <a-form-item :label="t('promptSecurity.profilePurpose')" required>
          <a-textarea
            v-model="profileForm.purpose"
            :auto-size="{ minRows: 3, maxRows: 8 }"
            :max-length="4000"
          />
          <template #extra>{{ t('promptSecurity.purposeTip') }}</template>
        </a-form-item>
        <a-form-item :label="t('promptSecurity.allowedTasks')">
          <a-textarea
            v-model="profileForm.allowed_tasks"
            :auto-size="{ minRows: 2, maxRows: 6 }"
            :max-length="4000"
          />
        </a-form-item>
        <a-form-item :label="t('promptSecurity.forbidden')">
          <a-textarea
            v-model="profileForm.forbidden"
            :auto-size="{ minRows: 2, maxRows: 6 }"
            :max-length="4000"
          />
        </a-form-item>
        <a-form-item :label="t('promptSecurity.dataBoundary')">
          <a-textarea
            v-model="profileForm.data_boundary"
            :auto-size="{ minRows: 2, maxRows: 6 }"
            :max-length="4000"
          />
        </a-form-item>
      </a-form>
    </a-drawer>

    <!-- 版本历史抽屉 -->
    <a-drawer
      :visible="historyVisible"
      :width="560"
      :title="t('promptSecurity.historyTitle', [historyProfile?.name ?? ''])"
      :footer="false"
      unmount-on-close
      @cancel="historyVisible = false"
    >
      <a-table
        :data="versions"
        :loading="versionsLoading"
        :pagination="false"
        row-key="version"
        size="small"
      >
        <template #columns>
          <a-table-column :title="t('promptSecurity.versionCol')" :width="80" align="center">
            <template #cell="{ record }">v{{ record.version }}</template>
          </a-table-column>
          <a-table-column :title="t('promptSecurity.actorCol')" :width="120">
            <template #cell="{ record }">{{ record.actor || '-' }}</template>
          </a-table-column>
          <a-table-column :title="t('promptSecurity.updatedAt')" :width="150">
            <template #cell="{ record }">{{ formatTime(record.created_at) }}</template>
          </a-table-column>
          <a-table-column :title="t('promptSecurity.profilePurpose')" ellipsis tooltip>
            <template #cell="{ record }">{{ record.purpose }}</template>
          </a-table-column>
        </template>
      </a-table>
    </a-drawer>

    <!-- 接入审核服务弹窗 -->
    <a-modal
      v-model:visible="reviewModalVisible"
      :title="t('promptSecurity.connectReview')"
      :width="560"
      :mask-closable="false"
      :ok-loading="connecting"
      @ok="connectReview"
      @cancel="reviewModalVisible = false"
    >
      <a-form :model="reviewForm" layout="vertical">
        <a-form-item :label="t('promptSecurity.reviewName')" required>
          <a-input v-model="reviewForm.name" :max-length="128" />
        </a-form-item>
        <a-form-item :label="t('promptSecurity.reviewKind')">
          <a-radio-group v-model="reviewForm.kind">
            <a-radio value="local">{{ t('promptSecurity.kindLocal') }}</a-radio>
            <a-radio value="remote">{{ t('promptSecurity.kindRemote') }}</a-radio>
          </a-radio-group>
        </a-form-item>
        <a-form-item
          v-if="reviewForm.kind === 'local'"
          :label="t('promptSecurity.reviewModel')"
          required
        >
          <a-select
            v-model="reviewForm.provider_model_id"
            :placeholder="t('promptSecurity.pickModel')"
            allow-search
            allow-clear
          >
            <a-option
              v-for="m in catalog"
              :key="m.id"
              :value="m.id"
              :label="`${m.provider} / ${m.model}`"
            />
          </a-select>
          <template #extra>{{ t('promptSecurity.kindLocalTip') }}</template>
        </a-form-item>
        <template v-else>
          <a-form-item :label="t('promptSecurity.endpoint')" required>
            <a-input v-model="reviewForm.endpoint" placeholder="https://…" :max-length="1024" />
          </a-form-item>
          <a-form-item :label="t('promptSecurity.token')">
            <a-input-password v-model="reviewForm.token" :max-length="8192" />
          </a-form-item>
        </template>
        <a-grid :cols="24" :col-gap="12">
          <a-grid-item :span="12">
            <a-form-item :label="t('promptSecurity.modelVersion')">
              <a-input v-model="reviewForm.model_version" :max-length="128" />
            </a-form-item>
          </a-grid-item>
          <a-grid-item :span="6">
            <a-form-item :label="t('promptSecurity.reviewThreshold')">
              <a-input-number
                v-model="reviewForm.threshold"
                :min="0"
                :max="1"
                :step="0.05"
                style="width: 100%"
              />
            </a-form-item>
          </a-grid-item>
          <a-grid-item :span="6">
            <a-form-item :label="t('promptSecurity.reviewTimeout')">
              <a-input-number
                v-model="reviewForm.timeout_ms"
                :min="100"
                :max="30000"
                :step="100"
                style="width: 100%"
              />
            </a-form-item>
          </a-grid-item>
        </a-grid>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Message } from '@arco-design/web-vue'
import { promptSecurityApi } from '@/api/prompt-security'
import { useUserStore } from '@/store'
import { useLoading } from '@/hooks/loading'
import { formatTime } from '@/utils/format'
import type {
  ProfileContent,
  PromptSecurityKeyRow,
  ReviewCatalogEntry,
  ReviewHealth,
  ReviewService,
  SecurityProfileRow,
  SecurityProfileVersion,
} from '@/types'

const { t } = useI18n()
const userStore = useUserStore()
const canEdit = computed(() => userStore.hasPermission('guardrail:update'))

const activeTab = ref('profiles')
const orgError = ref(false)

// 后端对无组织上下文直接 403——统一按「需选择组织」提示,不逐条弹错
function isOrgError(err: unknown): boolean {
  return (
    (err as { response?: { status?: number; data?: { error?: string } } })?.response?.status === 403
  )
}

// ---- 档案 ----
const profiles = ref<SecurityProfileRow[]>([])
const { loading: profilesLoading, setLoading: setProfilesLoading } = useLoading()

async function fetchProfiles() {
  setProfilesLoading(true)
  orgError.value = false
  try {
    const res = await promptSecurityApi.profiles()
    profiles.value = res.data ?? []
  } catch (err) {
    orgError.value = isOrgError(err)
    if (!orgError.value) Message.error(t('common.operationFail'))
    profiles.value = []
  } finally {
    setProfilesLoading(false)
  }
}

const publishedProfiles = computed(() => profiles.value.filter((p) => p.published > 0))

function profileNameOf(id: number | null): string {
  if (!id) return ''
  return profiles.value.find((p) => p.id === id)?.name ?? `${id}`
}

// 档案表单
const formVisible = ref(false)
const saving = ref(false)
const editingProfile = ref<SecurityProfileRow | null>(null)
const profileForm = reactive<ProfileContent>({
  name: '',
  purpose: '',
  allowed_tasks: '',
  forbidden: '',
  data_boundary: '',
})

function openProfileForm(record: SecurityProfileRow | null) {
  editingProfile.value = record
  Object.assign(profileForm, {
    name: record?.name ?? '',
    purpose: record?.purpose ?? '',
    allowed_tasks: record?.allowed_tasks ?? '',
    forbidden: record?.forbidden ?? '',
    data_boundary: record?.data_boundary ?? '',
  })
  formVisible.value = true
}

async function saveProfile() {
  if (!profileForm.name.trim() || !profileForm.purpose.trim()) {
    Message.warning(t('promptSecurity.namePurposeRequired'))
    return
  }
  saving.value = true
  try {
    if (editingProfile.value) {
      await promptSecurityApi.updateProfile(
        editingProfile.value.id,
        profileForm,
        editingProfile.value.revision,
      )
    } else {
      await promptSecurityApi.createProfile(profileForm)
    }
    Message.success(t('common.updateSuccess'))
    formVisible.value = false
    await fetchProfiles()
  } catch (err: unknown) {
    if ((err as { response?: { status?: number } })?.response?.status === 409) {
      Message.error(t('promptSecurity.revisionConflict'))
      await fetchProfiles()
    } else {
      Message.error(t('common.operationFail'))
    }
  } finally {
    saving.value = false
  }
}

async function publishProfile(record: SecurityProfileRow) {
  try {
    await promptSecurityApi.publishProfile(record.id, record.revision)
    Message.success(t('promptSecurity.publishSuccess'))
    await fetchProfiles()
  } catch (err: unknown) {
    if ((err as { response?: { status?: number } })?.response?.status === 409) {
      Message.error(t('promptSecurity.revisionConflict'))
      await fetchProfiles()
    } else {
      Message.error(t('common.operationFail'))
    }
  }
}

async function deleteProfile(record: SecurityProfileRow) {
  try {
    await promptSecurityApi.deleteProfile(record.id)
    Message.success(t('common.deleteSuccess'))
    await fetchProfiles()
  } catch (err: unknown) {
    if (
      (err as { response?: { data?: { error?: string } } })?.response?.data?.error?.includes(
        'bound',
      )
    ) {
      Message.error(t('promptSecurity.deleteBound'))
    } else {
      Message.error(t('common.deleteFail'))
    }
  }
}

// 版本历史
const historyVisible = ref(false)
const historyProfile = ref<SecurityProfileRow | null>(null)
const versions = ref<SecurityProfileVersion[]>([])
const versionsLoading = ref(false)

async function openHistory(record: SecurityProfileRow) {
  historyProfile.value = record
  historyVisible.value = true
  versionsLoading.value = true
  try {
    const res = await promptSecurityApi.profileVersions(record.id)
    versions.value = res.data ?? []
  } catch {
    versions.value = []
  } finally {
    versionsLoading.value = false
  }
}

// ---- Key 绑定 ----
const keys = ref<PromptSecurityKeyRow[]>([])
const keysLoading = ref(false)
const selectedKeyIds = ref<number[]>([])
const bindProfileId = ref<number | undefined>(undefined)
const binding = ref(false)

async function fetchKeys() {
  keysLoading.value = true
  try {
    const res = await promptSecurityApi.keys()
    keys.value = res.data ?? []
  } catch {
    keys.value = []
  } finally {
    keysLoading.value = false
  }
}

async function applyBinding() {
  if (bindProfileId.value == null || !selectedKeyIds.value.length) return
  binding.value = true
  try {
    await promptSecurityApi.bind({
      profile_id: bindProfileId.value,
      api_key_ids: selectedKeyIds.value,
    })
    Message.success(t('common.updateSuccess'))
    selectedKeyIds.value = []
    bindProfileId.value = undefined
    await Promise.all([fetchKeys(), fetchProfiles()])
  } catch {
    Message.error(t('promptSecurity.bindFail'))
  } finally {
    binding.value = false
  }
}

// ---- 审核服务 ----
const reviews = ref<ReviewService[]>([])
const reviewsLoading = ref(false)
const catalog = ref<ReviewCatalogEntry[]>([])
const healthMap = ref<Map<number, ReviewHealth>>(new Map())
const healthCheckingId = ref<number>(0)
const reviewModalVisible = ref(false)
const connecting = ref(false)
const reviewForm = reactive({
  name: '',
  kind: 'local' as 'local' | 'remote',
  provider_model_id: undefined as number | undefined,
  endpoint: '',
  token: '',
  model_version: '',
  threshold: undefined as number | undefined,
  timeout_ms: undefined as number | undefined,
})

async function fetchReviews() {
  reviewsLoading.value = true
  try {
    const res = await promptSecurityApi.reviewServices()
    reviews.value = res.data ?? []
    if (!catalog.value.length) {
      const cat = await promptSecurityApi.catalog()
      catalog.value = cat.data ?? []
    }
  } catch {
    reviews.value = []
  } finally {
    reviewsLoading.value = false
  }
}

function catalogLabelOf(id: number): string {
  const entry = catalog.value.find((m) => m.id === id)
  return entry ? `${entry.provider} / ${entry.model}` : ''
}

function healthOf(id: number): string {
  return healthMap.value.get(id)?.status ?? ''
}

function healthColorOf(id: number): string {
  const s = healthOf(id)
  if (s === 'ok' || s === 'configured') return 'green'
  if (s === 'version_mismatch') return 'orange'
  if (s === 'unavailable') return 'red'
  return 'gray'
}

async function checkHealth(record: ReviewService) {
  healthCheckingId.value = record.id
  try {
    const res = await promptSecurityApi.reviewHealth(record.id)
    healthMap.value = new Map(healthMap.value).set(record.id, res.data)
  } catch {
    healthMap.value = new Map(healthMap.value).set(record.id, { status: 'unavailable' })
  } finally {
    healthCheckingId.value = 0
  }
}

async function connectReview() {
  if (!reviewForm.name.trim()) {
    Message.warning(t('promptSecurity.reviewName'))
    return
  }
  if (reviewForm.kind === 'local' && !reviewForm.provider_model_id) {
    Message.warning(t('promptSecurity.pickModel'))
    return
  }
  if (reviewForm.kind === 'remote' && !reviewForm.endpoint.trim()) {
    Message.warning(t('promptSecurity.endpoint'))
    return
  }
  connecting.value = true
  try {
    await promptSecurityApi.connectReview({
      name: reviewForm.name.trim(),
      kind: reviewForm.kind,
      provider_model_id: reviewForm.provider_model_id,
      endpoint: reviewForm.endpoint.trim() || undefined,
      token: reviewForm.token || undefined,
      model_version: reviewForm.model_version.trim() || undefined,
      threshold: reviewForm.threshold,
      timeout_ms: reviewForm.timeout_ms,
    })
    Message.success(t('common.createSuccess'))
    reviewModalVisible.value = false
    Object.assign(reviewForm, {
      name: '',
      kind: 'local',
      provider_model_id: undefined,
      endpoint: '',
      token: '',
      model_version: '',
      threshold: undefined,
      timeout_ms: undefined,
    })
    await fetchReviews()
  } catch (err: unknown) {
    const e = err as { response?: { data?: { error?: string } } }
    Message.error(e.response?.data?.error || t('common.operationFail'))
  } finally {
    connecting.value = false
  }
}

function onTabChange(key: string | number) {
  if (key === 'bindings' && !keys.value.length) {
    fetchKeys()
    if (!profiles.value.length) fetchProfiles()
  }
  if (key === 'reviews' && !reviews.value.length) fetchReviews()
}

onMounted(fetchProfiles)
</script>

<style scoped lang="less">
.prompt-security-page {
  .page-head {
    display: flex;
    flex-direction: column;

    .page-subtitle {
      color: var(--color-text-3);
      font-size: 12px;
      font-weight: 400;
    }
  }

  .bind-toolbar {
    display: flex;
    gap: 12px;
    margin-bottom: 12px;
  }

  .mono {
    font-family: var(--cl-font-mono);
    font-size: 12px;
  }

  .muted {
    color: var(--color-text-4);
    margin-inline-start: 6px;
  }
}
</style>
