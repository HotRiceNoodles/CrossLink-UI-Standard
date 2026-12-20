<template>
  <section class="home-faq">
    <div class="section-head">
      <h2 class="section-title">{{ t('home.faq.title') }}</h2>
    </div>
    <div class="faq-grid">
      <article v-for="key in ITEMS" :key="key" class="faq-item">
        <h3 class="faq-question">{{ t(`home.faq.items.${key}.q`) }}</h3>
        <p class="faq-answer">{{ t(`home.faq.items.${key}.a`) }}</p>
        <a
          class="faq-more"
          :href="t(`home.faq.items.${key}.href`)"
          :aria-label="`${t('home.faq.learnMore')}: ${t(`home.faq.items.${key}.q`)}`"
          target="_blank"
          rel="noopener"
        >
          {{ t('home.faq.learnMore') }}
        </a>
      </article>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const ITEMS = ['what', 'providers', 'deploy', 'license', 'data', 'sdk'] as const
</script>

<style scoped lang="less">
.home-faq {
  position: relative;
  z-index: 2;
  padding: 56px 40px;
  background: var(--color-bg-1);
}

.section-head {
  max-width: 760px;
  margin: 0 auto 32px;
  text-align: center;
}

.section-title {
  margin: 0;
  font-size: 24px;
  font-weight: 600;
  color: var(--color-text-1);
}

.faq-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
  max-width: 1100px;
  margin: 0 auto;
}

.faq-item {
  padding: 24px;
  border: 1px solid var(--color-fill-1);
  border-radius: var(--cl-radius-xl);
  background: var(--color-bg-2);
  box-shadow: var(--cl-shadow-card);
}

.faq-question {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--color-text-1);
}

.faq-answer {
  margin: 10px 0 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--color-text-2);
}

.faq-more {
  display: inline-block;
  margin-top: 12px;
  font-size: 13px;
  color: rgb(var(--cl-primary-6));
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}

@media (max-width: 768px) {
  .home-faq {
    padding-inline-start: 20px;
    padding-inline-end: 20px;
  }

  .faq-grid {
    grid-template-columns: 1fr;
  }
}
</style>
