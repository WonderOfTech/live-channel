import "@testing-library/jest-dom/vitest";
import { invalidateArtistsCache } from "../src/lib/api";
import { clearStaticDataCache } from "../src/lib/characters";
import { clearWorklogCache } from "../src/lib/schedule";
import { clearOfficialNewsCache } from "../src/lib/officialNews";

beforeEach(() => {
  invalidateArtistsCache();
  clearStaticDataCache();
  clearWorklogCache();
  clearOfficialNewsCache();
});
