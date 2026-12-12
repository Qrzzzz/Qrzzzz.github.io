<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { useRouter } from "vitepress";
import { sitePoems } from "./sitePoems.mjs";
import { createLoadingPoemPlayer } from "./loadingPoemRuntime.mjs";

const emit = defineEmits<{ routeReady: [to: string, hadLoading: boolean] }>();
const router = useRouter();
const visible = ref(false);
const poemRoot = ref<HTMLElement | null>(null);
let player: ReturnType<typeof createLoadingPoemPlayer> | undefined;
let pending = "";
let reveal: ReturnType<typeof setTimeout> | undefined;
let bailout: ReturnType<typeof setTimeout> | undefined;
let recoveryTimer: ReturnType<typeof setTimeout> | undefined;
const before = router.onBeforePageLoad;
const after = router.onAfterRouteChange;

function clearTimers() {
  clearTimeout(reveal);
  clearTimeout(bailout);
  clearTimeout(recoveryTimer);
}

function showRecovery() {
  const controls = document.querySelector<HTMLElement>('.site-loading [data-loading-recovery]');
  if (controls) {
    controls.hidden = false;
    controls.inert = false;
    controls.setAttribute("aria-hidden", "false");
  }
}

function continueReading() {
  finish();
  void nextTick(() => {
    const main = document.querySelector<HTMLElement>('main');
    if (!main) return;
    if (!main.hasAttribute('tabindex')) {
      main.setAttribute('tabindex', '-1');
      main.addEventListener('blur', () => main.removeAttribute('tabindex'), { once: true });
    }
    main.focus({ preventScroll: true });
  });
}

function retryLoading() {
  window.location.reload();
}

function setLoadingHidden(element: Element, hidden: boolean) {
  (element as HTMLElement).inert = hidden;
  element.setAttribute("aria-hidden", String(hidden));
}

function finish() {
  const controls = document.querySelector<HTMLElement>('.site-loading [data-loading-recovery]');
  if (controls) {
    controls.hidden = true;
    controls.inert = true;
    controls.setAttribute("aria-hidden", "true");
  }
  clearTimers();
  player?.destroy();
  player = undefined;
  visible.value = false;
  pending = "";
}

const start: NonNullable<typeof router.onBeforePageLoad> = async (to) => {
  const result = await before?.(to);
  if (result === false) return false;
  if (new URL(to, location.href).pathname === router.route.path) { finish(); return; }
  if (pending === to) return;
  clearTimers();
  pending = to;
  reveal = setTimeout(async () => {
    visible.value = true;
    await nextTick();
    if (!visible.value || pending !== to || !poemRoot.value) return;
    player?.destroy();
    player = createLoadingPoemPlayer({ root: poemRoot.value, poems: sitePoems });
    player.start();
  }, 180);
  // A stalled request must never leave the reading surface covered indefinitely.
  recoveryTimer = setTimeout(showRecovery, 6000);
  bailout = setTimeout(finish, 12000);
};

const complete: NonNullable<typeof router.onAfterRouteChange> = async (to) => {
  try {
    await after?.(to);
  } finally {
    await nextTick();
    const hadLoading = visible.value;
    if (pending === to) finish();
    emit("routeReady", to, hadLoading);
  }
};

onMounted(() => {
  router.onBeforePageLoad = start;
  router.onAfterRouteChange = complete;
});

onBeforeUnmount(() => {
  finish();
  if (router.onBeforePageLoad === start) router.onBeforePageLoad = before;
  if (router.onAfterRouteChange === complete) router.onAfterRouteChange = after;
});
</script>

