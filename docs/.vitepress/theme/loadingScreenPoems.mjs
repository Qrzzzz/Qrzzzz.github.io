import { sitePoems, withPoemMetadata } from "./sitePoems.mjs";
import additions from "./loadingPoemAdditions.json" with { type: "json" };

// The first round of the loading-screen review. Site poem IDs are assigned before filtering.
const excludedIds = new Set([
  4, 24, 32, 37, 39, 48,
  "home-008", "home-034", "home-056", "home-099", "home-102", "home-147", "home-177",
  ...[
    1, 4, 6, 7, 9, 10, 13, 15, 16, 17, 18, 19, 20, 24, 25, 26, 27, 30, 32, 33,
    35, 36, 38, 40, 41, 47, 48, 50,
    51, 52, 60, 61, 63, 72, 73, 74, 75, 77, 82, 85, 87, 89, 90, 92, 93, 95, 96,
    102, 104, 107, 110, 115, 116, 117, 122, 126, 128, 135, 137, 138, 142, 150,
    214, 226, 228, 231, 239, 247, 250
  ].map(id => `contributed-${id}`)
]);

const author = { model: "GPT-6.3 Astra", url: "https://openai.com/" };

export const loadingScreenPoems = [
  ...sitePoems.filter(poem => !excludedIds.has(poem.id)),
  ...additions.map((text, index) => withPoemMetadata({ ...author, text }, `loading-astra-${index + 1}`))
];
