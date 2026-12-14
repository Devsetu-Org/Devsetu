# HTTP & APIs blogs — curriculum

Companion to Software Engineer → HTTP & APIs. Voice: `.cursor/rules/http-apis-blogs.mdc` + generic-scenarios rule.

## What blogs are for

Blogs teach **high-level concepts and how the pieces fit together** — HTTP, API styles, REST design, contracts, pressure on the wire, live updates, identity. They go **in depth on the idea**, with neutral examples.

Blogs are **not** for:

- A specific lab’s planted bug or incident story
- A single assignment checklist or capstone rubric
- Step-by-step “how to pass this challenge”

Those belong in **labs**. `relatedLabs` may link for practice; teaching copy stays concept-first.

## Overview

| # | Blog | Slug | Chapter |
| --- | --- | --- | --- |
| B0 | Core HTTP, end to end | `core-http-end-to-end` | 1 |
| B1 | APIs on top of HTTP | `how-apis-got-here` | 1 |
| B2 | Designing a REST API (resources, methods, contracts) | `resources-verbs-and-contracts` | 1 |
| B4 | Data that keeps moving: paging + concurrent edits | `data-that-keeps-moving` | 2 |
| B5 | Retries, rate limits, and evolving the API | `retries-limits-and-evolution` | 2 |
| B6 | Server-Sent Events | `sse-live-updates` | 3 |
| B7 | Sessions, tokens, login | `who-is-asking-sessions-tokens` | 4 |
| B8 | Cookies, CORS, CSRF | `browsers-cookies-cors-csrf` | 4 |
| B9 | Authorization on every path | `authorization-every-path` | 4 |

**B3 retired.** OpenAPI / contracts used to be a separate post; they now live at the end of B2.

**No Capstone / integration-checklist blog.** Chapter 5 is lab practice only.

**No standalone honesty blog.** Honesty + one error shape in B2; practiced via status codes in api-f2 / api-f3 (no separate honesty lab on the shelf).

> Legacy slug `api-contracts-with-openapi` still resolves to B2.

## Roadmap

```text
B0 → B1 → api-00 → api-f1
B2 → f2 → f3
B4 → api-02 → api-06 → api-07 → api-08
B5 → (after api-06) → api-07 → api-09
B6 → api-13 → api-14
B7 → B8 → B9 → api-15 (capstone lab, no blog)
```

Chapter `readingSlug`: B0, B4, B6 (Ch5 has none).
