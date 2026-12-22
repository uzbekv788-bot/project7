export type AiErrorCode =
  | "bad_request" | "not_configured" | "rate_limited" | "provider_busy" | "bad_key" | "timeout" | "no_valid_questions" | "malformed" | "provider_error";

export class AiError extends Error {
  constructor(public code: AiErrorCode, message: string, public status: number, public retryAfter?: number) {
    super(message);
  }
}
