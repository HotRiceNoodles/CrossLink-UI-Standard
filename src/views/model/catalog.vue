<template>
  <div class="model-catalog-page">
    <a-card class="general-card">
      <template #title>
        <div class="page-head">
          <span class="page-title">{{ t('catalog.title') }}</span>
          <span class="page-subtitle">{{ t('catalog.subtitle') }}</span>
        </div>
      </template>

      <!-- 过滤 -->
      <a-row :gutter="12" style="margin-bottom: 12px" align="center">
        <a-col :span="8">
          <a-input-search
            v-model="filter.q"
            :placeholder="t('catalog.searchPh')"
            allow-clear
            @search="fetch"
            @clear="fetch"
          />
        </a-col>
        <a-col :span="6">
          <a-select
            v-model="filter.lifecycle"
            :placeholder="t('catalog.lifecycle')"
            allow-clear
            @change="fetch"
          >
            <a-option value="beta" :label="t('catalog.life_beta')" />
            <a-option value="ga" :label="t('catalog.life_ga')" />
            <a-option value="deprecated" :label="t('catalog.life_deprecated')" />
          </a-select>
        </a-col>
        <a-col :span="6">
          <a-select
            v-model="filter.status"
            :placeholder="t('common.status')"
            allow-clear
            @change="fetch"
          >
            <a-option value="enabled" :label="t('common.enabled')" />
            <a-option value="disabled" :label="t('common.disabled')" />
          </a-select>
        </a-col>
        <a-col :span="4" style="text-align: end">
          <a-button @click="fetch">
            <template #icon><icon-refresh /></template>
            {{ t('common.refresh') }}
          </a-button>
        </a-col>
      </a-row>

      <a-table
        :data="items"
        :loading="loading"
        :pagination="{ total, pageSize, current: page, showTotal: true }"
        row-key="model_name"
        size="small"
        @page-change="onPage"
      >
        <template #columns>
          <a-table-column :title="t('catalog.colModel')" :width="180" ellipsis tooltip>
            <template #cell="{ record }">
              <span class="mono">{{ record.model_name }}</span>
            </template>
          </a-table-column>
          <a-table-column :title="t('catalog.colDisplayName')" :width="160" ellipsis tooltip>
            <template #cell="{ record }">{{ record.display_name || '-' }}</template>
          </a-table-column>
          <a-table-column :title="t('catalog.lifecycle')" :width="110" align="center">
            <template #cell="{ record }">
              <a-tag :color="lifecycleColor(record.lifecycle)" size="small">
                {{ t(`catalog.life_${record.lifecycle}`) }}
              </a-tag>
              <div v-if="record.deprecated_at" class="muted small">{{ record.deprecated_at }}</div>
            </template>
          </a-table-column>
          <a-table-column :title="t('catalog.colRouting')" :width="110" align="center">
            <template #cell="{ record }">
              <a-tag :color="record.status === 'enabled' ? 'green' : 'gray'" size="small">
                {{ t('common.enabled') }} {{ record.enabled_count }}/{{ record.mapping_count }}
              </a-tag>
            </template>
          </a-table-column>
          <a-table-column :title="t('catalog.colProviders')" :width="200" ellipsis tooltip>
            <template #cell="{ record }">
              <span v-if="record.providers?.length" class="mono">
                {{ record.providers.map((p: CatalogProviderRef) => p.name).join(', ') }}
              </span>
              <span v-else class="muted">-</span>
            </template>
          </a-table-column>
          <a-table-column :title="t('catalog.colTags')" :width="160">
            <template #cell="{ record }">
              <a-tag v-for="tg in record.tags" :key="tg" size="small">{{ tg }}</a-tag>
            </template>
          </a-table-column>
          <a-table-column :title="t('catalog.colSource')" :width="90" align="center">
            <template #cell="{ record }">
              <a-tag
                :color="
                  record.source === 'org'
                    ? 'arcoblue'
                    : record.source === 'platform'
                      ? 'gray'
                      : 'gray'
                "
                size="small"
              >
                {{ t(`catalog.src_${record.source}`) }}
              </a-tag>
            </template>
          </a-table-column>
          <a-table-column
            v-if="userStore.hasPermission('model:update')"
            :title="t('common.actions')"
            :width="140"
            fixed="right"
          >
            <template #cell="{ record }">
              <a-space :size="4">
                <a-button type="text" size="small" @click="openEdit(record)">
                  {{ record.source === 'none' ? t('catalog.describe') : t('common.edit') }}
                </a-button>
                <a-popconfirm
                  v-if="record.source !== 'none'"
                  :content="t('catalog.deleteTip')"
                  type="warning"
                  @ok="removeEntry(record)"
                >
                  <a-button type="text" size="small" status="danger">
                    {{ t('common.delete') }}
                  </a-button>
                </a-popconfirm>
              </a-space>
            </template>
          </a-table-column>
        </template>
        <template #empty>
          <EmptyState :desc="t('catalog.empty')" />
        </template>
      </a-table>
    </a-card>

    <!-- 目录信息编辑 -->
    <a-modal
      v-model:visible="editVisible"
      :title="t('catalog.editTitle', [editing?.model_name ?? ''])"
      :width="560"
      :mask-closable="false"
      unmount-on-close
      :ok-loading="saving"
      @ok="save"
    >
      <a-form :model="form" layout="vertical">
        <a-grid :cols="24" :col-gap="12">
          <a-grid-item :span="12">
            <a-form-item :label="t('catalog.colDisplayName')">
              <a-input v-model="form.display_name" :max-length="128" />
            </a-form-item>
          </a-grid-item>
          <a-grid-item :span="12">
            <a-form-item :label="t('catalog.colVersion')">
              <a-input v-model="form.model_version" :max-length="64" />
            </a-form-item>
          </a-grid-item>
        </a-grid>
        <a-form-item :label="t('catalog.lifecycle')">
          <a-radio-group v-model="form.lifecycle">
            <a-radio value="ga">{{ t('catalog.life_ga') }}</a-radio>
            <a-radio value="beta">{{ t('catalog.life_beta') }}</a-radio>
            <a-radio value="deprecated">{{ t('catalog.life_deprecated') }}</a-radio>
          </a-radio-group>
        </a-form-item>
        <a-form-item v-if="form.lifecycle === 'deprecated'" :label="t('catalog.deprecatedAt')">
          <a-date-picker
            v-model="form.deprecated_at"
            style="width: 100%"
            value-format="YYYY-MM-DD"
            format="YYYY-MM-DD"
          />
          <template #extra>{{ t('catalog.deprecatedAtTip') }}</template>
        </a-form-item>
        <a-form-item :label="t('catalog.colDescription')">
          <a-textarea
            v-model="form.description"
            :auto-size="{ minRows: 3, maxRows: 8 }"
            :max-length="2000"
          />
        </a-form-item>
        <a-form-item :label="t('catalog.colTags')">
          <a-select
            v-model="form.tags"
            :placeholder="t('catalog.tagsPh')"
            multiple
            allow-clear
            allow-search
            :allow-create="true"
            :max-tag-count="20"
          />
          <template #extra>{{ t('catalog.tagsTip') }}</template>
        </a-form-item>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Message } from '@arco-design/web-vue'
