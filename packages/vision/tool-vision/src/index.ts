/** OpenRouter-backed image analysis for text-only agent routes. */

import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import type { ImageAttachmentRef } from '@deepseek-ai/dsh-attachment'
import {
  BlockAssembler, createUserMessage, freezeMessage, LlmError,
} from '@deepseek-ai/dsh-llm'
import type { ContentBlock, Message } from '@deepseek-ai/dsh-llm'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type {} from '@deepseek-ai/dsh-agent'

/** Cordis plugin name. */
export const name = 'tool-vision'
/** Services used for registration, attachment reads, routing, and guidance. */
export const inject = ['attachments', 'llm', 'systemPrompt', 'tools']

/** OpenRouter route and model used by the auxiliary call. */
export interface Config {
  /** LLM provider route used for auxiliary image analysis. */
  provider?: string
  /** Multimodal model identifier registered on the selected provider route. */
  model?: string
  /** Maximum number of tokens returned by one image-analysis call. */
  maxTokens?: number
}

/** Schemastery configuration for image analysis. */
export const Config: z<Config> = z.object({
  provider: z.string().default('openrouter'),
  model: z.string().default('google/gemini-2.5-flash-lite'),
  maxTokens: z.number().default(2048),
})

const DEFAULT_QUESTION = 'Describe the image comprehensively. Transcribe all visible text exactly, identify errors, warnings, code, filenames, paths, line numbers, UI state, and other details that could affect the user’s next action. Separate visible facts from uncertain interpretations.'

const GUIDANCE = 'Images attached by the user may appear as <attached_image> placeholders because the current model cannot inspect their pixels. When the user\'s request depends on an attached image, you MUST call analyze_image before answering or acting. Pass the exact attachment_id and write a detailed, task-specific question that tells the vision model what evidence you need. For bug or error screenshots, request exact transcription of errors, codes, paths, filenames, line numbers, relevant UI state, and clues needed to diagnose or fix the problem; ask it to distinguish visible facts from uncertainty. Do not ask only "what is this image?" when the user\'s task supplies a purpose. If the user sends an image without explanatory text, call analyze_image using a comprehensive request to describe the image, transcribe all visible text, identify errors, warnings, code, UI state, and noteworthy details. Analyze multiple attached images when their relationship may matter.'

/** Find an attachment reference in canonical logged messages. */
function findAttachment(messages: readonly Message[], attachmentId: string): ImageAttachmentRef | undefined {
  const visit = (blocks: readonly ContentBlock[]): ImageAttachmentRef | undefined => {
    for (const block of blocks) {
      if (block.type === 'image' && block.attachment.attachmentId === attachmentId) return block.attachment
      if (block.type === 'tool-result') {
        const nested = visit(block.content)
        if (nested !== undefined) return nested
      }
    }
    return undefined
  }
  for (const message of messages) {
    const found = visit(message.content)
    if (found !== undefined) return found
  }
  return undefined
}

/** Render an image reference as the deterministic placeholder a text route receives. */
function imagePlaceholder(ref: ImageAttachmentRef): ContentBlock {
  const name = ref.name === undefined ? '' : ` name="${ref.name.replaceAll('"', '&quot;')}"`
  return {
    type: 'text',
    text: `<attached_image attachment_id="${ref.attachmentId}"${name} media_type="${ref.mediaType}" width="${ref.width}" height="${ref.height}" bytes="${ref.bytes}">The image pixels are not visible to this model. Use analyze_image with this attachment_id when the user's request depends on the image.</attached_image>`,
  }
}

/** Replace image blocks recursively while preserving every other logged block. */
function projectBlocks(blocks: readonly ContentBlock[]): ContentBlock[] {
  return blocks.map((block) => {
    if (block.type === 'image') return imagePlaceholder(block.attachment)
    if (block.type === 'tool-result') return { ...block, content: projectBlocks(block.content) }
    return structuredClone(block)
  })
}

/**
 * Project canonical image history only for a route that explicitly lacks image input.
 * @param ctx Context providing selected-route metadata.
 * @param messages Canonical messages derived from the durable session log.
 * @param provider Selected provider identifier.
 * @param model Selected model identifier.
 * @param signal Optional request cancellation signal.
 * @returns Frozen messages suitable for the selected route.
 */
