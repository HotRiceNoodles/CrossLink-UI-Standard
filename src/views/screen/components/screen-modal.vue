<template>
  <Teleport to="body">
    <div v-if="open" class="scr-modal-bg" @click.self="emit('update:open', false)">
      <div class="scr-modal">
        <div class="m-h">
          <b>{{ title }}</b>
          <span v-if="sub" class="sub">{{ sub }}</span>
          <span class="x" @click="emit('update:open', false)">×</span>
        </div>
        <slot />
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
// Teleport 到 body:模态不受 #canvas transform 缩放影响,按浏览器实际尺寸居中
defineProps<{ open: boolean; title: string; sub?: string }>()
const emit = defineEmits<{ 'update:open': [v: boolean] }>()

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('update:open', false)
}
onMounted(() => addEventListener('keydown', onKey))
onUnmounted(() => removeEventListener('keydown', onKey))
</script>

<style lang="less">
// 非 scoped:Teleport 到 body 后 scoped 选择器不适用;一律 scr-modal 前缀
.scr-modal-bg {
  position: fixed;
  inset: 0;
  z-index: 2000;
  background: rgba(3, 6, 12, 0.74);
  backdrop-filter: blur(4px);
  display: grid;
  place-items: center;
}

.scr-modal {
  width: 760px;
  max-width: 92vw;
  max-height: 86vh;
  overflow: auto;
  background: rgba(10, 18, 34, 0.97);
  border: 1px solid rgba(120, 200, 255, 0.38);
  border-radius: 16px;
  padding: 20px 24px;
  box-shadow: 0 24px 80px rgba(0, 0, 0, 0.6);
  color: #eaf2ff;

  .m-h {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 12px;

    b {
      font-size: 17px;
    }
    .sub {
      font-size: 12px;
      color: #63789c;
    }
    .x {
      margin-inline-start: auto;
      cursor: pointer;
      color: #63789c;
      font-size: 17px;
      padding: 0 4px;

      &:hover {
        color: #eaf2ff;
      }
    }
  }
}

.scr-m-stats {
  display: flex;
  gap: 26px;
  margin: 6px 0 12px;
  flex-wrap: wrap;

  & > div b {
    display: block;
    font-size: 21px;
    font-variant-numeric: tabular-nums;
  }
  & > div span {
    font-size: 11px;
    color: #63789c;
  }
}

.scr-m-chart {
  height: 240px;
}

.scr-m-note {
  margin-top: 10px;
  font-size: 12px;
  color: #a8bcd9;
  line-height: 1.6;
}

.scr-m-link {
  color: #22d3ee;
  cursor: pointer;
  font-size: 12px;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}
</style>