<template>
  <Transition name="site-loading" @before-enter="setLoadingHidden($event, false)" @before-leave="setLoadingHidden($event, true)">
  <div
    v-if="visible"
    class="site-loading"
    :data-poem-count="sitePoems.length"
    role="status"
    aria-live="polite"
    aria-label="Loading"
    lang="en"
  >
    <div class="site-loading__composition" aria-hidden="true">
      <div class="site-loading__body">
        <div class="site-loading__heading">
          <span class="monogram" />
          <div class="site-loading__title">
            <span v-for="(letter, index) in 'loading'" :key="index" :style="{ '--letter': index }">{{ letter }}</span>
          </div>
        </div>
        <div class="site-loading__poem-stage">
          <div ref="poemRoot" class="site-loading__poem" data-poem-player data-allow-mismatch>
            <div class="site-loading__poem-copy">
              <div class="site-loading__progress" aria-hidden="true">
                <span class="site-loading__progress-bar" data-poem-progress />
              </div>
              <div class="site-loading__poem-ghost" data-poem-ghost></div>
              <div class="site-loading__poem-live"><span data-poem-text></span></div>
            </div>
            <p class="site-loading__attribution" lang="en">Words by <a data-poem-author href="https://openai.com/index/gpt-6-astra/" target="_blank" rel="noopener noreferrer" tabindex="-1">GPT-6 Astra</a></p>
          </div>
        </div>
      </div>
    </div>
    <div class="site-loading__recovery" data-loading-recovery data-allow-mismatch="attribute" hidden inert aria-hidden="true" role="group" aria-label="Loading options">
      <p>Still loading. You can continue reading or try again.</p>
      <button type="button" data-loading-continue @click="continueReading">Continue reading</button>
      <button type="button" data-loading-retry @click="retryLoading">Retry</button>
    </div>
  </div>
  </Transition>
</template>