export async function projectMessages(
  ctx: Context,
  messages: readonly Message[],
  provider: string,
  model: string,
  signal?: AbortSignal,
): Promise<Message[]> {
  const info = await ctx.llm.resolveModelInfo(provider, model, signal)
  if (info.inputModalities === undefined || info.inputModalities.includes('image')) {
    return messages.map(message => freezeMessage(structuredClone(message)))
  }
  return messages.map(message => freezeMessage({ ...structuredClone(message), content: projectBlocks(message.content) }))
}

/** Register request projection, prompt guidance, and the `analyze_image` tool. */
export function apply(ctx: Context, config: Config): void {
  const provider = config.provider ?? 'openrouter'
  const model = config.model ?? 'google/gemini-2.5-flash-lite'
  const maxTokens = config.maxTokens ?? 2048
  if (provider.trim() === '' || model.trim() === '') throw new Error('tool-vision: provider and model must be non-empty')
  if (!Number.isInteger(maxTokens) || maxTokens <= 0) throw new Error('tool-vision: maxTokens must be a positive integer')

  ctx.systemPrompt.section({ name: 'tool:analyze_image', order: 112, text: GUIDANCE })
  ctx.on('agent/request-messages', async ({ config: route, signal }, next) => {
    const current = await next()
    return await projectMessages(ctx, current, route.provider, route.model, signal)
  })

  ctx.tools.register(defineTool({
    name: 'analyze_image',
    description: 'Inspect one user-attached image through the configured vision model. Use this whenever an <attached_image> placeholder contains evidence needed for the user’s request. Supply its exact attachment_id and a detailed question describing what to extract or verify; for errors request exact OCR, codes, paths, filenames, line numbers, UI state, diagnostic clues, and fact-versus-uncertainty separation. For an unexplained image, request a comprehensive description and transcription.',
    parameters: {
      attachment_id: { type: 'string', required: true, description: 'Exact attachment_id from an <attached_image> placeholder.' },
      question: { type: 'string', description: 'Detailed task-specific instructions for the vision model. Omit only for an unexplained image to use comprehensive default analysis.' },
    },
    output: {
      schema: {
        type: 'object', additionalProperties: false,
        properties: { analysis: { type: 'string', required: true } },
      },
      render: (_args, value) => [{ type: 'text', text: value.analysis }],
    },
    isConcurrencySafe: () => true,
    async execute(args, exec) {
      if (typeof args.attachment_id !== 'string') throw new Error('attachment_id must be a string')
      const attachmentId = args.attachment_id.trim()
      if (attachmentId === '') throw new Error('attachment_id must be a non-empty string')
      if (args.question !== undefined && typeof args.question !== 'string') throw new Error('question must be a string')
      const question = args.question?.trim() || DEFAULT_QUESTION
      const agent = exec.agent
      if (agent === undefined) throw new Error('analyze_image requires an agent-owned session')
      const ref = findAttachment(agent.session.deriveMessages(), attachmentId)
      if (ref === undefined) throw new Error(`attachment "${attachmentId}" is not present in this session`)
      await ctx.attachments.readImage(ref, exec.signal)

      const request = {
        provider, model, maxTokens, signal: exec.signal,
        messages: [createUserMessage({
          source: { kind: 'plugin', plugin: 'tool-vision' },
          content: [{ type: 'text', text: question }, { type: 'image', attachment: ref }],
        })],
      }
      const assembler = new BlockAssembler()
      for await (const chunk of ctx.llm.stream(request)) assembler.push(chunk)
      const finish = assembler.finish
      if (finish.kind === 'error' || finish.kind === 'aborted') {
        throw new LlmError(finish.failure.message, finish.failure.code)
      }
      const analysis = assembler.blocks().filter(block => block.type === 'text').map(block => block.text).join('').trim()
      if (analysis === '') throw new Error('vision model returned no textual analysis')
      return { analysis }
    },
    presentCall(args) {
      return { card: 'generic', title: 'Analyze attached image', kind: 'read', rawInput: args.attachment_id }
    },
  }))
}
