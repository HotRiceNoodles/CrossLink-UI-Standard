<template>
  <a-config-provider :locale="arcoLocale">
    <error-boundary>
      <router-view />
    </error-boundary>
  </a-config-provider>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import arcoZhCN from '@arco-design/web-vue/es/locale/lang/zh-cn'
import arcoEnUS from '@arco-design/web-vue/es/locale/lang/en-us'
import arcoArEG from '@arco-design/web-vue/es/locale/lang/ar-eg'
import arcoKoKR from '@arco-design/web-vue/es/locale/lang/ko-kr'
import arcoJaJP from '@arco-design/web-vue/es/locale/lang/ja-jp'
import arcoDeDE from '@arco-design/web-vue/es/locale/lang/de-de'
import arcoFrFR from '@arco-design/web-vue/es/locale/lang/fr-fr'
import ErrorBoundary from '@/components/error-boundary.vue'

const { locale } = useI18n()

const arcoLocale = computed(() => {
  if (locale.value === 'en-US') return arcoEnUS
  if (locale.value === 'ar-EG') return arcoArEG
  if (locale.value === 'ko-KR') return arcoKoKR
  if (locale.value === 'ja-JP') return arcoJaJP
  if (locale.value === 'de-DE') return arcoDeDE
  if (locale.value === 'fr-FR') return arcoFrFR
  return arcoZhCN
})
</script>
