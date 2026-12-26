# Speed and the installable app (Prompt 7)

Measured with Lighthouse 12, mobile, simulated throttling (default Slow 4G + 4× CPU), one run per page, against
**https://www.chittomitho.com** on 26 December 2026, before and after the Prompt 7 changes (commit `928e939`).

Run Lighthouse again with:

```
CHROME_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe" npx lighthouse@12 https://www.chittomitho.com/food \
  --only-categories=performance,accessibility,best-practices,seo --form-factor=mobile \
  --screenEmulation.mobile=true --throttling-method=simulate --output=json --output-path=./food.json --chrome-flags="--headless=new --no-sandbox"
```

## Before and after

| Page | Score (perf / a11y / best / SEO) | LCP | TBT | CLS | Page weight | JS | HTML (uncompressed) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/` before | 54 / 100 / 100 / 100 | 3.26 s | 7.1 s | 0 | 497 KiB | 211 KiB | 229 KB |
| `/` after | 55 / 100 / 100 / 100 | 3.24 s | 8.3 s | 0 | 494 KiB | 207 KiB | 230 KB |
| `/food` before | 42 / 100 / 100 / 92 | 5.24 s | 9.9 s | 0 | 375 KiB | 213 KiB | 485 KB |
| `/food` after | **54** / 100 / 100 / 100 | **3.30 s** | 9.4 s | 0 | 406 KiB | 214 KiB | **281 KB (−42%)** |
| `/p/saze-restro` before | 54 / 100 / 100 / 100 | 3.37 s | 9.5 s | 0 | 484 KiB | 210 KiB | 496 KB |
| `/p/saze-restro` after | 55 / 100 / 100 / 100 | 3.23 s | 10.1 s | 0 | 486 KiB | 211 KiB | 497 KB |
| `/basket` before | 58 / 100 / 100 / 69¹ | 2.99 s | 9.5 s | 0.009 | 338 KiB | 212 KiB | 81 KB |
| `/basket` after | 59 / 100 / 100 / 69¹ | 2.86 s | 8.4 s | 0.009 | 339 KiB | 213 KiB | 82 KB |

¹ `/basket` asks search engines to leave it out (noindex), which Lighthouse counts against its SEO score on purpose.

**TBT is the noisy number here.** The same unchanged home page read 7.1 s before and 8.3 s after; on a shared Windows
machine the simulated 4× CPU slowdown swings by a second or more between runs. Treat the TBT column as "about 8–10 s on
this machine" rather than as a change. LCP on `/food` (5.2 s → 3.3 s) and the HTML weight are the numbers that actually
moved, and both come from the one change that was made on that page.

## What changed

- **`/food` sends the menu once, not twice.** The page used to hand the browser every café item for the list *and* a
  second copy of every orderable item (cafés, bakery, gift shop) for the search. Now one list goes over, and
  `FoodBrowser` works out which items belong to the cafés it lists. The flight payload went from 407 KB to 213 KB and
  the whole HTML from 485 KB to 281 KB.
- **Menu rows stop carrying columns no page reads.** `getMenu` no longer selects `sort_order`, `created_at` or
  `is_featured` for the browser.
- **The dish detail sheet is downloaded only when a dish is opened** (`next/dynamic` in `AddToBasket` and `ItemRow`).
- **Service worker** (`public/sw.js`, registered by `src/components/ServiceWorker.tsx`): a page is always fetched from
  the network, and shows `/offline` (phone and WhatsApp buttons — both work on a phone signal without data) when there
  is none. Only the site's own hashed static files and pictures are kept. Never cached: any page's HTML, the basket,
  the admin, the API, "order again", or any address with a query. Prices, hours and sold-out dishes are therefore
  always the ones on the server.
- **"Add to home screen" hint** (`src/components/InstallHint.tsx`): appears only after an order was actually sent
  (the order forms set `cm-order-sent`), uses the browser's own install prompt where there is one, and "Don't show
  again" keeps it away for good (`cm-install-hint-off`). Hidden when the site is already running as an installed app.
- **Reduced motion** (`src/app/globals.css`): every animation and transition stops under
  `prefers-reduced-motion: reduce`, on top of the `motion-safe:` classes the components already used.
- **Robots**: `/offline` is disallowed, so the offline page never reaches an index.

## Where the weight still is

The plan's targets — Lighthouse mobile 90+, LCP under 2.5 s, INP under 200 ms — are **not met on this machine**:
performance sits at about 55, LCP at about 3.2 s and TBT at 8–10 s. Best Practices, Accessibility and SEO are 100
(apart from the basket's deliberate noindex).

Measured on `/p/saze-restro` (497 KB, the heaviest page):

- **250 KB is the server-rendered menu** — 151 items with their names, descriptions, prices and pictures. This is the
  text Google needs, so it stays.
- **231 KB is scripts**, most of it React's own payload for the same 151 rows (one client component per dish) and the
  two JSON-LD blocks, which React sends both as the script in the page and as data for hydration (~30 KB for the Menu
  data alone).
- **JS is ~210 KB on every page** whatever is on it: React 19 + the Next runtime + next-intl + the header, basket bar
  and cookie notice.

The next real step would be turning a menu row into a server component with only the add button as a client island
(so 151 items stop being 151 client components), and trimming the Menu JSON-LD so it is not sent twice. Neither was
done here; both are larger than the rest of this prompt.

## Checked, against the live site and a local production build

- Service worker: registered and active on the live site after the first visit (`cm-v1`, holding `/offline` and the
  two icons). With the local production server stopped mid-session, navigating to `/food` brought up the offline
  page — "You are offline", two phone links and the WhatsApp buttons. So the fallback is the worker's, not the
  browser's cache.
- Pages are never cached: a navigation always goes to the network first, so prices, hours and sold-out dishes come
  from the server; the offline page is only the fallback when the network is gone.
- "Add to home screen" hint (driven with a headless browser on the live site): hidden with an empty phone; shown once
  `cm-order-sent` is set, with the browser's own install prompt or the "where the menu is" line; and after "Don't
  show again" it stays gone on the next load (`cm-install-hint-off` written).
- `/offline` returns 200, is disallowed in `robots.txt` and is not in the sitemap; `sw.js` is served (200) and
  registers only in production.
- E2E on the built site: customer journey 38/38 in English and Nepali, menu text 14/17 (the three failures are the
  missing grocery Rice rows, not this work), SEO 408/408.
