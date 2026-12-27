# figma-make-app

React + Vite + Tailwind CSS project running inside Figma Make.

## Development Server

A Vite development server is **already running** on `$PORT` (default 8443). You don't need to start it manually.

- Preview URL: The user can access the running app through the preview panel
- Hot reload: Changes to source files are reflected immediately

## Project Structure

This is the canonical project structure. Start with task-relevant files below. Only follow imports or inspect other files when required, when a documented path is missing, or when the repository contradicts this guide.

- `src/main.tsx` - React entrypoint; imports `src/index.css` and mounts `src/App.tsx` into the `#root` element
- `src/App.tsx` - Primary application component and the usual starting point for UI work
- `src/index.css` - Global CSS entrypoint and Tailwind CSS v4 import
- `index.html` - Vite HTML shell containing the `#root` element and loading `src/main.tsx`
- `package.json` - Project dependencies and the Vite build, development, preview, and formatting scripts
- `vite.config.ts` - Vite configuration with React, Tailwind CSS v4, and Figma Make plugins plus the `@` alias for `src`
- `.mise.toml` - Toolchain versions for Node.js and pnpm

## Dependencies

- Runtime: React 19 and React DOM 19
- Styling: Tailwind CSS v4 with the `@tailwindcss/vite` plugin
- Build tooling: Vite 8, TypeScript 5.7, and `@vitejs/plugin-react`
- Formatting: oxfmt

## Styling

This project uses **Tailwind CSS v4** through the `@tailwindcss/vite` plugin configured in `vite.config.ts`. `src/index.css` imports Tailwind with `@import 'tailwindcss';`. Use Tailwind utility classes directly in JSX and put global CSS or Tailwind v4 theme customization in `src/index.css`. This scaffold does not need a Tailwind config file or PostCSS config.

`src/main.tsx` imports `src/index.css`, so global font wiring belongs in `src/index.css`. Keep CSS `@import` statements first, then add any `@font-face` rules and font-family defaults there.

Tailwind emits utility classes in `@layer utilities`, and CSS outside any cascade layer overrides every layer regardless of specificity. Put global element styles, such as resets and defaults for `body`, headings, `button`, or `input`, inside `@layer base { ... }` so utility classes on those elements still apply. Tailwind's Preflight already applies `box-sizing: border-box`, removes default margins, and sets `font: inherit` on form controls, so do not repeat those rules.

## NutriMate additions

