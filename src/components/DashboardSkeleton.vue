<template>
  <div class="dash-skel" role="status" aria-live="polite" aria-label="正在加载仪表盘">
    <div class="hero-stat">
      <span class="skel skel-label" />
      <span class="skel skel-hero" />
    </div>

    <section class="section">
      <div class="section-header">
        <div class="section-heading">
          <span class="skel skel-eyebrow" />
          <span class="skel skel-title" />
        </div>
      </div>
      <span class="skel skel-board" />
    </section>

    <section class="section">
      <div class="section-header">
        <div class="section-heading">
          <span class="skel skel-eyebrow" />
          <span class="skel skel-title" />
        </div>
      </div>
      <div class="dash-skel-rows">
        <span v-for="n in 5" :key="n" class="skel skel-row" />
      </div>
    </section>
  </div>
</template>
