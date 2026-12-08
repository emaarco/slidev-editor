/**
 * Host names that always mean this machine. A site that rebinds its own name to 127.0.0.1 (DNS rebinding) still
 * uses its own name, so it never passes.
 */
const LOOPBACK_HOSTNAME = /^(localhost|127\.0\.0\.1|\[::1\]|::1|[a-z\d.-]+\.localhost)$/i

/** Whether `hostname` (without port) names the machine itself. */
export function isLoopbackHost(hostname: string): boolean {
  return LOOPBACK_HOSTNAME.test(hostname)
}
