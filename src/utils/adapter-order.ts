/**
 * 适配器在界面上的排列。
 *
 * 后端 `/adapters` 按类型名的字母序返回（anthropic、azure_openai、…、openai_compatible），
 * 用得最多的两个反而排在首尾。界面上下拉把它们提到最前，其余保持后端的顺序。
 */
export const PREFERRED_ADAPTERS: readonly string[] = ['openai_compatible', 'anthropic']

/** 把优先项按给定顺序提到最前；后端没返回的优先项直接跳过。不修改传入的列表。 */
export function prioritizeAdapters<T extends { type: string }>(
  adapters: T[],
  preferred: readonly string[] = PREFERRED_ADAPTERS,
): T[] {
  const head = preferred
    .map((type) => adapters.find((a) => a.type === type))
    .filter((a): a is T => a !== undefined)
  const rest = adapters.filter((a) => !preferred.includes(a.type))
  return [...head, ...rest]
}
