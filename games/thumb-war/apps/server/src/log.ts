/**
 * The only way this Worker logs. Codes only: never pass an address, token, room id, SDP, replay or
 * exception message, because exception text can quote what a client sent.
 */
export function logError(where: string, code: string): void {
  console.error(`${where}: ${code}`);
}

/** The class of an exception, which is safe to log; its message is not. */
export function errorName(err: unknown): string {
  return err instanceof Error ? err.name : 'unknown';
}
