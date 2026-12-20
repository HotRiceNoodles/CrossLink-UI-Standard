import { ref, reactive, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Message } from '@arco-design/web-vue'
import { useLoading } from '@/hooks/loading'
import { useVisible } from '@/hooks/visible'

/**
 * `Id` is the key type the page's update/delete APIs take and `R` the data a
 * create call resolves with. Both are inferred from the API functions passed
 * in, so a page whose API takes numeric ids never has to accept string ids.
 */
interface CrudOptions<
  T,
  F extends Record<string, unknown> = Record<string, unknown>,
  Id extends string | number = string | number,
  R = Record<string, unknown>,
> {
  fetchApi: () => Promise<{ data: T[] }>
  createApi?: (data: Partial<T>) => Promise<{ data: R }>
  updateApi?: (id: Id, data: Partial<T>) => Promise<unknown>
  deleteApi?: (id: Id) => Promise<unknown>
  filterFn?: (item: T, filter: F) => boolean
  defaultForm?: () => Partial<T>
  createSuccessMsg?: string
  updateSuccessMsg?: string
  deleteSuccessMsg?: string
  fetchErrorMsg?: string
  deleteErrorMsg?: string
  idField?: keyof T & string
  /** Called after successful create. When provided, the composable skips auto hideDrawer. */
  onCreated?: (response: R, fullResponse?: { data: R }) => void | Promise<void>
  /** When true, filteredList reads filter directly instead of appliedFilter. */
  immediateFilter?: boolean
  /** Transform formData before sending to create/update API. */
  transformPayload?: (formData: Partial<T>, isEdit: boolean) => Partial<T>
  /**
   * Map backend `error_code` → i18n key. When a caught error carries a known
   * error_code, the toast shows the localized message instead of the raw
   * backend string. Values are i18n keys resolved lazily (locale-safe).
   */
  errorCodeMap?: Record<string, string>
}

// `T extends object` on purpose: the item types are plain interfaces, which have
// no implicit string index signature and so do not satisfy Record<string, unknown>.
export function useCrud<
  T extends object,
  F extends Record<string, unknown> = Record<string, unknown>,
  Id extends string | number = string | number,
  R = Record<string, unknown>,
