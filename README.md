# Testimonials

A shared daily testimonial tracker: Civilian and Army counts, automatic daily totals, calculated In Bank, locations, recorded-date picker, and collection analytics.

## Shared data

The public site can be viewed by anyone. Sign in with ChatGPT to edit the single shared record. All signed-in visitors to this public app may edit it. Changes are saved to a small Cloudflare D1 database through the server; browser storage only retains unsaved edits during connection failures. No passwords or API keys are embedded in the browser.

Conflicting edits to the same day are rejected rather than silently overwriting another person's work. Distinct dates save independently. A conflicting local entry is retained on that device for review. Other viewers refresh every eight seconds when they are not editing.

Collected, Edited and Posted are editable. In Bank = Collected − Edited. Validation requires Posted ≤ Edited ≤ Collected. Dates start December 1, 2026; new dates appear automatically using India time. There is no manual Add date button.

## Build and deployment

No runtime dependencies. Node 20 or later and Python 3 are used for local checks.

```sh
node scripts/build.mjs
node scripts/validate-artifact.mjs
node --test tests/api.test.mjs
```

The Sites hosting manifest provisions D1. Ordered schema migrations are under `drizzle/`; they are applied by the hosting service at publication, never during requests. The Worker serves the frontend and API together. GitHub hosts the source; the live app runs on Sites / Cloudflare because GitHub Pages cannot execute a shared-write backend.

`app-fragment.html` contains the UI source. `page-head.html`, `page-tail.html` and `sync.js` adapt it for the public shared app. `worker/api.js` enforces authentication, validation, same-origin writes and revision checks. The source includes no production records.
