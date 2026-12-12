<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useData } from "vitepress";
import { data as library } from "../../content/library.data";
import { formatSiteDate } from "../siteDate.mjs";

const { frontmatter: paper, page } = useData();
const zh = computed(() => paper.value.lang !== "en");
const related = computed(() => library.filter(item =>
  item.genre === "Research" && item.title !== paper.value.title &&
  item.tags.some(tag => tag !== "Research paper" && paper.value.tags.includes(tag))
));
const citation = computed(() => {
  const { authors, title, pdf, doi, published } = paper.value;
  const key = page.value.relativePath.split("/").pop()!.replace(".md", "");
  const fields = {
    title: "{" + title + "}",
    author: authors.map((name: string) => zh.value ? "{" + name + "}" : name).join(" and "),
    year: String(published).slice(0, 4),
    ...(doi ? { doi, publisher: "Zenodo" } : {}),
    url: doi ? "https://doi.org/" + doi : "https://qrzzzz.github.io" + pdf
  };
  return "@misc{" + key + ",\n" + Object.entries(fields)
    .map(([name, value]) => "  " + name + " = {" + value + "}").join(",\n") + "\n}";
});
const feedback = ref("");
const manual = ref(false);
watch(citation, () => { feedback.value = ""; manual.value = false; });
async function copy() {
  try {
    await navigator.clipboard.writeText(citation.value);
    feedback.value = zh.value ? "已复制" : "Copied";
  } catch {
    manual.value = true;
  }
}
</script>

<template>
  <section class="edition">
    <div>
      <slot name="header" />
      <template v-if="!zh">
        <a class="edition-back" href="/notes/">← Articles</a>
        <span class="byline">　{{ paper.publicationStatus || "Research paper" }}</span>
        <h1>{{ paper.title }}</h1>
        <p class="byline">{{ paper.authors.join(" · ") }}　{{ formatSiteDate(paper.published) }}</p>
      </template>
      <div class="edition-actions">
        <a :href="paper.pdf">{{ zh ? "阅读论文" : "Read paper" }} ↗</a>
        <a :href="paper.pdf" download>{{ zh ? "下载 PDF" : "Download PDF" }}</a>
        <button type="button" @click="copy" aria-live="polite">{{ feedback || (zh ? "复制 BibTeX" : "Copy BibTeX") }}</button>
      </div>
      <textarea v-if="manual" readonly aria-label="BibTeX" :value="citation" rows="8" />
      <template v-if="!zh">
        <h2>Abstract</h2>
        <slot />
        <p class="byline">{{ paper.tags.slice(1).join(" · ") }}</p>
      </template>
      <slot v-if="zh" />
    </div>
    <aside>
      <a class="edition-cover" :href="paper.pdf">
        <img :src="paper.pdf.replace('.pdf', '.png')" :alt="zh ? '论文首页' : 'First page of ' + paper.title" />
      </a>
      <template v-if="paper.doi">
        <a :href="'https://doi.org/' + paper.doi">Zenodo · {{ paper.doi }}</a>
        <a v-if="paper.repository" :href="paper.repository">Code &amp; verification ↗</a>
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
      </template>
      <a v-else href="/notes/">← 文章目录</a>
      <template v-if="related.length">
        <strong>Related research</strong>
        <a v-for="item in related" :key="item.url" :href="item.url">{{ item.title }}</a>
      </template>
    </aside>
  </section>
</template>
