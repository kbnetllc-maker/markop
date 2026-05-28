/**
 * SSRF protection helpers.
 *
 * Rejects URLs that target loopback, link-local, multicast, or RFC1918
 * private ranges, plus a small allowlist of metadata service hosts.
 *
 * Use {@link assertPublicHttpUrl} when persisting a user-supplied URL,
 * and again before every outbound fetch (DNS rebinding mitigation —
 * the host record may have changed between insert and fetch).
 */

const BLOCKED_HOSTNAME_PREFIXES = [
  "localhost",
  "ip6-localhost",
  "ip6-loopback",
]

// Cloud metadata services — common SSRF targets.
const BLOCKED_HOSTNAMES = new Set([
  "metadata.google.internal",
  "metadata.goog",
])

function isPrivateIPv4(host: string): boolean {
  const octets = host.split(".").map(Number)
  if (octets.length !== 4 || octets.some((o) => Number.isNaN(o) || o < 0 || o > 255)) {
    return false
  }
  const [a, b] = octets
  // 0.0.0.0/8
  if (a === 0) return true
  // 10.0.0.0/8
  if (a === 10) return true
  // 127.0.0.0/8 — loopback
  if (a === 127) return true
  // 169.254.0.0/16 — link-local (AWS/GCP metadata 169.254.169.254)
  if (a === 169 && b === 254) return true
  // 172.16.0.0/12
  if (a === 172 && b >= 16 && b <= 31) return true
  // 192.168.0.0/16
  if (a === 192 && b === 168) return true
  // 224.0.0.0/4 — multicast
  if (a >= 224 && a <= 239) return true
  // 240.0.0.0/4 — reserved
  if (a >= 240) return true
  return false
}

function isPrivateIPv6(host: string): boolean {
  const lower = host.toLowerCase()
  // ::1 loopback, :: unspecified
  if (lower === "::1" || lower === "::") return true
  // fc00::/7 unique local
  if (/^f[cd][0-9a-f]{2}:/i.test(lower)) return true
  // fe80::/10 link-local
  if (/^fe[89ab][0-9a-f]:/i.test(lower)) return true
  // ::ffff:a.b.c.d — IPv4-mapped IPv6; check the embedded v4
  const v4Match = lower.match(/^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/)
  if (v4Match) return isPrivateIPv4(v4Match[1])
  return false
}

/**
 * Validates a user-supplied URL is safe to fetch from a server context.
 * Throws with a descriptive message if the URL is private/loopback/metadata.
 */
export function assertPublicHttpUrl(rawUrl: string): URL {
  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    throw new Error("Invalid URL")
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`Only http(s) URLs are allowed (got ${url.protocol})`)
  }

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "") // strip IPv6 brackets

  if (!host) throw new Error("URL hostname is empty")
  if (BLOCKED_HOSTNAMES.has(host)) throw new Error(`Host ${host} is blocked`)
  for (const prefix of BLOCKED_HOSTNAME_PREFIXES) {
    if (host === prefix || host.endsWith(`.${prefix}`)) {
      throw new Error(`Host ${host} resolves to loopback`)
    }
  }

  // .internal / .local TLDs are commonly resolved to private ranges
  if (host.endsWith(".internal") || host.endsWith(".local") || host.endsWith(".localhost")) {
    throw new Error(`Host ${host} uses a private TLD`)
  }

  if (isPrivateIPv4(host) || isPrivateIPv6(host)) {
    throw new Error(`Host ${host} is a private/loopback IP`)
  }

  return url
}

/**
 * Convenience predicate — returns false instead of throwing.
 */
export function isPublicHttpUrl(rawUrl: string): boolean {
  try {
    assertPublicHttpUrl(rawUrl)
    return true
  } catch {
    return false
  }
}
