<script setup lang="ts">
import SiteIcon from "./SiteIcon.vue";
import { onBeforeUnmount, onMounted, ref } from "vue";
import { sitePoems } from "./sitePoems.mjs";
import { createLoadingPoemPlayer } from "./loadingPoemRuntime.mjs";

type Poem = { id: string | number; lang: string; form: string; text: string; model: string; url: string };
const props = withDefaults(defineProps<{ poems?: Poem[]; label?: string }>(), {
  poems: () => sitePoems,
  label: "A poem for this visit"
});
const initial = props.poems[170] ?? props.poems[0];
const root = ref<HTMLElement>();
const paused = ref(false);
const ready = ref(false);
const readable = ref(initial.text);
let player: ReturnType<typeof createLoadingPoemPlayer> | undefined;
let observer: MutationObserver | undefined;
let selectionPaused = false;
let geometry: ResizeObserver | undefined;
let resizeAnimation: Animation | undefined;
let previousHeight = 0;

function selectionChange() {
  const selection = window.getSelection();
  selectionPaused = Boolean(selection && !selection.isCollapsed && root.value?.contains(selection.anchorNode));
  player?.pause(paused.value || selectionPaused);
}
function togglePause() {
  paused.value = !paused.value;
  player?.pause(paused.value || selectionPaused);
}
function next() {
  window.getSelection()?.removeAllRanges();
  selectionPaused = false;
  paused.value = false;
  player?.pause(false);
  player?.next();
}
onMounted(() => {
  player = createLoadingPoemPlayer({ root: root.value!, poems: props.poems, cycleMs: 60000, shuffle: true });
  observer = new MutationObserver(() => {
    const phase = root.value?.dataset.phase;
    if (phase === "revealing" || phase === "holding") {
      readable.value = root.value?.querySelector("[data-poem-text]")?.textContent || initial.text;
    }
  });
  observer.observe(root.value!, { attributes: true, attributeFilter: ["data-phase"] });
  document.addEventListener("selectionchange", selectionChange);
  const copy = root.value!.querySelector<HTMLElement>(".home-poem__copy")!;
  previousHeight = copy.getBoundingClientRect().height;
  geometry = new ResizeObserver(() => {
    const target = copy.querySelector<HTMLElement>("[data-poem-ghost]")!.getBoundingClientRect().height;
    const from = resizeAnimation?.playState === "running" ? copy.getBoundingClientRect().height : previousHeight;
    if (target === previousHeight) return;
    previousHeight = target;
    resizeAnimation?.cancel();
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      resizeAnimation = copy.animate([{ height: `${from}px` }, { height: `${target}px` }], { duration: 360, easing: "cubic-bezier(.2,.7,.25,1)" });
    }
  });
  geometry.observe(copy.querySelector("[data-poem-ghost]")!);
  player.start();
  ready.value = true;
});
onBeforeUnmount(() => {
  geometry?.disconnect();
  resizeAnimation?.cancel();
  player?.destroy();
  observer?.disconnect();
  document.removeEventListener("selectionchange", selectionChange);
});
</script>

<template>
  <section class="home-poetry" :aria-label="label" :data-poem-count="poems.length">
    <div ref="root" class="home-poem" :lang="initial.lang" :data-form="initial.form" data-home-poem>
      <div class="home-poem__copy" aria-hidden="true">
        <div class="home-poem__ghost" data-poem-ghost>{{ initial.text }}</div>
        <div class="home-poem__live"><span data-poem-text>{{ initial.text }}</span></div>
      </div>
      <p class="visually-hidden">{{ readable }}</p>
    </div>
    <div class="home-poetry__footer" lang="en">
      <p class="home-poetry__credit">Words by <a class="poem-author" data-poem-author :href="initial.url" target="_blank" rel="noopener noreferrer">{{ initial.model }}</a></p>
      <div class="home-poetry__progress" aria-hidden="true">
        <span class="home-poetry__progress-bar" data-poem-progress />
      </div>
      <div class="home-poetry__controls" aria-label="Poem controls">
        <template v-if="ready">
        <button type="button" :aria-pressed="paused" @click="togglePause">{{ paused ? "Resume" : "Pause" }}</button>
        <span aria-hidden="true">·</span>
        <button type="button" @click="next">Next <SiteIcon name="arrow-right" /></button>
        </template>
      </div>
    </div>
  </section>
</template>