- `src/data/*.json` — the app's food database (dishes, ingredients, allergens, conditions, drugs, medical rules), converted once from the team's Excel file. Edit these JSON files directly to add or fix data; `src/data/index.ts` holds the types. A dish's `nutrition` is the sum of its `recipe` ingredients (per 100 g × grams / 100).
- Dish photos (built-in DB): the `image` field in `foods.json` holds an `https://` link to the image file (or `/images/dishes/<code>.webp` in `public/`, stored outside Git LFS). Bulk-fill with `pnpm anh:xuat` → fill the `link_anh` column of `anh-mon.csv` in Excel/Sheets → `pnpm anh:nhap anh-mon.csv` (`scripts/anh-mon.mjs` validates links, converts Wikimedia `File:` pages to file links, writes nothing if any row is wrong). The service worker keeps external images for offline use and refreshes them in the background; a broken link falls back to a stock photo (`src/main.tsx`).
- `src/logic/nutrition.ts` — BMI (Asian cut-offs), BMR (Mifflin-St Jeor), TDEE, Goal Setter with safety limits.
- `src/logic/menu.ts` — weekly shopping list (print to PDF) and share-link encoding (dish codes only, no health data).
- `src/logic/assistant.ts` — hybrid NLP, offline part: nlp.js intent classifier trained in the browser (lazy-loaded). Add example sentences to `CORPUS`; When online, questions go to Gemini first; app actions (`APP_ACTIONS` in `App.tsx`: add/remove dish, navigation, PDF, share, help) always run locally; offline, or when Gemini fails, the local NLP answers.
- `src/logic/text.ts` — accent-insensitive Vietnamese search (`foldVi`, `searchScore`): unaccented queries match any accents ("ga nuong" → Gà nướng), accented queries match exactly, dish-name matches rank above ingredient matches. Used by every dish list.
- Menu slots: `scheduledDrops["<day>-main-<i>"] === ''` means the user removed that main meal (the default dish is not shown again); the slot shows "+ Thêm món".
- `src/logic/ruleEngine.ts` — medical rule engine, runs fully in the browser; health profile never leaves the device.
- `src/api/chat.ts` — client for the chatbot; calls same-origin `/api/chat` (disabled on figma.site, override with `VITE_CHAT_API_URL`).
- `api/chat.ts` — Vercel serverless function (Gemini proxy). The web sends the dish catalog already filtered by the rule engine; Gemini may only suggest those dishes and marks them as `[[M001]]`, which the chat renders as draggable dish cards. The whole repo deploys as one Vercel project (`vercel.json`); see `server/README.md`. Figma Make ignores `api/` and `server/`.
- `public/sw.js`, `public/manifest.webmanifest`, `src/pwa.ts` — offline PWA: the service worker caches the app shell, hashed assets, bundled fonts (`@fontsource/be-vietnam-pro`) and dish photos; `/api/*` is never cached. Registered only in production builds outside Figma Make. The `nutrimate-offline-precache` plugin in `vite.config.ts` writes every built file into `PRECACHE` in `dist/sw.js`, so the whole app (including the nlp.js chunk) is saved on install; each build gets a new `BUILD` hash. Bump `VERSION` in `sw.js` only when changing its caching logic. If nlp.js cannot load, `quickInterpret` in `App.tsx` matches common commands by keyword.
- `src/storage/userData.ts` — the user's own data in IndexedDB (device only, works offline): dishes `M9001…`, ingredients `NL9001…`, images (any dish code or `cover`, compressed to WebP), hidden built-in dishes; JSON backup export/import. `setUserCatalog` in `src/data/index.ts` merges them into `dishes` / `ingredients`; `applyUserData` in `App.tsx` reloads them.
- `src/components/DishEditor.tsx` — create/edit dish form. A dish is always built from ingredients (`deriveDish` sums nutrition, allergens and tags) so the rule engine checks it; missing ingredients are created in the form. Gemini fills an ingredient or a whole dish via `api/chat.ts` tasks `ingredient` / `dish` (JSON output, values validated on the server). Chat "tạo món …" opens the form.
- Share links carry user dishes (name, nutrition, allergens, tags) so the recipient sees them; applying imports them.
- `server/` — local dev runner (`server/dev.ts`), `.env.example` and deploy guide for the chatbot.
- `src/logic/diet.ts`, `src/logic/lunar.ts` — diets and religious food rules (vegan, lacto-ovo, lunar-calendar fast days, no pungent vegetables, Halal, Kosher, Hindu, meatless Friday). Ingredient origin is inferred from the accented ingredient name (`sourcesOf`), so user ingredients work too. Profile field `diets` (comma list of `DietKey`) and `lunarPlan` ('2' | '4' | '10'); day-based rules use the day open in the menu.
- Meals with several dishes: first dish at `<day>-main-i`, extras at `<day>-main-i-x1…x6`; helpers `mealNames` / `withMeal` / `setMeal` in `App.tsx`. `src/logic/combo.ts` builds meal combos (rice + main + soup/veg + fruit or yogurt dessert).
- `src/logic/profileTransfer.ts` — move the profile to another device without a server: `.json` profile file (with cover image) or a pasteable code `NMHS1.<base64url>`; `readProfile` whitelists every field. UI: Hồ sơ → Quyền riêng tư (button "Xuất / nhập hồ sơ" in the profile header). Full backup (menu, weights, user dishes) stays in Settings.
