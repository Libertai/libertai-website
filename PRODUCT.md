# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Three audiences, given equal weight on the homepage (founder decision, 2026-10-15):

- **Developers** building on LLMs who want an OpenAI-compatible endpoint without handing their prompts to a closed lab. Job: get an API key in the console, change one `base_url`, ship. Door: console.libertai.io.
- **Everyday users** who want a private ChatGPT-class assistant. Job: open chat.libertai.io (free, no account), then subscribe. Door: chat.
- **Companies**, including regulated ones, that need privacy they can audit. Job: evaluate the trust model, then talk to the team about a pilot or custom agreement. Door: /services.

## Product Purpose

LibertAI serves leading open models (DeepSeek V4.1 Flash 1017 flagship, GLM-5.3, Qwen, Gemma, Hermes and more, plus image, embeddings, speech and private web search) on one private, OpenAI-compatible endpoint, running on Aleph Cloud's distributed compute. Success is a visitor from any of the three audiences understanding within seconds that their data is not stored, not trained on, and verifiably private, and taking their door.

## Positioning

Privacy proven in hardware rather than promised in a policy. Confidential models run in AMD SEV-SNP VMs with an H200 in NVIDIA Confidential Computing mode and serve over RA-TLS: the TLS certificate carries an AMD-signed attestation report, and the client checks it against a measurement published on Aleph. Disk images are public and rebuildable. Compute is a distributed pool of Aleph Cloud nodes, so no single company, machine or jurisdiction holds the data or can switch it off. No KYC; pay by card or crypto.

## Operating Context

- Developers evaluate by reading the model list and prices, copying a diff, and hitting the API. They arrive from docs, GitHub, X and model aggregators.
- Companies evaluate by forwarding the trust model and attestation to a security team.
- Chat users arrive from social and word of mouth and try before paying.
- Site is bilingual EN/FR (`/` and `/fr`), with French legal pages (mentions légales, CGV, politique de confidentialité) and EN equivalents.

## Capabilities and Constraints

- Stack: Astro 7, fully static, deployed to Aleph web3 hosting by GitHub Action (`.github/workflows/deploy.yml`), rebuilt weekly so baked prices stay current.
- Model names, capabilities and prices come from the `LTAI_PRICING` Aleph aggregate at build time (`src/lib/catalog.ts`) and are re-hydrated at runtime; the build fails rather than ship unverified data. Flagship is set by `FLAGSHIP_ID`.
- Live data available at runtime: model pricing aggregate, active Aleph Cloud CRN list (aggregate `0xa1B3…Be10`), region/currency endpoint (`inference.api.libertai.io/payments/region`), V-PROGRAM attestation measurements on Aleph.
- Confidential (TEE) models: `qwen3.8-27b-tee` and `-thinking`, same price as non-TEE. Clients: npm `@libertai/confidential-inference`, PyPI `libertai-confidential-inference`.
- Chat plans: Free, Go €8/mo, Plus €20/mo, Max €100/mo (currency switches to $ by region; VAT note varies). Credits are pay-per-token beyond plans.
- Products in the stack: Chat (chat.libertai.io), Agents/LiberClaw (liberclaw.ai), Code (code.libertai.io, `libertai code`), Search API (/search, from $0.002/query, x402), Services for companies (/services), event page (/claim).
- Startup program: up to $10,000 in inference credits, case by case, apply via Telegram.
- Machine-readable surfaces must survive any redesign: `llms.txt`, `.well-known/api-catalog`, `.well-known/agent-skills`, sitemap, FAQ JSON-LD.

## Brand Commitments

- Name and wordmark: "LibertAI", set as Libert + italic "AI". Everything else in the visual identity (palette, type, layout, motion) is open to a full rethink (founder, 2026-10-15).
- Ambition: the site should read as a top-tier, late-stage (Series D class) AI company and be heavily animated.
- Copy house style (founder rule, 2026-06-10): no em-dashes, no "not X, it's Y" constructions, no staccato fragment runs.
- Powered by Aleph Cloud is credited.

## Evidence on Hand

- Live, verifiable: attestation chain (SEV-SNP report, Aleph-published measurements `7b064b8e895d5daf…` / `85734e770377b35d…`, V-PROGRAM item hash `78c1ca19…`), live node network, live model prices.
- Benchmark comparison kept as-is: GLM-5.3 at GPQA Diamond 91 vs Opus 4.8 at 93 and GPT-5.5 at 94; output $/1M vs $25 and $30 (dated Jul 2026).
- Usage numbers: founder will supply real public figures. Until then, no usage figure may be shown; slots stay empty rather than estimated.
- Absent and never to be fabricated: customer or partner logos, testimonials, case studies, press quotes, uptime figures.

## Product Principles

1. Prove, never promise: every privacy claim on the site points at something a visitor or their security team can check.
2. Three doors, one endpoint: developers, chat users and companies each get a first-class path without one crowding out the others.
3. Live over static: when a number can be read from the network at runtime, show the live value.
4. Open by default: open models, open standards, rebuildable images, no lock-in in either direction.

## Accessibility & Inclusion

Bilingual EN/FR parity on every marketing page. Heavy motion must respect `prefers-reduced-motion` and leave all content readable without it.
