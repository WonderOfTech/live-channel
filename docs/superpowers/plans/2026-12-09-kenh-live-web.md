# Web nội bộ "Kênh Live của Loves Only You" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static, login-free internal website (Vietnamese UI, rose theme) for the team: News + Permissions (X posts added by link, translated by Gemini), Details + Class (scraped character data), Lịch (Google Sheet worklog), theming, page transitions and a chibi loading screen.

**Architecture:** React SPA built by Vite, deployed to GitHub Pages under `/<repo>/` with `HashRouter`. Supabase (free) holds `artists`, `permission_proofs`, `posts` and a private `proofs` bucket; all writes and proof reads go through Supabase Edge Functions that check a shared team passcode and hold the Gemini key. Character/class data is scraped weekly by a GitHub Action into `public/data/*.json`; the worklog is read live from the public Google Sheet via the `gviz` CSV endpoint.

**Tech Stack:** Node 24, Vite + React 18 + TypeScript, react-router-dom (HashRouter), framer-motion, @supabase/supabase-js, Vitest + @testing-library/react + jsdom, cheerio (scraper), tsx (run scripts), Supabase Edge Functions (Deno).

**Spec:** `docs/superpowers/specs/2026-12-09-kenh-live-web-design.md`

## Global Constraints

- All user-facing text in Vietnamese.
- No login. Viewing is open; every write, delete, restore and viewing proof images require `TEAM_PASSCODE`, sent as header `x-team-passcode`, stored client-side in `localStorage` key `lyc.passcode`.
- No secret ever in frontend code or repo: `GEMINI_API_KEY`, `TEAM_PASSCODE`, `SUPABASE_SERVICE_ROLE_KEY` live only in Supabase function secrets. Frontend uses only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (public by design).
- `<meta name="robots" content="noindex, nofollow">` in `index.html`.
- Pink Rose palette: `#B66878`, `#C98895`, `#D49BA7`, `#DAABB5`, `#EFC3CA`, `#F8D9DF` (not `#FAA943`).
- Theme presets: Pink Rose (default), Sakura, Night Rose, Lavender Dream. Theme state in `localStorage` key `lyc.theme`.
- Page transition ~300ms; respect `prefers-reduced-motion`. Loading screen appears only if loading lasts > 300ms.
- News sources: `uma_jp` = `@uma_musu`, `uma_en` = `@umamusume_eng`.
- Tweet data via `https://api.fxtwitter.com/<handle>/status/<id>`; profiles via `https://api.fxtwitter.com/<handle>`.
- Translation: Gemini, model from env `GEMINI_MODEL` (default `gemini-2.5-flash`); all translation code lives in `supabase/functions/_shared/translate.ts`.
- Lockout: 5 wrong passcodes from one IP within 15 minutes → locked 15 minutes from the last failure.
- Uploads: JPG/PNG/WebP only, ≤ 5MB after client compression; client resizes longest side to 1600px.
- Soft delete: `deleted_at` on all three tables; trash keeps 30 days, then purge.
- Proof images: private bucket, signed URLs valid 1 hour.
- Worklog sheet id `1w-RnsChsVtOMnlryi_hcmSSNGZt0vZUnhf5Z6Hkunag`; tabs named `dd/MM - dd/MM` (Mon–Sun); header row label `Khung giờ / Ca`; Umaday label `Umaday của tuần này:`; empty cell marker `-`.
- Character shown only if it has an English name and an image; source priority official > ウマ娘.攻略.tools > umamusu.wiki > fandom.
- Daily keep-alive ping to Supabase; weekly scraper run.

## Review Focus

