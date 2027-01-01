# Documentation project instructions

## About this project

- This is a documentation site built on [Fumadocs](https://fumadocs.dev) (Next.js App Router)
- Pages are MDX files with YAML frontmatter in `content/docs/`, served from the site root (`content/docs/billing/plans-compared.mdx` → `/billing/plans-compared`)
- Sidebar order and groups live in `meta.json` files: the root `content/docs/meta.json` defines the group separators, each folder's `meta.json` orders its pages
- Frontmatter supports `title`, `description`, and `sidebarTitle` (shorter sidebar label)
- Mintlify-style components (`<Steps>`, `<Step title>`, `<Card icon>`, `<CardGroup cols>`, `<AccordionGroup>`, `<Accordion title>`, `<Tabs>`, `<Tab title>`, `<Note>`, `<Tip>`, `<Info>`, `<Warning>`) are mapped to Fumadocs UI in `src/components/mdx.tsx`
- Card `icon` values are Font Awesome names, mapped to Lucide icons in `src/components/fa-icons.tsx` — add new names there
- Translations: `<page>.<lang>.mdx` and `meta.<lang>.json` next to the English files (Japanese, `ja`; `zh`, `zh-hk` and `ko` are set up but disabled), produced by `pnpm translate`. Write and edit English only, then run `pnpm translate` and `pnpm check:i18n`. Don't edit the `.ja.mdx` etc. files when changing content; see README → Languages. Pages for one language only (Japan compliance) have their English source in `content/locale-only/<lang>/`; don't link to them from English pages
- The site has two sidebar tabs. **API Reference** is `content/docs/api-reference/` (its `meta.json` sets `root`); every other page is in **Help Centre** (added in `src/lib/source.ts`)
- Endpoint pages under `/api-reference/<group>/<operation>` are generated from `openapi/connekt-api.json`, which comes from the backend. Never edit that file or write endpoint pages by hand: fix the text in the backend, then run `pnpm openapi:sync <path or URL>`. See README → API reference
- Fumadocs reference for AI tools: https://www.fumadocs.dev/llms.txt
- Run `pnpm dev` to preview locally, `pnpm build` to verify

## Terminology

Match the labels in the Connekt app exactly:

| Use | Not |
|---|---|
| **Deals** (the pipeline page) | Pipeline |
| **Sign** (web) / **eSign** (mobile) | Documents |
| **Projects** | Lists, Talent Pools |
| **Share with Company** | Share with Client |
| **Add …** (Add Candidate, Add Job) | Create … |
| **Settings → Connected accounts** | Settings → Integrations, Settings → Communication |
| **Settings → Billing → Plan** / **Usage** / **History** | Settings → Plan, Settings → Usage |
| **credits** (one balance for the Notetaker, enrichment and Agents) | notetaker hours, enrich credits |
| **Agents** (web search and scheduled agents) | AI agents, Sourcing agent |
| **Settings → Users** | Settings → Manage Users |
| **Settings → Roles & Permissions** | Settings → Permissions |
| **Settings → Offices & Teams** | Settings → Organization (for teams), Settings → Offices |
| **Settings → Organization** (profile, revenue reporting, default timezone, fiscal year, AI language, mobile app security) | Settings → Revenue & FX, Security → Screenshot Protection |
| **Settings → Fields** | Field Configuration |
| **Settings → Import & Export** | Data Import/Export, Data Import |
| **Settings → API → Your keys** / **All keys** / **Service accounts** / **Zapier & Make** | API Key, Zapier API Token |
| **personal key** (acts as one person), **service account** (acts as an app), **API token** (only the Zapier and Make token) | using "API token" for a personal key |
| **Settings → Meeting Templates** | Templates |
| **Settings → Apps & Guides** | Downloads & Guides |
| **Settings → Goals & Targets → Goals** / **Metric Targets** | Settings → Goals, Settings → Metric Targets |
| **Meetings** / **Meeting Notes**, **Connekt Notetaker**, **Stealth**, **Meeting Bot** | Meeting Intelligence (except as the overview page) |

## Style preferences

{/* Add any project-specific style rules below */}

- Use active voice and second person ("you")
- Keep sentences concise — one idea per sentence
- Use sentence case for headings
- Bold for UI elements: Click **Settings**
- Code formatting for file names, commands, paths, and code references

## Content boundaries

- Verify every label, path, limit and rule against the product code before documenting it. Don't invent features.
- Plans: document **Pro, Team and Business** only. Never mention Enterprise.
- Don't state prices. Explain the per-seat model and link to https://www.letsconnekt.com/pricing
- Free trial: 14 days, one seat (the person who signed up). Inviting teammates requires subscribing with a seat per person.
- Mobile: live on the App Store (iOS) and Google Play (Android, 7.0 or later).
- Removed features, don't document: the Business Development pipeline, LinkedIn message sync, Talent Pools.
- Email integration: synced emails stay in Connekt after an account is disconnected. Gmail and Outlook can both connect and send.
- Outreach (email sequences) requires the Team plan.
- Data retention: when a trial or subscription ends, workspace data is kept for 30 days, then deleted (`billing/data-retention.mdx`). Don't mention plan or internal exemptions.
- Support: only `getting-started/getting-help.mdx` lists contact details (in-app chat and support@letsconnekt.com). Other pages link to it.
- Pages about recording meetings (web Notetaker and mobile) must include the recording-consent warning.
- Security claims: only what the marketing site states (2FA, role permissions, audit log, screenshot blocking on mobile, encryption in transit and at rest, daily backups). No SOC 2, GDPR or ISO claims.
- Don't document staff-only admin tools, internal organisation-only fields, Connekt's own env vars or how Connekt is built.
- The API reference is the one developer-facing section. It may cover endpoints, scopes, error codes, headers, webhooks and code samples. It leaves out the SDKs until they are published, and the groups in `HIDDEN_TAGS` (`scripts/openapi-sync.mjs`). Keep all other pages free of them, and link to `/api-reference` instead.
- The API can't delete CRM records. Tasks are visible only to the people on them, and notes to everyone in the workspace. Say so wherever it matters.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
