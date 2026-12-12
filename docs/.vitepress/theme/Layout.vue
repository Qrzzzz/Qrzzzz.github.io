<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { onContentUpdated, useData, useRouter } from "vitepress";
import { createNavigationAccessibility } from "./navigationAccessibility";
import { createTopNavigationMarker } from "./topNavigationMarker";
import { createRailMarker } from "./railMarker";
import { createHeadingMarker } from "./effects/headingMarker";
import { createRandomFeedback } from "./effects/randomFeedback";
import DefaultTheme from "vitepress/theme-without-fonts";
import BackToTop from "./BackToTop.vue";
import HomeContent from "./HomeContent.vue";
import InlineSearch from "./InlineSearch.vue";
import VariableProximity from "./effects/VariableProximity.vue";
import NavActions from "./NavActions.vue";
import NotFound from "./NotFound.vue";
import SiteLoading from "./SiteLoading.vue";
import { prefetchPage } from "./prefetchPage";

// VitePress copies the second sibling after its button. Keep that sequence intact.
onContentUpdated(() => {
  const buttons = document.querySelectorAll<HTMLButtonElement>('.vp-doc div[class*="language-"] > button.copy');
  for (const copy of buttons) {
    if (copy.previousElementSibling?.classList.contains("code-wrap")) continue;
    const wrap = document.createElement("button");
    wrap.type = "button";
    wrap.className = "code-wrap";
    wrap.title = pageLanguage.value.startsWith("zh") ? "自动换行" : "Wrap lines";
    wrap.setAttribute("aria-label", wrap.title);
    wrap.setAttribute("aria-pressed", "false");
    wrap.addEventListener("click", () => {
      const enabled = wrap.getAttribute("aria-pressed") !== "true";
      wrap.setAttribute("aria-pressed", String(enabled));
    });
    copy.before(wrap);
  }
});

const { Layout } = DefaultTheme;
const { frontmatter, isDark, page } = useData();
const router = useRouter();
const HomeAsciiTrail = defineAsyncComponent(() => import("./HomeAsciiTrail.vue"));
const clientReady = ref(false);
const isScrolled = ref(false);
function syncScrollState() { isScrolled.value = window.scrollY > 8; }

type PageKind =
  | "not-found"
  | "home"
  | "article"
  | "excerpt"
  | "project"
  | "document"
  | "index"
  | "general";

const pageKind = computed<PageKind>(() => {
  if (page.value.isNotFound) return "not-found";
  const relativePath = page.value.relativePath.replace(/\\/g, "/");

  if (frontmatter.value.layout === "home" || relativePath === "index.md") {
    return "home";
  }

  if (frontmatter.value.pageType === "index") return "index";

  if (relativePath.startsWith("notes/")) {
    return "article";
  }

  if (relativePath.startsWith("excerpts/")) {
    return "excerpt";
  }

  if (
    relativePath.startsWith("guide/") ||
    /^projects\/[^/]+\/docs(?:\/|$)/.test(relativePath)
  ) {
    return "document";
  }

  if (relativePath.startsWith("projects/")) {
    return "project";
  }

  return "general";
});

const pageLanguage = computed(() => {
  if (page.value.isNotFound) return "en";
  const lang = frontmatter.value.lang;
  return typeof lang === "string" && /^[a-z]{2,3}(?:-[a-z0-9]+)*$/i.test(lang)
    ? lang
    : "zh-CN";
});

function syncDocumentMetadata() {
  const themeColor = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]'
  );

  themeColor?.setAttribute("content", isDark.value ? "#101a36" : "#eef1f2");
  const icon = document.querySelector<HTMLLinkElement>("[data-site-icon]");
  const iconPath = isDark.value ? icon?.dataset.dark : icon?.dataset.light;
  if (iconPath && icon?.getAttribute("href") !== iconPath) icon?.setAttribute("href", iconPath);
  document.documentElement.lang = pageLanguage.value;
}

const navigationAccessibility = createNavigationAccessibility();
const topNavigationMarker = createTopNavigationMarker();
const outlineRailMarker = createRailMarker({
  containerSelector: ".VPDocAside .content",
  linkSelector: ".outline-link",
  activeSelector: ".outline-link.active"
});
const sidebarRailMarker = createRailMarker({
  containerSelector: ".VPSidebar .nav",
  linkSelector: ".VPSidebarItem .link",
  activeSelector: ".VPSidebarItem.is-active > .item > .link"
});
const headingMarker = createHeadingMarker();
const randomFeedback = createRandomFeedback();
let excerptTurn: { path: string; direction: number } | undefined;
let excerptAnimation: Animation | undefined;