1. **X link variants** (`twitter.com`, `mobile.x.com`, `fxtwitter.com`, trailing `/photo/1`, `?s=20&t=…`) must all parse to the same handle+id; a profile link or garbage must give a clear Vietnamese error, not a crash. → tests in Task 5.
2. **Image-only or video tweets** (empty text) must save without calling Gemini and show "(Không có chữ)". → test in Task 5.
3. **Worklog unreachable** (sheet not shared, tab for the week missing, network error) must show "Chưa có lịch tuần này" / "Không đọc được Google Sheet", never a blank page. → tests in Task 4.
4. **Wrong / missing / locked passcode** must surface a distinct message for each (`Sai mã team`, `Bạn đã bị khóa, thử lại sau N phút`), and the UI must drop the stored passcode on `wrong`. → tests in Task 5 and Task 7.
5. **Phone photos** (HEIC, or > 5MB after compression) must be rejected client-side with a message before upload. → test in Task 8.

---

## File Structure

```
index.html                      noindex, root, fonts
vite.config.ts                  base from env VITE_BASE (default "/"), vitest config
src/main.tsx, src/App.tsx       router + layout + AnimatePresence
src/styles/global.css           CSS variables consumers, base styles
src/lib/theme.ts                theme model, presets, tokens, persistence
src/lib/schedule.ts             week tab naming, CSV parsing, worklog parsing, fetch
src/lib/passcode.ts             localStorage passcode helpers
src/lib/api.ts                  supabase client, read queries, callFn for Edge Functions
src/lib/image.ts                validate + compress images
src/lib/characters.ts           types + loaders for public/data/*.json
src/components/                 Layout, NavBar, ThemeToggle, LoadingScreen, Runner, PageTransition,
                                Modal, PasscodeDialog, PostCard, AddPostDialog, XTimeline, LockedImage
src/pages/                      Home, News, Permissions, ArtistPage, AddPermissionDialog, Details,
                                CharacterPage, ClassPage, Schedule, Settings, Trash
supabase/migrations/0001_init.sql
supabase/functions/_shared/     tweet.ts, translate.ts, auth.ts, http.ts (cors/json), db.ts
supabase/functions/<name>/index.ts   add-post, retranslate-post, upsert-artist, upload-proof,
                                list-proofs, delete-item, restore-item, purge-trash
scripts/scrape/                 index.ts, official.ts, tools.ts, wiki.ts, fandom.ts, merge.ts, classes.ts
scripts/scrape/fixtures/        saved HTML samples for tests
tests/                          mirrors src/, supabase/_shared, scripts
.github/workflows/              deploy.yml, scrape.yml, keepalive.yml
README.md                       Vietnamese setup guide
```

---

