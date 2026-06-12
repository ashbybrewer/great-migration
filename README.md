# The Great Migration

*Wing III · The American Ground · The War Room Atlas · 1910–1970*

**[▶ Open the live visualization](https://ashbybrewer.github.io/great-migration/)**

The Black South rendered as a population dot field — thinning decade by decade as the migrant streams rise and the northern arrival constellations ignite.

## What you're looking at

One dot per 10,000 people, placed by historical settlement cluster inside real state borders from census tables across 28 states. Migrant streams rise from thirteen distributed origins toward Chicago, Detroit, New York, Los Angeles; on-map markers carry events from Tulsa and Emmett Till to the Harlem Renaissance and Motown; twelve sourced city ledgers and cultural dossiers run alongside — Armstrong's Illinois Central ticket to the Bronx in '73. The share chart ends in the reversal toward Atlanta, Houston — and Nashville.

## How to explore

Step through the decades and watch the field thin in the South as the constellations ignite in the North. Click events and city ledgers for the sourced detail.

## Sourced vs. modeled

Every figure on the board is labeled for what it is. Archival and census-derived numbers carry **SOURCED**; constructed indices, interpolations, and forecasts carry **MODELED**. The line is never blurred.

## Build

The entire piece is one self-contained `index.html` — React 18 and all data inlined, only fonts load from a CDN. No servers, no API keys, no install. Open it anywhere, it runs forever.

The original JSX source lives in `src/`. To rebuild from source, use the esbuild pipeline in [war-room-atlas](https://github.com/ashbybrewer/war-room-atlas):

```
node build/build.mjs src/<file>.jsx
```

## Authorship

Designed and directed by **William Brewer** (Nashville, Tennessee). Built in collaboration with AI (Anthropic's Claude). The research direction, historical judgment, error-catching, and product decisions are the human contribution — the framing says so honestly, because that honesty is the point.

Part of [**The War Room Atlas**](https://github.com/ashbybrewer/war-room-atlas) — interactive instruments for reading power.

Licensed MIT — free to use, adapt, and teach with.
