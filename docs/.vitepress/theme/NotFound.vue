<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import SiteIcon from "./SiteIcon.vue";
import { withBase } from "vitepress";
import HomePoetry from "./HomePoetry.vue";
import FadeContent from "./effects/FadeContent.vue";
import { sitePoems } from "./sitePoems.mjs";

const visual = ref<HTMLElement>();
const radius = 220;
let frame = 0;
let pointer = { x: 0, y: 0 };
let capability: MediaQueryList | undefined;

function reset() {
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  if (!visual.value?.hasAttribute("data-proximity-active")) return;
  visual.value.querySelectorAll<HTMLElement>(".site-not-found__digit").forEach((digit) => {
    digit.style.setProperty("--p", "0");
  });
  visual.value.removeAttribute("data-proximity-active");
}

function update() {
  frame = 0;
  if (!visual.value || !capability?.matches) {
    reset();
    return;
  }
  const digits = [...visual.value.querySelectorAll<HTMLElement>(".site-not-found__digit")];
  const strengths = digits.map((digit) => {
    const bounds = digit.getBoundingClientRect();
    const distance = Math.hypot(
      pointer.x - (bounds.left + bounds.width / 2),
      pointer.y - (bounds.top + bounds.height / 2)
    );
    return Math.max(0, 1 - distance / radius) ** 2;
  });
  if (!strengths.some((strength) => strength > 0)) {
    reset();
    return;
  }
  visual.value.setAttribute("data-proximity-active", "");
  digits.forEach((digit, index) => {
    digit.style.setProperty("--p", strengths[index].toFixed(3));
  });
}

function move(event: PointerEvent) {
  if (event.pointerType !== "mouse" || !capability?.matches) return;
  pointer = { x: event.clientX, y: event.clientY };
  if (!frame) frame = requestAnimationFrame(update);
}

onMounted(() => {
  capability = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("scroll", reset, { passive: true });
  window.addEventListener("blur", reset);
  document.documentElement.addEventListener("pointerleave", reset);
  document.addEventListener("visibilitychange", reset);
  capability.addEventListener("change", reset);
});

onBeforeUnmount(() => {
  reset();
  window.removeEventListener("pointermove", move);
  window.removeEventListener("scroll", reset);
  window.removeEventListener("blur", reset);
  document.documentElement.removeEventListener("pointerleave", reset);
  document.removeEventListener("visibilitychange", reset);
  capability?.removeEventListener("change", reset);
});
</script>

<template>
  <main class="site-not-found" aria-labelledby="not-found-title" lang="en">
    <FadeContent class="site-not-found__message">
      <div ref="visual" class="site-not-found__visual" aria-hidden="true">
        <span
          v-for="(digit, index) in '404'"
          :key="index"
          class="site-not-found__digit"
          :class="{ 'site-not-found__digit--fading': index === 1 }"
        >
          {{ digit }}
        </span>
      </div>
      <h1 id="not-found-title"><span class="heading-feedback">Page not found.</span></h1>
      <nav class="site-not-found__links" aria-label="Find your way">
        <a :href="withBase('/')"><SiteIcon name="arrow-left" /> Return home</a>
        <a :href="withBase('/random')">Read something random <SiteIcon name="arrow-right" /></a>
      </nav>
    </FadeContent>

    <aside class="site-not-found__reading" aria-label="Poetry">
      <HomePoetry :poems="sitePoems" label="A poem for the detour" />
    </aside>
  </main>
</template>

