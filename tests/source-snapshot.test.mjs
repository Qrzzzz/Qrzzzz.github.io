import assert from "node:assert/strict";
import test from "node:test";
import { LYRICS_SOURCE_SPARSE_PATHS } from "../scripts/lib/source-snapshot.mjs";

test("sparse checkout includes repository-root files referenced by upstream documentation", () => {
  assert.deepEqual(LYRICS_SOURCE_SPARSE_PATHS, [
    "/README.md",
    "/docs/",
    "/.github/",
    "/LICENSE",
    "/public/"
  ]);
});
