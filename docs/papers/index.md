---
title: Papers
description: Research papers and preprints by Cherry Chu and coauthors, with original PDFs and DOI links.
lang: en
outline: false
aside: false
pageType: index
---

<script setup>
import papers from "../.vitepress/content/papers.json";
import { formatSiteDate } from "../.vitepress/theme/siteDate.mjs";
</script>

<CatalogHeader title="Papers" parent="Library" parent-href="/library/" />

<section v-for="paper in papers" :key="paper.pdf" class="hub-section">
  <h2 :lang="paper.lang">{{ paper.title }}</h2>
  <p>{{ paper.authors.join(" · ") }} · <time :datetime="paper.date">{{ formatSiteDate(paper.date) }}</time></p>
  <p>
    <a :href="paper.pdf" :aria-label="`Read PDF: ${paper.title}`">Read PDF</a>
    · <a :href="paper.pdf" :aria-label="`Download PDF: ${paper.title}`" download>Download PDF</a>
    <template v-if="paper.doi">
      · <a :href="`https://doi.org/${paper.doi}`">Zenodo · {{ paper.doi }}</a>
      · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
    </template>
    <template v-else-if="paper.details">
      · <a :href="paper.details" :aria-label="`Abstract: ${paper.title}`">Abstract</a>
    </template>
  </p>
</section>
