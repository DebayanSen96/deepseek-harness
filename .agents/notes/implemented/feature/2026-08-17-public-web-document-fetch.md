# Agent Note: Public web document fetch

Status: implemented

English | [中文](2026-08-17-public-web-document-fetch.zh.md)

## Problem

The shipped web agents could discover URLs but could not retrieve their contents. The existing HTTP provider was intentionally unmounted, lacked private-network protection, and truncated decoded HTML before presentation. Documentation sites with large navigation trees could therefore lose the entire useful page body; Razorpay Smart Collect 2.0 begins after roughly 490,000 source characters.

## Decision

The base web composition mounts the anonymous `http` fetch provider and enables `web_fetch` for standard, code, and Cordis presets. Every connection uses a request-scoped Undici dispatcher whose DNS lookup validates the complete answer set and supplies only those validated public addresses to the connector. Redirect targets receive the same URL and address validation, and the provider sends no cookies or ambient credentials.

The provider accepts up to 1,000,000 decoded characters while retaining the existing five-megabyte byte cap. `dsh-tool-web` processes the full provider-bounded HTML before applying its model-output cap: it prefers a meaningful `main` region for documentation, uses Readability for article pages, removes page chrome, resolves relative links, then converts the selected content to Markdown.

## Alternatives considered

- Enable the existing raw HTTP provider without network filtering. This would expose loopback and private-network services to model-selected URLs.
- Keep search snippets as the only content source. Snippets cannot provide complete API documentation, code examples, or parameters needed for implementation work.
- Use a browser-backed fetch provider for every page. That would cover more JavaScript sites but adds a substantially heavier runtime than ordinary public documentation requires.

## Consequences

Models can follow search results and read ordinary public documentation pages, including code and tables that occur late in navigation-heavy HTML. Loopback, private, link-local, multicast, reserved, and IP-transition routes remain unavailable. JavaScript-only, authenticated, anti-bot, and binary pages still require a different provider.
