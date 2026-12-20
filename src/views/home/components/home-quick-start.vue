<template>
  <section class="quick-start">
    <div class="section-head">
      <h2 class="section-title">{{ t('home.quickStart.title') }}</h2>
      <p class="section-subtitle">{{ t('home.quickStart.subtitle') }}</p>
    </div>
    <pre class="quick-start-code"><code class="language-bash">{{ commands }}</code></pre>
    <p class="quick-start-note">{{ t('home.quickStart.prerequisite') }}</p>
    <div class="quick-start-links">
      <a :href="t('home.quickStart.quickStartUrl')" target="_blank" rel="noopener">
        {{ t('home.quickStart.quickStart') }}
      </a>
      <a :href="t('home.quickStart.deploymentUrl')" target="_blank" rel="noopener">
        {{ t('home.quickStart.deployment') }}
      </a>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

// Mirrors the quick start in the CrossLink repository README.
const commands = [
  'git clone https://github.com/HotRiceNoodles/CrossLink.git',
  'cd CrossLink',
  'bash scripts/install.sh',
].join('\n')
</script>

<style scoped lang="less">
.quick-start {
  position: relative;
  z-index: 2;
  padding: 56px 40px;
  background: var(--color-bg-1);
}

.section-head {
  max-width: 760px;
  margin: 0 auto 28px;
  text-align: center;
}

.section-title {
  margin: 0;
  font-size: 24px;
  font-weight: 600;
  color: var(--color-text-1);
}

.section-subtitle {
  margin: 12px 0 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--color-text-3);
}

.quick-start-code {
  max-width: 760px;
  margin: 0 auto;
  padding: 20px 24px;
  border: 1px solid var(--color-fill-1);
  border-radius: var(--cl-radius-xl);
  background: var(--color-bg-2);
  box-shadow: var(--cl-shadow-card);
  overflow-x: auto;
  font-size: 13px;
  line-height: 1.8;
  color: var(--color-text-1);
  white-space: pre;
  // Shell commands always read left to right, whatever the page direction.
  direction: ltr;
  text-align: left;
}

.quick-start-note {
  max-width: 760px;
  margin: 12px auto 0;
  font-size: 13px;
  color: var(--color-text-3);
}

.quick-start-links {
  display: flex;
  justify-content: center;
  gap: 20px;
  margin-top: 16px;
  font-size: 14px;

  a {
    color: rgb(var(--cl-primary-6));
    text-decoration: none;

    &:hover {
      text-decoration: underline;
    }
  }
}

@media (max-width: 768px) {
  .quick-start {
    padding-inline-start: 20px;
    padding-inline-end: 20px;
  }

  // The longest command does not fit a phone screen: wrap it instead of
  // forcing a horizontal scroll inside the block. The repository URL has no
  // spaces to break at, so it also has to be allowed to break mid-word.
  .quick-start-code {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
}
</style>
