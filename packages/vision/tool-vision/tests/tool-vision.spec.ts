/** Request-message projection behavior for delegated vision. */

import { describe, expect, it, vi } from 'vitest'
import type { Context } from '@deepseek-ai/cordis'
import type { AttachmentId } from '@deepseek-ai/dsh-attachment'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { projectMessages } from '../src/index.ts'

const image = {
  attachmentId: 'sha256:test' as AttachmentId,
  mediaType: 'image/png' as const,
  bytes: 42,
  width: 10,
  height: 20,
  name: 'error.png',
}

function context(inputModalities: readonly ('text' | 'image')[]): Context {
  return { llm: { resolveModelInfo: vi.fn(() => Promise.resolve({ inputModalities })) } } as unknown as Context
}

describe('projectMessages', () => {
  it('gives a text-only route a durable attachment reference', async () => {
    const messages = [createUserMessage({ source: { kind: 'plugin', plugin: 'test' }, content: [{ type: 'text', text: 'Fix this' }, { type: 'image', attachment: image }] })]
    const projected = await projectMessages(context(['text']), messages, 'deepseek', 'deepseek-chat')
    expect(projected[0]?.content).toEqual([
      { type: 'text', text: 'Fix this' },
      { type: 'text', text: expect.stringContaining('attachment_id="sha256:test"') },
    ])
    expect(messages[0]?.content[1]?.type).toBe('image')
  })

  it('preserves native image blocks for a multimodal route', async () => {
    const messages = [createUserMessage({ source: { kind: 'plugin', plugin: 'test' }, content: [{ type: 'image', attachment: image }] })]
    const projected = await projectMessages(context(['text', 'image']), messages, 'openrouter', 'vision')
    expect(projected[0]?.content[0]?.type).toBe('image')
  })
})
