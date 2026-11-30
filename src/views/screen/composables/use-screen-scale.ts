import { ref, onMounted, onUnmounted, type CSSProperties, type Ref } from 'vue'

/**
 * 大屏分辨率适配:内容按 1920×1080 设计稿绝对布局,外层容器实测尺寸后
 * 以左上角为原点做 translate + scale 等比缩放居中(黑边)。
 *
 * 不用 transform-origin:center + 布局居中的组合 —— 当容器小于设计稿时
 * 两者叠加会产生整体偏移(原型阶段实测过),显式 translate 是确定性的。
 */
export const SCREEN_W = 1920
export const SCREEN_H = 1080

export function useScreenScale(containerRef: Ref<HTMLElement | undefined>) {
  const style = ref<CSSProperties>({})
  let observer: ResizeObserver | null = null

  function fit() {
    const el = containerRef.value
    if (!el) return
    const { width, height } = el.getBoundingClientRect()
    if (!width || !height) return
    const s = Math.min(width / SCREEN_W, height / SCREEN_H)
    style.value = {
      transform: `translate(${(width - SCREEN_W * s) / 2}px, ${(height - SCREEN_H * s) / 2}px) scale(${s})`,
      width: `${SCREEN_W}px`,
      height: `${SCREEN_H}px`,
    }
  }

  onMounted(() => {
    fit()
    observer = new ResizeObserver(fit)
    if (containerRef.value) observer.observe(containerRef.value)
  })
  onUnmounted(() => observer?.disconnect())

  return { style }
}
