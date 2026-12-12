<script setup lang="ts">
import { formatSiteDate } from "../siteDate.mjs";
import { computed, onMounted, onUnmounted, ref } from "vue";
import { data as libraryItems } from "../../content/library.data";
import {
  LIBRARY_KIND_LABELS,
  LIBRARY_STATUS_LABELS,
  type LibraryKind
} from "../../content/library";
import { useLibraryResultMarker } from "./useLibraryResultMarker";

const props = defineProps<{
  kind: LibraryKind;
}>();

const items = computed(() =>
  libraryItems.filter((item) => item.kind === props.kind)
);
const archive = ref(false);
function readView() {
  archive.value = props.kind === "article" && new URLSearchParams(location.search).get("view") === "archive";
}
onMounted(() => {
  readView();
  window.addEventListener("popstate", readView);
});
onUnmounted(() => window.removeEventListener("popstate", readView));
function switchView(active: boolean) {
  const url = new URL(location.href);
  if (active) url.searchParams.set("view", "archive");
  else url.searchParams.delete("view");
  history.replaceState(history.state, "", url);
  archive.value = active;
}
const years = computed(() => {
  const groups = new Map<string, Map<string, typeof items.value>>();
  for (const item of [...items.value].sort((a,b) => b.published.localeCompare(a.published))) {
    const year = item.published.slice(0, 4);
    const month = new Date(item.published).toLocaleString("en", { month: "long", timeZone: "UTC" });
    if (!groups.has(year)) groups.set(year, new Map());
    const months = groups.get(year)!;
    if (!months.has(month)) months.set(month, []);
    months.get(month)!.push(item);
  }
  return Array.from(groups);
});
const {
  resultsRef,
  markerRef,
  handlePointerOver,
  handlePointerLeave,
  handleFocusIn,
  handleFocusOut
} = useLibraryResultMarker();
</script>

<template>
  <nav v-if="kind === 'article'" class="edition-views" aria-label="Article view">
    <button :aria-pressed="!archive" @click="switchView(false)">Index</button>
    <button :aria-pressed="archive" @click="switchView(true)">Archive</button>
  </nav>
  <div v-if="archive" class="yearbook">
    <section v-for="[year, months] in years" :key="year">
      <h2>{{ year }}</h2>
      <div>
        <section v-for="[month, entries] in months" :key="month">
          <h3>{{ month }}</h3>
          <a v-for="item in entries" :key="item.url" :href="item.url">
            <time :datetime="item.published">{{ item.published.slice(-2) }}</time>
            <span class="library-result__title" :lang="item.lang">{{ item.title }}</span>
          </a>
        </section>
      </div>
    </section>
  </div>
  <div
    v-else-if="items.length"
    ref="resultsRef"
    class="library-results collection-index"
    :aria-label="`${LIBRARY_KIND_LABELS[kind]} list`"
    @pointerover="handlePointerOver"
    @pointerleave="handlePointerLeave"
    @focusin="handleFocusIn"
    @focusout="handleFocusOut"
  >
    <span
      ref="markerRef"
      class="library-result-marker"
      aria-hidden="true"
    >
      <span class="library-result-marker__ink"></span>
    </span>
    <a
      v-for="item in items"
      :key="item.url"
      class="library-result"
      :href="item.url"
    >
      <span class="library-result__meta">
        {{ item.genre || LIBRARY_KIND_LABELS[item.kind] }}
        <span class="library-result__mobile-state">
          · {{ formatSiteDate(item.updated) }}<template v-if="item.publicationStatus"> · {{ item.publicationStatus }}</template><template v-else-if="kind !== 'article'"> · {{ LIBRARY_STATUS_LABELS[item.status] }}</template>
        </span>
      </span>
      <span class="library-result__content">
        <span
          class="library-result__title"
          :lang="item.lang"
          :class="{ 'library-result__title--excerpt': item.kind === 'excerpt' }"
        >
          {{ item.displayTitle }}
        </span>
        <span v-if="item.authors?.length" class="byline">{{ item.authors.join(" · ") }}</span>
        <span
          v-if="item.kind === 'prompt'"
          class="library-result__summary"
        >
          {{ item.description }}
        </span>
      </span>
      <span class="library-result__date">
        <time :datetime="item.updated">{{ formatSiteDate(item.updated) }}</time>
        <span v-if="item.publicationStatus">{{ item.publicationStatus }}</span>
        <span v-else-if="kind !== 'article'">{{ LIBRARY_STATUS_LABELS[item.status] }}</span>
      </span>
    </a>
  </div>
  <p v-else class="library-empty">No entries have been added to this collection yet.</p>
</template>
