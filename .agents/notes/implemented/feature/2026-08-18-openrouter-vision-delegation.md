# Agent Note: OpenRouter vision delegation for text-only routes

Status: implemented

English | [中文](2026-08-18-openrouter-vision-delegation.zh.md)

## Problem

Durable image attachments could be submitted only when the selected primary model accepted image input. DeepSeek text routes therefore could not receive a screenshot reference, ask another model to inspect it, or continue an image-bearing session. The composer's plus button duplicated the slash-command launcher instead of exposing the existing image intake path.

## Decision

Ship an `analyze_image` tool in every full agent preset. The tool resolves an attachment identifier from the durable session, sends that image and a task-specific question to the configured OpenRouter vision route, and returns textual analysis to the primary agent. The default shipped route is `google/gemini-2.5-flash-lite`; its credential is managed as `OPENROUTER_API_KEY` through the existing Models settings surface.

Add the `agent/request-messages` waterfall immediately before model request assembly. The vision plugin uses it to replace logged image blocks with deterministic attachment references only when route metadata explicitly excludes image input. Native multimodal routes continue receiving image blocks. The projection is derived solely from durable messages and selected-route metadata.

Register model-visible guidance that requires text-only agents to call the tool whenever an answer or action depends on an attached image. Questions must request evidence relevant to the user's task, including exact OCR and diagnostic details for error screenshots; an unexplained image receives a comprehensive default request. Repurpose the composer plus button as the image file picker while slash input remains the command entry point.

## Alternatives considered

- Run and unload a local Ollama or Unsloth model for each request. This avoids a remote credential but adds model lifecycle latency, RAM pressure, and host-specific configuration for an infrequent feature.
- Make OpenRouter the primary conversation model whenever an image appears. This changes the agent's reasoning route and conversation economics instead of delegating the narrow visual task.
- Convert images into prose before they enter the durable log. This loses the canonical attachment reference and prevents later, differently targeted inspection of the same image.

## Consequences

Text-only DeepSeek routes can now accept image-bearing prompts without receiving unsupported image payloads. Vision usage is separately metered by OpenRouter and fails clearly when its credential is absent. One tool call analyzes one image, so the agent makes multiple calls when comparison is necessary. Custom compositions that admit image prompts must mount the vision plugin or another `agent/request-messages` projection for text-only routes.
