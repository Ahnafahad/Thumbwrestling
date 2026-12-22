/** Stable error codes. The server maps them to HTTP statuses; the client maps them to copy. */
export type MetaErrorCode =
  // input / auth
  | 'INVALID_INPUT' // malformed request (wrong types, bad id syntax, unknown enum)
  | 'WRONG_PLAYER' // result or code addressed to a different player
  | 'AUTH_FAILED' // device secret does not match
  // results
  | 'RESULT_EXPIRED' // endedAt older than the idempotency window: can never be paid
  | 'RESULT_FROM_FUTURE' // endedAt beyond the allowed clock skew
  | 'LEDGER_FULL' // idempotency ledger at its hard cap; refuse rather than forget an id
  | 'IDEMPOTENCY_CONFLICT' // same operation id reused with different content
  // shop / inventory
  | 'UNKNOWN_ITEM'
  | 'NOT_FOR_SALE'
  | 'ALREADY_OWNED'
  | 'PRICE_CHANGED' // client's expected price differs from the current table
  | 'INSUFFICIENT_COINS'
  | 'NOT_OWNED'
  // trophy road
  | 'UNKNOWN_MILESTONE'
  | 'MILESTONE_NOT_REACHED'
  // flags
  | 'TOO_MANY_FLAGS'
  // backup
  | 'BAD_BACKUP_CODE' // malformed or check value wrong (typo)
  | 'BACKUP_NOT_ENABLED' // no backup code has been exported (or it was already used)
  | 'BACKUP_MISMATCH' // well-formed code, wrong key
  | 'BACKUP_LOCKED' // too many failures; retry after `retryAt`
  // persistence
  | 'UNSUPPORTED_VERSION' // profile is from a newer schema than this build
  | 'CORRUPT_PROFILE';

export interface MetaError {
  code: MetaErrorCode;
  message: string;
  /** Extra machine-readable detail (e.g. retryAt for BACKUP_LOCKED, path for INVALID_INPUT). */
  detail?: Record<string, string | number>;
}

export const metaError = (code: MetaErrorCode, message: string, detail?: MetaError['detail']): MetaError =>
  detail ? { code, message, detail } : { code, message };
