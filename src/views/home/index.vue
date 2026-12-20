<template>
  <div class="home-page">
    <HomeHeader />

    <section class="hero">
      <DataPlaneCanvas class="hero-bg" />
      <div class="hero-content">
        <div class="eyebrow" :class="{ 'cl-fade-up': animate }">{{ t('home.eyebrow') }}</div>
        <h1
          class="hero-title"
          :class="{ 'cl-fade-up': animate }"
          :style="animate ? { animationDelay: '0.08s' } : undefined"
        >
          {{ t('home.title') }}
        </h1>
        <p
          class="hero-subtitle"
          :class="{ 'cl-fade-up': animate }"
          :style="animate ? { animationDelay: '0.16s' } : undefined"
        >
          {{ t('home.subtitle') }}
        </p>
        <div
          class="hero-cta"
          :class="{ 'cl-fade-up': animate }"
          :style="animate ? { animationDelay: '0.24s' } : undefined"
        >
          <a-button type="primary" size="large" :href="loginHref" @click="goLogin">
            {{ t('home.cta.primary') }}
          </a-button>
          <a-button size="large" :href="PROJECT_REPO_URL" target="_blank" rel="noopener">
            {{ t('home.cta.github') }}
          </a-button>
        </div>
      </div>
    </section>

    <section class="capability-band">
      <CapabilityCards />
    </section>

    <ProviderDocs />

    <HomeQuickStart />

    <HomeFaq />

    <HomeFooter />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import HomeHeader from './components/home-header.vue'
import DataPlaneCanvas from './components/data-plane-canvas.vue'
import CapabilityCards from './components/capability-cards.vue'
import ProviderDocs from './components/provider-docs.vue'
import HomeQuickStart from './components/home-quick-start.vue'
import HomeFaq from './components/home-faq.vue'
import HomeFooter from './components/home-footer.vue'
import { useEntrance } from '@/composables/use-entrance'
import { PROJECT_REPO_URL } from '@/utils/brand'

const router = useRouter()
const route = useRoute()
const { t } = useI18n()
const { animate } = useEntrance()

const redirect = computed(() =>
  typeof route.query.redirect === 'string' ? route.query.redirect : undefined,
)
const loginLocation = computed(() => ({
  name: 'login' as const,
  query: redirect.value ? { redirect: redirect.value } : undefined,
}))
// Real links for crawlers, in-app navigation for people. The href carries the
// trailing slash of the login page's canonical URL, which is also what nginx
// serves the prerendered snapshot at, so a non-JS crawler never needs a redirect.
const loginHref = computed(() =>
  router.resolve(loginLocation.value).href.replace(/^\/login(?=$|\?)/, '/login/'),
)

// Same rules as vue-router's RouterLink: let the browser handle modified
// clicks (new tab / new window) instead of hijacking them into a push.
function goLogin(event: MouseEvent) {
  if (event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return
  if (event.button !== 0 || event.defaultPrevented) return
  event.preventDefault()
  void router.push(loginLocation.value)
}
</script>

<style scoped lang="less">
.home-page {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: var(--color-bg-1);
}

.hero {
  position: relative;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  padding: 80px 40px;
}

.hero-bg {
  position: absolute;
  inset: 0;
}

.hero-content {
  position: relative;
  z-index: 1;
  max-width: 760px;
  text-align: center;
}

.eyebrow {
  font-size: 12px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgb(var(--cl-primary-6));
  font-weight: 600;
}

.hero-title {
  margin: 16px 0 0;
  font-size: 40px;
  font-weight: 600;
  line-height: 1.25;
  color: var(--color-text-1);
}

.hero-subtitle {
  margin: 20px auto 0;
  max-width: 620px;
  font-size: 16px;
  line-height: 1.7;
  color: var(--color-text-2);
}

.hero-cta {
  margin-top: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.capability-band {
  position: relative;
  z-index: 2;
  padding: 56px 40px;
  background: var(--color-bg-1);
}

@media (max-width: 768px) {
  .hero-title {
    font-size: 30px;
  }

  .hero,
  .capability-band {
    padding-inline-start: 20px;
    padding-inline-end: 20px;
  }
}
</style>
