# @deepseek-ai/dsh-tool-vision

English | [中文](README.zh.md)

Adds `analyze_image` for agents whose primary model cannot consume image pixels. The shipped presets send the selected durable attachment and the agent's question to `google/gemini-2.5-flash-lite` through the configured `openrouter` route.

## Configuration

Set `OPENROUTER_API_KEY` in the environment or enter the key for **OpenRouter Vision** on the Models page. The Cordis plugin accepts `provider`, `model`, and `maxTokens`; deployments may select another OpenRouter vision model without changing the tool.

## Model Experience

### Vision guidance, attachment reference, and tool

#### What the model sees

Text-only routes receive a deterministic `<attached_image>` reference instead of unsupported pixel content. The system prompt requires the agent to call `analyze_image` when the user's request depends on an attachment and to ask for task-specific evidence. An image submitted without text uses comprehensive description and OCR instructions. The tool result contains the vision model's textual analysis. Image-capable primary routes continue to receive native image blocks.

#### Token effect

The guidance and tool schema add a fixed request prefix. Each attachment reference is small; analysis results grow with the requested visual detail and remain in tool-call history until compaction.

#### KV Cache effect

The guidance and schema are prefix-stable while configuration and tool visibility are unchanged. New attachment references and analysis results are append-only conversation content.

## Known Limitations and Deferred Work

- **One image per call** — comparisons require multiple calls, and every call is separately metered by OpenRouter.
- **Raster images only** — video, PDF, and document analysis are outside this package.
