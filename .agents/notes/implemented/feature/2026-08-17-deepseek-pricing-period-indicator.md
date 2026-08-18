# Agent Note: DeepSeek pricing period indicator

Status: implemented

English | [中文](2026-08-17-deepseek-pricing-period-indicator.zh.md)

## Problem

DeepSeek API charges different rates during published peak and off-peak UTC windows. A user choosing the official DeepSeek provider in the composer cannot see which rate applies without consulting an external schedule and converting it to local time.

The indicator must not imply that the Harness calculates or controls provider billing. The provider remains the billing authority, and the browser clock can be wrong.

## Decision

The `ui-model-selection` composer seat renders one tariff badge when the selected provider id is `deepseek-official`. It does not show provider-specific pricing beside other adapters.

The client derives the period from the published daily peak windows, 01:00–04:00 and 06:00–10:00 UTC. It schedules its next update at the following tariff boundary rather than polling continuously. One line-art warning mark stays muted during off-peak time and uses the warning accent during peak time so the higher-price state is conspicuous without presenting an error.

Hover and keyboard focus show both peak windows in IST and state that all remaining hours are half-price off-peak time. The badge is advisory: the package README names browser-clock and provider-schedule drift as limitations.

## Alternatives considered

**Show the badge for every model provider.** The schedule belongs only to DeepSeek's official API. Applying it to OpenAI-compatible or third-party adapters would present false pricing information.

**Fetch pricing from the provider at runtime.** DeepSeek does not expose this schedule through the model catalog or a billing metadata API used by the Harness. Adding an application proxy solely for public display metadata would enlarge the host and wire APIs without providing a stronger billing guarantee.

**Poll the clock once per minute.** Boundary scheduling updates at the exact published transition and avoids recurring work while the composer remains mounted.

**Use separate peak and off-peak badges.** Two labeled badges add noise beside an already dense model selector. One familiar mark communicates activity through its theme-backed color.

## Consequences

Official DeepSeek sessions expose the current tariff period without changing model selection, prompts, session events, or billing. A provider schedule change requires a client update, and a wrong browser clock can display the wrong period; the tooltip and package documentation keep the indicator explicitly advisory.
