import "@testing-library/jest-dom/vitest";
import { invalidateArtistsCache } from "../src/lib/api";
import { clearStaticDataCache } from "../src/lib/characters";
import { clearWorklogCache } from "../src/lib/schedule";

beforeEach(() => {
  invalidateArtistsCache();
  clearStaticDataCache();
  clearWorklogCache();
});