<style scoped>
.site-loading-enter-active, .site-loading-leave-active { transition: opacity 140ms ease; }
.site-loading-enter-from, .site-loading-leave-to { opacity: 0; }
.site-loading, .site-loading * { box-sizing: border-box; }
.site-loading {
  position: fixed;
  inset: 0;
  z-index: 100;
  padding: 0;
  color: var(--site-accent);
  background: var(--site-canvas);
  pointer-events: none;
  overflow: hidden;
}
.site-loading__recovery[hidden] {
  display: flex;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translate(-50%, 8px);
  transition-delay: 0s, 0s, 280ms;
}
.site-loading__recovery {
  position: absolute;
  bottom: max(24px, env(safe-area-inset-bottom));
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-start;
  gap: 0 24px;
  width: min(100% - 64px, 640px);
  background: var(--site-canvas);
  color: var(--site-text-muted);
  font-family: var(--site-font-sans);
  font-size: 14px;
  line-height: 1.6;
  pointer-events: auto;
  opacity: 1;
  visibility: visible;
  transition: opacity 280ms ease, transform 360ms var(--site-ease), visibility 0s;
}
.site-loading__recovery p { flex-basis: 100%; margin: 0; }
.site-loading__recovery button { border: 0; padding: 0; background: transparent; font: inherit; min-height: 44px; color: var(--site-accent); text-decoration: underline; text-underline-offset: 4px; cursor: pointer; }
.site-loading__recovery button:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
.site-loading__composition {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  width: min(100% - 96px, 680px);
  height: 100%;
  margin-inline: auto;
  padding-block: 40px 132px;
}
.site-loading__body {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
  gap: 16px;
  min-width: 0;
}
.site-loading__heading {
  flex: 0 0 auto;
  padding-block-start: 6px;
  overflow: visible;
}
.site-loading__title {
  --loading-shift: translateX(-2px);
  display: inline-flex;
  align-items: center;
  writing-mode: vertical-rl;
  text-orientation: mixed;
  overflow: visible;
  font-family: "Newsreader", var(--site-font-reading);
  font-size: clamp(16px, 1.35vw, 20px);
  font-weight: 300;
  line-height: 1.2;
  letter-spacing: .06em;
  color: var(--site-text-faint);
}
.site-loading__title span {
  display: inline-block;
  font-variation-settings: "wght" 320, "opsz" 24;
  opacity: .32;
  will-change: transform, opacity;
  animation: loading-letter 1.8s cubic-bezier(.35, 0, .25, 1) infinite;
  animation-delay: calc(var(--letter) * 100ms);
}
.site-loading__poem-stage {
  display: flex;
  min-width: 0;
  min-height: 0;
  max-height: calc(100svh - 228px);
  overflow-y: auto;
  font-size: clamp(30px, 2.5vw, 38px);
}
.site-loading__poem {
  display: grid;
  width: min(100%, 28ch);
  min-width: 0;
  font-family: var(--site-font-reading);
  color: var(--site-text);
  text-align: left;
  line-height: 1.6;
  font-weight: 400;
  overflow-wrap: anywhere;
}
.site-loading__poem[data-form="verse"] { width: max-content; max-width: 100%; }
.site-loading__poem:lang(zh-CN) { letter-spacing: .035em; }
.site-loading__poem:lang(en) {
  font-family: "Newsreader", var(--site-font-reading);
  font-size: clamp(36px, 3.1vw, 50px);
  line-height: 1.34;
  letter-spacing: -.018em;
}
.site-loading__poem-copy {
  position: relative;
  grid-area: 1 / 1;
  display: grid;
  min-width: 0;
  padding-inline-start: 18px;
}
.site-loading__progress {
  position: absolute;
  top: 0;
  bottom: 0;
  inset-inline-start: 0;
  width: 1.5px;
  border-radius: 1px;
  background: color-mix(in srgb, var(--site-line) 72%, transparent);
  pointer-events: none;
  overflow: hidden;
}
.site-loading__progress-bar {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 1px;
  background: color-mix(in srgb, var(--site-accent) 58%, transparent);
  transform: scaleY(0);
  transform-origin: top center;
  will-change: transform;
}
.site-loading__poem-ghost, .site-loading__poem-live {
  grid-area: 1 / 1;
  white-space: pre-wrap;
  min-width: 0;
}
.site-loading__poem-ghost { visibility: hidden; }
.site-loading__attribution {
  grid-area: 2 / 1;
  margin: 28px 0 0;
  padding-inline-start: 18px;
  font-family: var(--site-font-sans);
  font-size: 12px;
  font-weight: 400;
  line-height: 1.4;
  letter-spacing: .02em;
  color: var(--site-text-faint);
}
.site-loading__attribution a, .site-loading__attribution a:hover { color: var(--site-text); text-decoration: none; background: none; cursor: default; pointer-events: auto; }
@keyframes loading-letter {
  0%, 58%, 100% {
    opacity: .32;
    color: var(--site-text-faint);
    font-variation-settings: "wght" 320, "opsz" 24;
    transform: none;
  }
  26% {
    opacity: 1;
    color: var(--site-accent);
    font-variation-settings: "wght" 680, "opsz" 24;
    transform: var(--loading-shift);
  }
}
@media (max-width: 680px) {
  .site-loading__composition { width: calc(100% - 64px); }
  .site-loading__body { grid-template-columns: minmax(0, 1fr); gap: 20px; }
  .site-loading__heading { padding-block-start: 0; padding-inline-start: 14px; }
  .site-loading__title {
    --loading-shift: translateY(-2px);
    writing-mode: horizontal-tb;
    font-size: 16px;
    letter-spacing: .05em;
  }
  .site-loading__poem-stage {
    font-size: clamp(22px, 6.9vw, 28px);
  }
  .site-loading__poem-copy { padding-inline-start: 14px; }
  .site-loading__poem:lang(en) { font-size: clamp(27px, 8vw, 34px); line-height: 1.32; }
  .site-loading__attribution { margin-top: 22px; padding-inline-start: 14px; font-size: 12px; }
}
@media (max-height: 560px) and (min-width: 681px) {
  .site-loading__composition { gap: 24px; padding-block: 24px 116px; }
  .site-loading__poem-stage { font-size: clamp(22px, 2.8vw, 26px); }
  .site-loading__poem { line-height: 1.4; }
  .site-loading__poem:lang(en) { font-size: clamp(27px, 3.4vw, 32px); line-height: 1.28; }
  .site-loading__attribution { margin-top: 18px; }
}
@media (max-height: 600px) and (max-width: 680px) {
  .site-loading__poem-stage { font-size: 22px; }
  .site-loading__poem:lang(en) { font-size: 27px; }
}
@media (prefers-reduced-motion: reduce) {
  .site-loading-enter-active, .site-loading-leave-active { transition: none; }
  .site-loading__title span { animation: none; opacity: .85; color: var(--site-text-faint); font-variation-settings: "wght" 400, "opsz" 24; transform: none; }
  .site-loading__recovery { transition: none !important; }
  .site-loading__progress { display: none; }
}
</style>