function captureExcerptTurn(event: MouseEvent) {
  if (event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  excerptTurn = undefined;
  // VitePress intercepts internal links at window capture before this handler.
  if (pageKind.value !== "excerpt") return;
  const link = event.target instanceof Element
    ? event.target.closest<HTMLAnchorElement>(".VPDocFooter a.pager-link")
    : null;
  if (!link || (link.target && link.target !== "_self")) return;
  excerptTurn = { path: link.pathname.replace(/\.html$/, ""), direction: link.classList.contains("next") ? 1 : -1 };
}

function animateExcerptTurn(to: string, hadLoading: boolean) {
  // VitePress can report a superseded navigation before the active one settles.
  const normalize = (path: string) => path.replace(/\.html$/, "");
  if (normalize(new URL(to, location.href).pathname) !== normalize(router.route.path)) return;
  excerptAnimation?.cancel();
  const turn = excerptTurn;
  excerptTurn = undefined;
  if (!turn || pageKind.value !== "excerpt" || turn.path !== router.route.path.replace(/\.html$/, "")) return;
  if (hadLoading || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const distance = matchMedia("(max-width: 680px)").matches ? 6 : 12;
  excerptAnimation = document.querySelector(".excerpt-entry")?.animate([
    { opacity: .35, transform: `translateX(${turn.direction * distance}px)` },
    { opacity: 1, transform: "translateX(0)" }
  ], { duration: 200, easing: "ease-out" });
}

// Read the outgoing title before Vue replaces the page, then animate the real
// destination after VitePress restores its scroll position.
watch(() => page.value.relativePath, (to, from, onCleanup) => {
  if (typeof window === "undefined" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const lists = ["notes/index.md", "library/index.md", "projects/index.md"];
  const entering = lists.includes(from);
  if (entering === lists.includes(to)) return;
  const path = entering ? to : from;
  if (!/^(notes|projects)\//.test(path)) return;
  const url = "/" + path.replace(/index\.md$/, "").replace(/\.md$/, ".html");
  const title = ".vp-doc h1";
  const entry = 'a[href="' + CSS.escape(url) + '"] :is(.library-result__title,.catalog-entry__title)';
  const source = document.querySelector(entering ? entry : title)?.getBoundingClientRect();
  if (!source || source.bottom < 0 || source.top > innerHeight) return;
  let animation: Animation | undefined;
  let frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(() => {
      if (document.querySelector(".site-loading")) return;
      const target = document.querySelector(entering ? title : entry);
      if (!target) return;
      const rect = target.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > innerHeight) return;
      const scale = entering ? .62 : 1.35;
      animation = target.animate([
        { transformOrigin: "left top", transform: `translate(${source.left - rect.left}px, ${source.top - rect.top}px) scale(${scale})`, opacity: .6 },
        { transformOrigin: "left top", transform: "none", opacity: 1 }
      ], { duration: 460, easing: "cubic-bezier(.2,.7,.25,1)" });
    });
  });
  onCleanup(() => {
    cancelAnimationFrame(frame);
    animation?.cancel();
  });
}, { flush: "pre" });

function clearExcerptTurn() { excerptTurn = undefined; }

onMounted(() => {
  window.addEventListener("popstate", clearExcerptTurn);
  window.addEventListener("scroll", syncScrollState, { passive: true });
  syncScrollState();
  document.addEventListener("pointerover", prefetchPage, { passive: true });
  document.addEventListener("focusin", prefetchPage);
  document.addEventListener("touchstart", prefetchPage, { passive: true });
  clientReady.value = true;
  syncDocumentMetadata();
  nextTick(syncDocumentMetadata);
  navigationAccessibility.mount();
  topNavigationMarker.mount();
  outlineRailMarker.mount();
  sidebarRailMarker.mount();
  headingMarker.mount();
  randomFeedback.mount();
});
watch([isDark, pageLanguage], syncDocumentMetadata, { flush: "sync" });
watch(() => page.value.relativePath, () => nextTick(() => {
  syncScrollState();
  syncDocumentMetadata();
  navigationAccessibility.sync();
  topNavigationMarker.sync();
  outlineRailMarker.sync();
  sidebarRailMarker.sync();
  headingMarker.sync();
}), { flush: "post" });
onBeforeUnmount(() => {
  window.removeEventListener("popstate", clearExcerptTurn);
  window.removeEventListener("scroll", syncScrollState);
  excerptAnimation?.cancel();
  document.removeEventListener("pointerover", prefetchPage);
  document.removeEventListener("focusin", prefetchPage);
  document.removeEventListener("touchstart", prefetchPage);
  navigationAccessibility.destroy();
  topNavigationMarker.destroy();
  outlineRailMarker.destroy();
  sidebarRailMarker.destroy();
  headingMarker.destroy();
  randomFeedback.destroy();
});
</script>

<template>
  <div
    class="site-layout"
    :data-page-kind="pageKind"
    :data-paper="frontmatter.pdf ? 'true' : undefined"
    :data-page-language="pageLanguage"
    :data-scrolled="isScrolled ? 'true' : undefined"
    @click.capture="captureExcerptTurn"
  >
    <SiteLoading @route-ready="animateExcerptTurn" />
    <HomeAsciiTrail v-if="clientReady && pageKind === 'home'" />

    <Layout>
      <template #layout-top>
        <div class="nav-progressive-blur" aria-hidden="true">
          <span class="nav-progressive-blur__layer nav-progressive-blur__layer--1" />
          <span class="nav-progressive-blur__layer nav-progressive-blur__layer--2" />
          <span class="nav-progressive-blur__layer nav-progressive-blur__layer--3" />
          <span class="nav-progressive-blur__layer nav-progressive-blur__layer--4" />
          <span class="nav-progressive-blur__layer nav-progressive-blur__layer--5" />
          <span class="nav-progressive-blur__tint" />
        </div>
      </template>
      <template #nav-bar-title-after>
        <VariableProximity label="Cherry Chu" :radius="90" />
      </template>
      <template #nav-bar-content-before>
        <InlineSearch />
      </template>
      <template #nav-bar-content-after>
        <NavActions />
      </template>
      <template #doc-after v-if="pageKind === 'article'">
        <footer class="reading-end">
          <a href="/notes/">← Articles</a>
          <a :href="'https://github.com/Qrzzzz/Qrzzzz.github.io/commits/main/docs/' + page.relativePath">
            {{ pageLanguage === 'en' ? 'Revision history' : '修订记录' }} ↗
          </a>
        </footer>
      </template>
      <template #doc-bottom>
        <BackToTop />
      </template>
      <template #home-hero-before>
        <HomeContent />
      </template>
      <template #not-found>
        <NotFound />
      </template>
    </Layout>
  </div>
</template>
