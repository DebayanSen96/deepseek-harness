/** Public-network DNS resolution for the anonymous HTTP fetch provider. */

import { promises as dns } from 'node:dns'
import { BlockList, isIP } from 'node:net'
import { WebError } from '@deepseek-ai/dsh-web'

/** One address returned by Node's resolver. */
export interface ResolvedAddress {
  address: string
  family: 4 | 6
}

const blockedV4 = new BlockList()
const blockedV6 = new BlockList()

for (const [network, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) blockedV4.addSubnet(network, prefix, 'ipv4')

for (const [network, prefix] of [
  ['::', 96], ['::ffff:0:0', 96], ['64:ff9b::', 96], ['64:ff9b:1::', 48],
  ['100::', 64], ['2001::', 32], ['2001:2::', 48], ['2001:db8::', 32],
  ['2001:10::', 28], ['2002::', 16], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8],
] as const) blockedV6.addSubnet(network, prefix, 'ipv6')

/**
 * Whether an IP literal is globally routable public unicast.
 * @param address IPv4 or IPv6 address to classify.
 * @returns Whether public HTTP retrieval may connect to the address.
 */
export function isPublicAddress(address: string): boolean {
  const normalized = address.startsWith('[') && address.endsWith(']') ? address.slice(1, -1) : address
  if (normalized.includes('%')) return false
  const family = isIP(normalized)
  if (family === 0) return false
  return family === 4
    ? !blockedV4.check(normalized, 'ipv4')
    : !blockedV6.check(normalized, 'ipv6')
}

/**
 * Resolve a host once and reject its complete answer set if any address is not public.
 * @param hostname DNS hostname or IP literal to resolve.
 * @returns The complete validated public address set.
 */
export async function resolvePublicHost(hostname: string): Promise<ResolvedAddress[]> {
  const literal = hostname.startsWith('[') && hostname.endsWith(']') ? hostname.slice(1, -1) : hostname
  const family = isIP(literal)
  const answers: ResolvedAddress[] = family === 0
    ? await dns.lookup(hostname, { all: true, verbatim: true }) as ResolvedAddress[]
    : [{ address: literal, family } as ResolvedAddress]
  if (answers.length === 0 || answers.some(answer => !isPublicAddress(answer.address))) {
    throw new WebError(`URL host ${hostname} does not resolve exclusively to public addresses`, 'WEB_BLOCKED_URL')
  }
  return answers
}
