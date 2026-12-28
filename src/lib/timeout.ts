export const READ_TIMEOUT_MS = 10_000;
export const WRITE_TIMEOUT_MS = 15_000;

export class TimeoutError extends Error {
  constructor(message = "Máy chủ phản hồi quá lâu, thử lại sau") {
    super(message);
    this.name = "TimeoutError";
  }
}

/** Reject if `promise` does not settle within `ms`. The underlying work may still finish. */
export function withTimeout<T>(promise: PromiseLike<T>, ms = READ_TIMEOUT_MS, message?: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TimeoutError(message)), ms);
  });
  return Promise.race([Promise.resolve(promise), timeout]).finally(() => clearTimeout(timer));
}

/** Fetch with an AbortController timeout; rejects with TimeoutError on expiry. */
export async function fetchWithTimeout(
  fetchFn: typeof fetch,
  input: RequestInfo | URL,
  init: RequestInit = {},
  ms = READ_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetchFn(input, { ...init, signal: controller.signal });
  } catch (e) {
    if (controller.signal.aborted) throw new TimeoutError();
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
