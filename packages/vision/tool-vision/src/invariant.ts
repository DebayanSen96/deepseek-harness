/** Package-owned invariant companion for `@deepseek-ai/dsh-tool-vision`. */

/* jscpd:ignore-start */
import type { Context } from '@deepseek-ai/cordis'
import type { InvariantInstaller } from '@deepseek-ai/dsh-invariants'

const PACKAGE_NAME = '@deepseek-ai/dsh-tool-vision'
/** Cordis companion plugin name. */
export const name = 'tool-vision-invariant'
/** Service required before package ownership can be reserved. */
export const inject = ['invariants']
/** The tool has no independent authoritative event relationship. */
const install: InvariantInstaller = () => {}
/**
 * Register this package's invariant companion.
 * @param ctx Cordis context that owns the invariant registry.
 * @returns A disposer for the package ownership reservation.
 */
export const apply = (ctx: Context): Promise<() => void> =>
  Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install))
/* jscpd:ignore-end */