### Task 1: Project scaffold, layout and routes

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/components/Layout.tsx`, `src/components/NavBar.tsx`, `src/pages/*.tsx` (placeholder pages), `src/styles/global.css`, `.gitignore`, `.env.example`
- Test: `tests/App.test.tsx`

**Interfaces:**
- Produces: routes `/`, `/news`, `/permissions`, `/permissions/:handle`, `/details`, `/details/:slug`, `/class`, `/schedule`, `/settings`, `/trash`. `Layout` renders `NavBar` + `<Outlet/>`. Nav labels: `Trang chủ`, `News`, `Permissions`, `Details`, `Class`, `Lịch`, `Giao diện`.

- [ ] **Step 1:** `git init`; scaffold Vite React-TS in place; add deps listed in Tech Stack; scripts `dev`, `build`, `test` (`vitest run`), `scrape` (`tsx scripts/scrape/index.ts`). `.env.example` with `VITE_SUPABASE_URL=`, `VITE_SUPABASE_ANON_KEY=`, `VITE_BASE=/`.
- [ ] **Step 2: Write the failing test** — `renders all nav links`: render `<App/>` and assert each of the 7 labels is a link; `navigating to #/schedule shows Lịch heading`.
- [ ] **Step 3:** Run `npm test` → FAIL.
- [ ] **Step 4:** Implement App with `HashRouter`, Layout, placeholder pages each with an `<h1>`; noindex meta in `index.html`; `vite.config.ts` `base: process.env.VITE_BASE ?? "/"`.
- [ ] **Step 5:** `npm test` → PASS; `npm run build` → succeeds.
- [ ] **Step 6:** Commit `feat: scaffold app shell and routes`.

### Task 2: Theme system and Settings page

**Files:**
- Create: `src/lib/theme.ts`, `src/components/ThemeToggle.tsx`, `src/pages/Settings.tsx`
- Modify: `src/styles/global.css`, `src/main.tsx`
- Test: `tests/lib/theme.test.ts`, `tests/pages/Settings.test.tsx`

**Interfaces:**
- Produces:
  - `type ThemeColors = { primary: string; accent: string; background: string }`
  - `type PresetId = "pinkRose" | "sakura" | "nightRose" | "lavender"`
  - `type ThemeState = { mode: "light" | "dark" | "system"; preset: PresetId | "custom"; custom: ThemeColors }`
  - `PRESETS: Record<PresetId, { name: string; light: ThemeColors; dark: ThemeColors }>`
  - `DEFAULT_THEME: ThemeState` (`mode: "system"`, `preset: "pinkRose"`)
  - `resolveTokens(state: ThemeState, systemDark: boolean): Record<string, string>` returns CSS vars `--color-primary`, `--color-accent`, `--color-bg`, `--color-surface`, `--color-text`, `--color-muted`, `--color-border`
  - `loadTheme(): ThemeState`, `saveTheme(s: ThemeState): void`, `applyTheme(tokens): void` (sets on `document.documentElement`)
  - `useTheme(): [ThemeState, (s: ThemeState) => void]`

- [ ] **Step 1: Write failing tests** — `pinkRose light primary is #B66878`; `pinkRose light bg is #F8D9DF or lighter and text contrasts ≥ 4.5:1 with bg` (include a small `contrast(a,b)` helper in theme.ts, exported); `custom preset uses custom colors`; `system mode follows systemDark`; `loadTheme returns DEFAULT_THEME on corrupt localStorage JSON`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement theme.ts; surface/text/muted/border derived from the three colors (light/dark aware). Night Rose dark-first; Sakura and Lavender light pastel.
- [ ] **Step 4:** Settings page: 4 preset cards with live swatches, custom color pickers (`<input type="color">`) with preview, `Khôi phục mặc định` button; ThemeToggle cycles light → dark → system in NavBar. Test: `clicking Night Rose card sets --color-bg on html`.
- [ ] **Step 5:** Run → PASS. Commit `feat: theme presets, custom theme, dark/light`.

### Task 3: Page transitions and loading screen

**Files:**
- Create: `src/components/PageTransition.tsx`, `src/components/LoadingScreen.tsx`, `src/components/Runner.tsx`, `src/lib/useDelayedFlag.ts`, `public/loading/runner.svg`
- Modify: `src/App.tsx`
- Test: `tests/components/LoadingScreen.test.tsx`, `tests/lib/useDelayedFlag.test.ts`

**Interfaces:**
- Produces: `useDelayedFlag(active: boolean, delayMs = 300): boolean` (true only after `active` stays true for `delayMs`); `<LoadingScreen visible: boolean label?: string />`; `<PageTransition>` wraps route element (keyed by `location.pathname`).

- [ ] **Step 1: Failing tests** — `useDelayedFlag stays false before 300ms and true after` (fake timers); `returns false immediately when active becomes false`; `LoadingScreen renders runner image and "Đang tải…"`; `with reduced motion, runner has no animation class`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Runner: `<img src={import.meta.env.BASE_URL + "loading/runner.svg"}>` moving across a track via CSS keyframes, bobbing; progress bar. `runner.svg` = an original simple chibi horse-girl silhouette in rose colors (no Cygames assets). Initial app load shows LoadingScreen until fonts + first route ready. PageTransition: framer-motion fade + 12px slide, 0.3s; `useReducedMotion()` → opacity only.
- [ ] **Step 4:** Run → PASS. Commit `feat: page transitions and chibi loading screen`.

### Task 4: Lịch (worklog) + "Hôm nay ai trực"

**Files:**
- Create: `src/lib/schedule.ts`, `src/pages/Schedule.tsx`, `src/components/TodayOnDuty.tsx`
- Test: `tests/lib/schedule.test.ts`, `tests/pages/Schedule.test.tsx`

**Interfaces:**
- Produces:
  - `weekStart(d: Date): Date` (Monday 00:00 local)
  - `weekTabName(d: Date): string` → `"07/12 - 13/12"`
  - `parseCsv(text: string): string[][]`
  - `type Worklog = { title: string; days: string[]; slots: { label: string; cells: string[] }[]; umaday: string }`
  - `parseWorklog(rows: string[][]): Worklog | null`
  - `fetchWorklog(d: Date, fetchFn = fetch): Promise<{ status: "ok"; data: Worklog } | { status: "missing" } | { status: "error" }>` — URL `https://docs.google.com/spreadsheets/d/<id>/gviz/tq?tqx=out:csv&sheet=<encodeURIComponent(tab)>`. gviz returns the first sheet when the name is unknown, so treat as `missing` when the parsed `title` doesn't contain the week's start date `dd/MM/yyyy`; HTML response (not shared) → `error`.
  - `dayIndex(d: Date): number` (Mon=0 … Sun=6, Sun column = "Umaday")
  - `TodayOnDuty` shows today's slots.

- [ ] **Step 1: Failing tests** — `weekTabName(2026-12-09) === "07/12 - 13/12"`; `weekTabName(2026-12-31) === "28/12 - 03/01"`; `weekTabName(2027-01-03) === "28/12 - 03/01"`; `parseCsv handles quoted commas and newlines`; `parseWorklog` on fixture rows (copy the real sheet: title `Worklog 07/12/2026 - 13/12/2026`, header `Khung giờ / Ca, Thứ 2…Thứ 7, Umaday`, rows 7h/10h/17h/19h with Merlin/Chrono/-/Manhh, `Umaday của tuần này:`) returns 4 slots, 7 days, short rows padded with `""`; `parseWorklog returns null when header label absent`; `fetchWorklog returns error on HTML body`; `returns missing when title week mismatches`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement schedule.ts. Find header row by first cell trimmed === `Khung giờ / Ca`; slots = following non-empty rows until a blank row or the Umaday label; Umaday = value in same row after label, else next non-empty cell.
- [ ] **Step 4:** Schedule page: table, today column highlighted, current/next slot highlighted (slot hour parsed from `(\d+)h` in label, use the one in parentheses if present), `-` cells muted, `◀ Tuần trước` / `Tuần sau ▶`, `Chỉ xem ca của tôi` select (names collected from cells; `localStorage` key `lyc.myName`), `Mở Google Sheet` link, states `Chưa có lịch tuần này` / `Không đọc được Google Sheet (kiểm tra quyền chia sẻ)`. Test page with mocked fetch for the three states.
- [ ] **Step 5:** Run → PASS. Commit `feat: worklog schedule page`.

### Task 5: Supabase schema and shared Edge logic

**Files:**
- Create: `supabase/config.toml`, `supabase/migrations/0001_init.sql`, `supabase/functions/_shared/{tweet,translate,auth,http,db}.ts`
- Test: `tests/edge/tweet.test.ts`, `tests/edge/translate.test.ts`, `tests/edge/auth.test.ts`

**Interfaces:**
- SQL: tables per spec §8 plus `deleted_at timestamptz`, `posts.translation_status text check in ('pending','done','failed') default 'pending'`, `posts.tweet_id` unique where not null (partial unique index), `artists.handle` unique lower-case; view `artist_summary` (artist cols + `proof_count` of non-deleted proofs + `last_proof_at`); table `passcode_failures(ip text, at timestamptz)`. RLS on: `select` for `anon` on `artists`, `posts`, `artist_summary` where `deleted_at is null`; **no** anon select on `permission_proofs` or `passcode_failures`; no anon insert/update/delete anywhere. Private bucket `proofs`.
- `_shared/tweet.ts`:
  - `parseTweetUrl(url: string): { handle: string; id: string } | null`
  - `parseProfileUrl(url: string): string | null` (handle, lower-cased; rejects `/status/` links and reserved paths `home`, `i`, `search`, `explore`)
  - `type TweetData = { id; handle; authorName; text; postedAt: string; media: { type: "photo" | "video" | "gif"; url: string; thumb: string }[]; url: string }`
  - `mapFxTweet(json: unknown): TweetData` ; `fetchTweet(handle, id, fetchFn = fetch): Promise<TweetData>` ; `fetchProfile(handle, fetchFn = fetch): Promise<{ handle; displayName; avatarUrl }>`
- `_shared/translate.ts`: `buildPrompt(text: string): string`; `translateToVi(text: string, opts: { apiKey: string; model?: string; fetchFn?: typeof fetch }): Promise<string>` (empty/whitespace text → returns `""` without calling fetch; throws `TranslateError("quota" | "failed")`, quota = HTTP 429).
- `_shared/auth.ts`: `lockRemainingSec(failures: Date[], now: Date): number`; `checkPasscode(given: string | null, expected: string, failures: Date[], now: Date): { ok: true } | { ok: false; reason: "missing" | "wrong" | "locked"; retryAfterSec?: number }`; plus `verifyRequest(req, db): Promise<Response | null>` that loads failures for the IP (`x-forwarded-for` first value), records a failure on `wrong`, returns a 401/429 JSON Response or null when OK.
- `_shared/http.ts`: `json(body, status = 200): Response` with CORS headers allowing `x-team-passcode`; `handleOptions(req): Response | null`; error body shape `{ error: string; message: string }` (message in Vietnamese).

- [ ] **Step 1: Failing tests** — tweet: same `{handle:"nd_dokutokage", id:"123"}` for `https://x.com/ND_dokutokage/status/123`, `https://twitter.com/ND_dokutokage/status/123?s=20&t=x`, `https://mobile.x.com/ND_dokutokage/status/123/photo/1`, `https://fxtwitter.com/ND_dokutokage/status/123`; `null` for `https://x.com/ND_dokutokage`, `hello`; `parseProfileUrl("https://x.com/ND_dokutokage") === "nd_dokutokage"`, `parseProfileUrl("https://x.com/home") === null`; `mapFxTweet` on fixture JSON (photo tweet and video tweet, save under `tests/edge/fixtures/`) maps media types and ISO `postedAt`. Translate: `empty text returns "" and fetch not called`; `prompt contains "tiếng Việt" and the source text`; `429 throws TranslateError quota`. Auth: `4 failures in 15 min → not locked`; `5 failures → locked, retryAfter = 15min - (now - last)`; `failures older than 15 min ignored`; `missing passcode → missing`; `wrong → wrong`; `locked even if passcode correct`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Shared files must use only web-standard APIs (no `Deno.*`) so Vitest can import them; `db.ts` (the only Deno-specific file) creates a service-role client from `Deno.env`. Gemini call: `POST https://generativelanguage.googleapis.com/v1beta/models/<model>:generateContent?key=<apiKey>`, read `candidates[0].content.parts[0].text`. Prompt (exact copy):
  ```
  Dịch bài đăng X sau sang tiếng Việt tự nhiên, giọng thân thiện như fanpage. Giữ nguyên tên nhân vật Uma Musume theo tên tiếng Anh phổ biến trong cộng đồng, giữ nguyên hashtag, emoji, link. Chỉ trả về bản dịch, không giải thích.

  ---
  {text}
  ```
- [ ] **Step 4:** Run → PASS. Commit `feat: supabase schema and shared edge logic`.

### Task 6: Edge Functions

**Files:**
- Create: `supabase/functions/{add-post,retranslate-post,upsert-artist,upload-proof,list-proofs,delete-item,restore-item,purge-trash}/index.ts`

**Interfaces:**
- Consumes: Task 5 shared modules.
- Produces (all POST JSON, all require the passcode, all return `{error,message}` on failure):
  - `add-post` `{ url: string; source: "uma_jp" | "uma_en" | "artist"; artistHandle?: string; addedBy?: string; manual?: { text: string; mediaUrls?: string[] } }` → `{ post }`. Enforces handle = `uma_musu` / `umamusume_eng` / `artistHandle`, else `{error:"wrong_source", message:"Link này không thuộc tài khoản @…"}`. Duplicate tweet_id → returns existing post. Translation failure → saves with `translation_status` `failed`, still 200.
  - `retranslate-post` `{ id; textVi?: string }` → `{ post }` (with `textVi`: manual edit, status `done`).
  - `upsert-artist` `{ url: string; displayName?: string }` → `{ artist }` (profile via FxTwitter; FxTwitter failure → create with handle as name).
  - `upload-proof` multipart: `artistUrl`, `note`, `uploadedBy`, `files[]` → `{ artist, proofs }`. Rejects non JPG/PNG/WebP or > 5MB per file. Path `proofs/<handle>/<uuid>.<ext>`.
  - `list-proofs` `{ handle }` → `{ proofs: { id, note, uploadedBy, createdAt, url }[] }` (signed URL 3600s).
  - `delete-item` / `restore-item` `{ table: "posts" | "permission_proofs" | "artists"; id }` → `{ ok: true }`. Deleting an artist with live proofs → `{error:"has_proofs"}`.
  - `purge-trash` (called by keepalive workflow with passcode) hard-deletes rows + storage objects with `deleted_at < now() - 30 days`.
  - `restore-item` also accepts `{ list: true }` → `{ items: { table; id; label; deletedAt }[] }` (all soft-deleted rows, for the Trash page).

- [ ] **Step 1:** Implement each function as a thin handler: `handleOptions` → `verifyRequest` → validate body → shared logic → `json()`.
- [ ] **Step 2:** Verify by type-checking: `npx tsc --noEmit -p supabase/functions` (add a tsconfig there with `lib: ["dom","esnext"]`, `allowImportingTsExtensions`) → no errors. Live verification happens in Task 11 after the user creates the Supabase project.
- [ ] **Step 3:** Commit `feat: edge functions`.

### Task 7: Frontend data layer + News page

**Files:**
- Create: `src/lib/passcode.ts`, `src/lib/api.ts`, `src/components/{Modal,PasscodeDialog,PostCard,AddPostDialog,XTimeline}.tsx`, `src/pages/News.tsx`
- Test: `tests/lib/api.test.ts`, `tests/pages/News.test.tsx`

**Interfaces:**
- Produces:
  - `getPasscode(): string | null`, `setPasscode(p: string): void`, `clearPasscode(): void`
  - `type Post = { id; source; artistId: string | null; tweetId: string | null; tweetUrl: string | null; authorHandle; textOriginal; textVi; translationStatus: "pending" | "done" | "failed"; media: TweetData["media"]; postedAt; addedBy; createdAt }`
  - `type Artist = { id; handle; displayName; avatarUrl; xUrl; proofCount: number; lastProofAt: string | null }`
  - `class ApiError extends Error { code: string }`
  - `callFn<T>(name: string, body: object | FormData): Promise<T>` — adds `x-team-passcode`; on `wrong` → `clearPasscode()`; throws `ApiError` with server `message`.
  - `listPosts(source: Post["source"], artistId?: string): Promise<Post[]>` (newest `postedAt` first), `listArtists(): Promise<Artist[]>`, `getArtist(handle): Promise<Artist | null>`
  - `useRequirePasscode(): () => Promise<boolean>` opens PasscodeDialog when none stored.
  - `<AddPostDialog source artistHandle? onAdded(post) />`, `<PostCard post onChanged />`, `<XTimeline handle />` (loads `https://platform.twitter.com/widgets.js` once; after 5s with no iframe shows `Mở @handle trên X` link).

- [ ] **Step 1: Failing tests** — api: `callFn sends x-team-passcode`; `on error wrong it clears stored passcode and throws ApiError code wrong`; `locked error message passes through`. News: `shows two tabs Uma Musume JP / Uma Musume EN`; `renders posts with original and Vietnamese text`; `post with translationStatus failed shows Dịch lại button`; `empty text post shows (Không có chữ)`; `AddPostDialog shows server message for wrong_source`; `when FxTwitter fails (error tweet_unavailable) dialog offers manual text entry`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement (supabase-js client from `VITE_SUPABASE_*`; map snake_case → camelCase in api.ts). PostCard: media grid, original text collapsible, Vietnamese text prominent, `Dịch lại`, `Sửa bản dịch`, `Xóa` (soft), link to X, relative time in Vietnamese.
- [ ] **Step 4:** Run → PASS. Commit `feat: news page with add-by-link and translation`.

### Task 8: Permissions, artist page, trash

**Files:**
- Create: `src/lib/image.ts`, `src/components/LockedImage.tsx`, `src/pages/{Permissions,ArtistPage,AddPermissionDialog,Trash}.tsx`
- Test: `tests/lib/image.test.ts`, `tests/pages/Permissions.test.tsx`

**Interfaces:**
- Consumes: Task 7 api, `AddPostDialog`, `PostCard`, `XTimeline`.
- Produces: `validateImage(file: File): string | null` (Vietnamese error or null); `compressImage(file: File, maxDim = 1600): Promise<Blob>` (canvas → WebP 0.85; output > 5MB → error `Ảnh quá lớn sau khi nén (tối đa 5MB)`).

- [ ] **Step 1: Failing tests** — `validateImage rejects image/heic with message mentioning JPG/PNG/WebP`; `accepts image/png`; Permissions: `lists artists with proof count`; `search filters by handle and name`; `AddPermissionDialog rejects profile link that is a status link`; `ArtistPage without passcode shows "Nhập mã team để xem" instead of images`; `with passcode calls list-proofs and renders images`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. AddPermissionDialog: X profile link, multiple images (drop, picker, paste), note, uploader name (remembered in `lyc.myName`), preview thumbnails, upload progress. ArtistPage: header (avatar, name, @handle, link X), proofs gallery with lightbox, translated posts (`AddPostDialog source="artist"`), XTimeline. Trash page (`/trash`, linked from Settings): list soft-deleted items with `Khôi phục`, note "Tự xóa vĩnh viễn sau 30 ngày".
- [ ] **Step 4:** Run → PASS. Commit `feat: permissions, artist pages, trash`.

### Task 9: Character scraper (Details + Class data)

**Files:**
- Create: `scripts/scrape/{index,official,tools,wiki,fandom,merge,classes,http}.ts`, `scripts/scrape/fixtures/*.html`, `src/lib/characters.ts`, `public/data/characters.json`, `public/data/classes.json`
- Test: `tests/scrape/*.test.ts`

**Interfaces:**
- Produces (`src/lib/characters.ts`, shared by scraper and UI):
  - `type Character = { slug: string; nameEn: string; nameJp?: string; image: string; voiceActor?: string; birthday?: string; height?: string; threeSizes?: string; dorm?: string; schoolClass?: string; year?: string; profile?: string; sources: { name: "official" | "tools" | "wiki" | "fandom"; url: string }[] }`
  - `type ClassGroup = { year: string; className: string; members: string[] /* slugs */ }`
  - `slugify(nameEn: string): string`; `loadCharacters(): Promise<Character[]>`; `loadClasses(): Promise<ClassGroup[]>`
  - Each source module: `scrapeX(fetchHtml: (url: string) => Promise<string>): Promise<Partial<Character>[]>`; `merge(perSource: Record<SourceName, Partial<Character>[]>, previous: Character[]): Character[]`; `scrapeClasses(fetchHtml): Promise<ClassGroup[]>`.

- [ ] **Step 1:** For each source, fetch one list page and one or two detail pages once and save to `fixtures/` (only to inspect structure; respect robots.txt, 1 request/second, UA `KenhLiveInternalBot/1.0`). If a source's content is JS-rendered (likely umamusume.com), look for its JSON/API endpoint in the page and save that instead.
- [ ] **Step 2: Failing tests** — per source: parses fixture into ≥ 1 character with `nameEn`; merge: `official fields win over tools/wiki/fandom`; `characters without image or nameEn are dropped`; `source that failed (empty array) keeps previous data for its fields`; `slugify("Special Week") === "special-week"`; classes: fixture → groups with year, className, member slugs.
- [ ] **Step 3:** Run → FAIL.
- [ ] **Step 4:** Implement with cheerio. Name matching normalizes case, spaces, punctuation. Images: keep source URLs; `index.ts` HEADs each image with no referer and, if blocked (403), downloads a ≤ 300px thumbnail into `public/data/img/<slug>.webp` and rewrites `image`.
- [ ] **Step 5:** Run → PASS. Run `npm run scrape` → writes both JSON files with > 50 characters. Commit `feat: character and class scraper` including the JSON.

### Task 10: Details, Class and Home pages

**Files:**
- Create: `src/pages/{Details,CharacterPage,ClassPage,Home}.tsx`
- Test: `tests/pages/Details.test.tsx`, `tests/pages/Home.test.tsx`

- [ ] **Step 1: Failing tests** — Details: `search "special" shows Special Week`; `filter by dorm`; CharacterPage: `shows source links`; `missing image falls back to placeholder`; Class: `groups by year then class, member click navigates to /details/<slug>`; Home: `shows TodayOnDuty and 5 latest posts` (mocked).
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Card grid with hover lift; CharacterPage with info table; Home greeting `Chào mừng về Kênh Live của Loves Only You`, shortcut tiles, TodayOnDuty, latest posts across both News sources.
- [ ] **Step 4:** Run → PASS. Commit `feat: details, class and home pages`.

### Task 11: Deployment workflows and setup guide

**Files:**
- Create: `.github/workflows/{deploy,scrape,keepalive}.yml`, `README.md`

- [ ] **Step 1:** `deploy.yml`: on push `main` → `npm ci`, `npm test`, `npm run build` with `VITE_BASE=/${{ github.event.repository.name }}/` and `VITE_SUPABASE_*` from repo variables → `actions/deploy-pages`.
- [ ] **Step 2:** `scrape.yml`: weekly (`0 3 * * 1`) + manual → `npm run scrape` → commit JSON if changed (`contents: write`).
- [ ] **Step 3:** `keepalive.yml`: daily → `curl` the REST endpoint `artists?select=id&limit=1` with anon key; and `purge-trash` with secret `TEAM_PASSCODE`.
- [ ] **Step 4:** README (Vietnamese), step by step with screenshots-placeholders: create GitHub repo + push; enable Pages (Source: GitHub Actions); create Supabase project; run `supabase/migrations/0001_init.sql` in SQL editor; install Supabase CLI and `supabase functions deploy` each function; `supabase secrets set GEMINI_API_KEY=… TEAM_PASSCODE=…`; get Gemini key at Google AI Studio; set repo variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and secret `TEAM_PASSCODE`; share the worklog sheet as viewer-by-link; replace `public/loading/runner.svg` with a permitted chibi image.
- [ ] **Step 5:** Verify: `npm test` all PASS, `npm run build` OK, `npx vite preview` and click through every page in the browser (Lịch shows real data once the sheet is shared). After the user has set up Supabase: add one JP post by link, one permission with an image, view proofs with passcode, delete + restore. Commit `chore: deployment workflows and setup guide`.