import { modelCatalogApi } from '@/api/model'
import { useUserStore } from '@/store'
import { useLoading } from '@/hooks/loading'
import EmptyState from '@/components/empty-state.vue'
import type { CatalogProviderRef, ModelCatalogItem, ModelCatalogInput } from '@/types'

const { t } = useI18n()
const userStore = useUserStore()
const { loading, setLoading } = useLoading()

const items = ref<ModelCatalogItem[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = 20
const filter = reactive<{ q?: string; lifecycle?: string; status?: string }>({})

async function fetch() {
  // 过滤变化后旧页码可能超出新结果范围
  page.value = 1
  setLoading(true)
  try {
    const res = await modelCatalogApi.list({
      q: filter.q?.trim() || undefined,
      lifecycle: filter.lifecycle || undefined,
      status: filter.status || undefined,
    })
    items.value = res.data?.items ?? []
    total.value = res.data?.total ?? 0
  } catch {
    items.value = []
    total.value = 0
  } finally {
    setLoading(false)
  }
}

function onPage(p: number) {
  page.value = p
}

// ---- 编辑 ----
const editVisible = ref(false)
const editing = ref<ModelCatalogItem | null>(null)
const saving = ref(false)
const form = reactive<ModelCatalogInput>({
  display_name: '',
  model_version: '',
  description: '',
  lifecycle: 'ga',
  deprecated_at: '',
  tags: [],
})

function openEdit(record: ModelCatalogItem) {
  editing.value = record
  Object.assign(form, {
    display_name: record.display_name ?? '',
    model_version: record.model_version ?? '',
    description: record.description ?? '',
    lifecycle: (record.lifecycle as string) || 'ga',
    deprecated_at: record.deprecated_at ?? '',
    tags: [...(record.tags ?? [])],
  })
  editVisible.value = true
}

async function save() {
  if (!editing.value) return
  saving.value = true
  try {
    await modelCatalogApi.update(editing.value.model_name, {
      ...form,
      deprecated_at: form.lifecycle === 'deprecated' ? form.deprecated_at : '',
    })
    Message.success(t('common.updateSuccess'))
    editVisible.value = false
    await fetch()
  } catch (err: unknown) {
    const e = err as { response?: { data?: { error?: string } } }
    Message.error(e.response?.data?.error || t('common.operationFail'))
  } finally {
    saving.value = false
  }
}

async function removeEntry(record: ModelCatalogItem) {
  try {
    await modelCatalogApi.remove(record.model_name)
    Message.success(t('common.deleteSuccess'))
    await fetch()
  } catch {
    Message.error(t('common.deleteFail'))
  }
}

function lifecycleColor(lc: string): string {
  const map: Record<string, string> = { ga: 'green', beta: 'arcoblue', deprecated: 'red' }
  return map[lc] || 'blue'
}

fetch()
</script>

<style scoped lang="less">
.model-catalog-page {
  .page-head {
    display: flex;
    flex-direction: column;

    .page-subtitle {
      color: var(--color-text-3);
      font-size: 12px;
      font-weight: 400;
    }
  }

  .mono {
    font-family: var(--cl-font-mono);
    font-size: 12px;
  }

  .muted {
    color: var(--color-text-4);
    font-size: 12px;
  }

  .small {
    font-size: 11px;
  }
}
</style>