<style scoped>
.site-not-found {
  display: grid;
  grid-template-columns: minmax(0, .9fr) minmax(0, 1fr);
  align-items: center;
  gap: clamp(64px, 9vw, 144px);
  width: min(100% - 96px, 1160px);
  min-height: calc(100svh - var(--site-nav-height));
  margin: 0 auto;
  padding: clamp(40px, 6svh, 80px) 0 clamp(56px, 9svh, 112px);
  color: var(--site-text);
}
.site-not-found__message,
.site-not-found__reading { min-width: 0; }
.site-not-found__visual {
  display: flex;
  align-items: baseline;
  width: max-content;
  margin: 0 0 40px;
  margin-inline-start: -.04em;
  font-family: "Newsreader", var(--site-font-reading);
  font-size: clamp(124px, 14.5vw, 196px);
  font-weight: 300;
  line-height: .88;
  letter-spacing: -.055em;
  user-select: none;
}
.site-not-found__digit {
  --p: 0;
  position: relative;
  display: block;
  font-variation-settings: "wght" calc(300 + 280 * var(--p)), "opsz" 72;
  transition:
    font-variation-settings 240ms var(--site-ease),
    transform 320ms var(--site-ease),
    color 240ms ease;
}
.site-not-found__visual[data-proximity-active] .site-not-found__digit {
  transition-duration: 90ms, 140ms, 140ms;
  transition-timing-function: linear, var(--site-ease), ease;
}
.site-not-found__digit:nth-child(1) {
  transform: translateY(.02em) rotate(calc(-3.5deg + 1.2deg * var(--p)));
}
.site-not-found__digit--fading {
  z-index: 1;
  padding-block: .06em;
  margin-block: -.06em;
  mask-image: linear-gradient(to bottom, #000 18%, rgb(0 0 0 / 58%) 54%, rgb(0 0 0 / 6%) 86%, transparent 100%);
  -webkit-mask-image: linear-gradient(to bottom, #000 18%, rgb(0 0 0 / 58%) 54%, rgb(0 0 0 / 6%) 86%, transparent 100%);
  transform: translate(-.015em, -.06em) rotate(calc(3.2deg - 1.4deg * var(--p)));
}
.site-not-found__digit:nth-child(3) {
  transform: translate(-.03em, .08em) rotate(calc(-2deg + .8deg * var(--p)));
}
h1 { margin: 0; font-family: "Newsreader", var(--site-font-reading); font-size: clamp(30px, 3.2vw, 42px); font-weight: 400; letter-spacing: -.025em; line-height: 1.2; }
.site-not-found__links { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 28px; margin-block-start: 22px; }
.site-not-found__links a { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; border-bottom: 1px solid var(--site-line-strong); color: var(--site-text); font-size: 12px; text-decoration: none; transition: color 160ms ease, border-color 160ms ease; }
.site-not-found__links a:hover, .site-not-found__links a:focus-visible { color: var(--site-link); border-color: var(--site-link); }
.site-not-found__links a :deep(.site-icon) { transition: transform var(--site-motion-settle) var(--site-ease); }
.site-not-found__links a:first-child:is(:hover, :focus-visible) :deep(.site-icon) { transform: translateX(-3px); }
.site-not-found__links a:last-child:is(:hover, :focus-visible) :deep(.site-icon) { transform: translateX(3px); }
.site-not-found__reading { display: flex; flex-direction: column; justify-content: center; align-self: stretch; }
.site-not-found__reading :deep(.home-poem) { font-size: clamp(26px, 2.5vw, 34px); line-height: 1.65; }
.site-not-found__reading :deep(.home-poem:lang(en)) { font-size: clamp(32px, 3vw, 42px); line-height: 1.35; }

@media (max-width: 767.98px) {
  .site-not-found { grid-template-columns: minmax(0, 1fr); gap: 64px; width: calc(100% - 48px); min-height: 0; padding: 40px 0 64px; }
  .site-not-found__visual { margin-block: 0 32px; font-size: clamp(112px, 26vw, 160px); }
  .site-not-found__reading { padding: 0; }
  .site-not-found__reading :deep(.home-poem) { font-size: 25px; }
  .site-not-found__reading :deep(.home-poem:lang(en)) { font-size: 32px; }
}
@media (max-width: 359px) {
  .site-not-found { width: calc(100% - 40px); }
  .site-not-found__links { column-gap: 18px; }
  .site-not-found__reading :deep(.home-poem) { font-size: 23px; }
  .site-not-found__reading :deep(.home-poem:lang(en)) { font-size: 29px; }
}
@media (forced-colors: active) {
  .site-not-found__digit--fading { mask-image: none; -webkit-mask-image: none; }
}
@media (prefers-reduced-motion: reduce) {
  .site-not-found__digit,
  .site-not-found__links a :deep(.site-icon) { transition: none !important; }
}
</style>