>(options: CrudOptions<T, F, Id, R>) {
  const { t } = useI18n()
  const { loading, setLoading } = useLoading()
  const { visible: drawerVisible, show: showDrawer, hide: hideDrawer } = useVisible()

  const list = ref<T[]>([]) as { value: T[] }
  const isEdit = ref(false)
  const editingId = ref<Id>()
  const { loading: submitLoading, setLoading: setSubmitLoading } = useLoading()
  const formRef = ref()

  const idField = options.idField ?? 'id'

  // Filter
  const filter = reactive<F>({} as F)
  const appliedFilter = reactive<F>({} as F)

  const filteredList = computed(() => {
    if (!options.filterFn) return list.value
    const source = options.immediateFilter ? { ...filter } : { ...appliedFilter }
    return list.value.filter((item) => options.filterFn!(item, source as F))
  })

  // Pagination (client-side)
  const pagination = reactive({
    current: 1,
    pageSize: 20,
    showTotal: true,
    showPageSize: true,
  })

  function onPageChange(page: number) {
    pagination.current = page
  }

  function onPageSizeChange(pageSize: number) {
    pagination.pageSize = pageSize
    pagination.current = 1
  }

  // Form
  const formData = reactive<Partial<T>>(options.defaultForm ? options.defaultForm() : {})

  function resetForm() {
    const defaults = options.defaultForm ? options.defaultForm() : {}
    Object.keys(formData).forEach((key) => delete (formData as Record<string, unknown>)[key])
    Object.assign(formData, defaults)
  }

  // Fetch
  async function fetchData() {
    setLoading(true)
    try {
      const res = await options.fetchApi()
      list.value = res.data
    } catch {
      Message.error(options.fetchErrorMsg || t('common.operationFail'))
    } finally {
      setLoading(false)
    }
  }

  function applyFilter() {
    Object.assign(appliedFilter, { ...filter })
    pagination.current = 1
  }

  function resetFilter() {
    Object.keys(filter).forEach((key) => delete (filter as Record<string, unknown>)[key])
    Object.keys(appliedFilter).forEach(
      (key) => delete (appliedFilter as Record<string, unknown>)[key],
    )
    pagination.current = 1
  }

  // CRUD
  function handleCreate() {
    isEdit.value = false
    editingId.value = undefined
    resetForm()
    showDrawer()
  }

  function handleEdit(record: T) {
    isEdit.value = true
    editingId.value = (record as Record<string, unknown>)[idField] as Id
    resetForm()
    Object.assign(formData, { ...record })
    showDrawer()
  }

  function handleDrawerClose() {
    hideDrawer()
    formRef.value?.resetFields()
  }

  // Resolve a localized toast message for a caught API error:
  // error_code map (i18n key) → raw backend error → generic fallback.
  function resolveErrorMsg(err: unknown, fallback: string): string {
    const e = err as { response?: { data?: { error_code?: string; error?: string } } }
    const code = e?.response?.data?.error_code
    const mappedKey = code && options.errorCodeMap?.[code]
    if (mappedKey) return t(mappedKey)
    return e?.response?.data?.error || fallback
  }

  /**
   * Resolves with the created record after a successful create, else with undefined.
   *
   * Takes no argument on purpose. Drawers bind it to `@ok`, which passes the click
   * event; when this function still accepted an "extra fields" object, that event
   * was merged into the request body (`isTrusted: true` reached the API). No page
   * ever passed extra fields, so the parameter is gone rather than ignored.
   */
  async function handleDrawerSubmit(): Promise<R | undefined> {
    try {
      await formRef.value?.validate()
    } catch {
      return
    }

    setSubmitLoading(true)
    try {
      // A plain copy of the form; the cast only names what the spread produces
      // (TypeScript cannot see through `Reactive<Partial<T>>` for a generic T).
      const raw = { ...formData } as Partial<T>
      const payload = options.transformPayload ? options.transformPayload(raw, isEdit.value) : raw
      if (isEdit.value && editingId.value !== undefined && options.updateApi) {
        await options.updateApi(editingId.value, payload)
        Message.success(options.updateSuccessMsg || t('common.updateSuccess'))
      } else if (options.createApi) {
        const res = await options.createApi(payload)
        if (options.createSuccessMsg) Message.success(options.createSuccessMsg)
        if (options.onCreated) {
          await options.onCreated(res.data, res)
        } else {
          hideDrawer()
        }
        await fetchData()
        return res.data
      }
      hideDrawer()
      await fetchData()
    } catch (err: unknown) {
      Message.error(resolveErrorMsg(err, t('common.operationFail')))
    } finally {
      setSubmitLoading(false)
    }
    return undefined
  }

  async function handleDelete(record: T) {
    const id = (record as Record<string, unknown>)[idField] as Id
    try {
      await options.deleteApi?.(id)
      Message.success(options.deleteSuccessMsg || t('common.deleteSuccess'))
      await fetchData()
    } catch (err: unknown) {
      Message.error(resolveErrorMsg(err, options.deleteErrorMsg || t('common.deleteFail')))
    }
  }

  return {
    // State
    loading,
    list,
    filteredList,
    drawerVisible,
    isEdit,
    editingId,
    submitLoading,
    formRef,
    formData,
    filter,
    appliedFilter,
    pagination,

    // Methods
    fetchData,
    applyFilter,
    resetFilter,
    handleCreate,
    handleEdit,
    handleDrawerClose,
    handleDrawerSubmit,
    handleDelete,
    resetForm,
    onPageChange,
    onPageSizeChange,
    showDrawer,
    hideDrawer,
  }
}
