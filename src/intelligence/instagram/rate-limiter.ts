import { type RateLimitConfig } from '../schema/config.schema';

export class RateLimitExceededError extends Error {
  public readonly retryAfterMs: number;
  constructor(message: string, retryAfterMs = 60_000) {
    super(message);
    this.name = 'RateLimitExceededError';
    this.retryAfterMs = retryAfterMs;
  }
}

export class HttpApiError extends Error {
  public readonly status: number;
  public readonly retryable: boolean;
  public readonly metaErrorCode?: number;

  constructor(
    message: string,
    status: number,
    options: { retryable?: boolean; metaErrorCode?: number } = {},
  ) {
    super(sanitizeSecrets(message));
    this.name = 'HttpApiError';
    this.status = status;
    this.metaErrorCode = options.metaErrorCode;
    this.retryable =
      options.retryable ?? (status === 429 || status === 500 || status === 502 || status === 503 || status === 504);
  }
}

/**
 * Redacts tokens, bearer headers, and query-string secrets before any error
 * reaches logs, audit trails, or UI responses.
 */
export function sanitizeSecrets(input: string): string {
  return input
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
    .replace(/access_token=[^&\s"']+/gi, 'access_token=[REDACTED]')
    .replace(/IGAA[A-Za-z0-9_-]{12,}/g, '[REDACTED_IG_TOKEN]')
    .replace(/EAA[A-Za-z0-9_-]{12,}/g, '[REDACTED_META_TOKEN]')
    .replace(/cloudinary:\/\/[^@\s"']+@/gi, 'cloudinary://[REDACTED]@');
}

/**
 * Sliding-window hourly + optional daily rate limiter.
 * Protects both Meta's ~200 req/hr BUC budget and Make.com's 1,000 credits/mo Free Tier.
 */
export class SlidingWindowRateLimiter {
  private readonly hourTimestamps: number[] = [];
  private readonly dayTimestamps: number[] = [];
  private readonly config: RateLimitConfig;
  private readonly enforceDailyLimit: boolean;
  private readonly nowFn: () => number;

  constructor(
    config: RateLimitConfig,
    options: { enforceDailyLimit?: boolean; nowFn?: () => number } = {},
  ) {
    this.config = config;
    this.enforceDailyLimit = options.enforceDailyLimit ?? false;
    this.nowFn = options.nowFn ?? (() => Date.now());
  }

  private prune(now: number): void {
    const oneHourAgo = now - 3_600_000;
    while (this.hourTimestamps.length > 0 && this.hourTimestamps[0]! <= oneHourAgo) {
      this.hourTimestamps.shift();
    }
    const oneDayAgo = now - 86_400_000;
    while (this.dayTimestamps.length > 0 && this.dayTimestamps[0]! <= oneDayAgo) {
      this.dayTimestamps.shift();
    }
  }

  public getStats(): { hourlyUsed: number; hourlyMax: number; dailyUsed: number; dailyMax: number } {
    this.prune(this.nowFn());
    return {
      hourlyUsed: this.hourTimestamps.length,
      hourlyMax: this.config.maxApiCallsPerHour,
      dailyUsed: this.dayTimestamps.length,
      dailyMax: this.config.maxMakeCallsPerDay,
    };
  }

  public acquire(): void {
    const now = this.nowFn();
    this.prune(now);

    if (this.hourTimestamps.length >= this.config.maxApiCallsPerHour) {
      const oldest = this.hourTimestamps[0] ?? now;
      throw new RateLimitExceededError(
        `Límite horario local alcanzado (${this.config.maxApiCallsPerHour} llamadas/hora) para proteger la cuota oficial de la API.`,
        Math.max(1000, oldest + 3_600_000 - now),
      );
    }

    if (this.enforceDailyLimit && this.dayTimestamps.length >= this.config.maxMakeCallsPerDay) {
      const oldest = this.dayTimestamps[0] ?? now;
      throw new RateLimitExceededError(
        `Presupuesto diario de Make.com alcanzado (${this.config.maxMakeCallsPerDay} llamadas/día) para proteger los créditos de la Etapa 4.`,
        Math.max(1000, oldest + 86_400_000 - now),
      );
    }

    this.hourTimestamps.push(now);
    this.dayTimestamps.push(now);
  }
}

export async function executeWithRetry<T>(
  operation: () => Promise<T>,
  options: {
    maxRetries: number;
    baseBackoffMs: number;
    sleepFn?: (ms: number) => Promise<void>;
  },
): Promise<{ result: T; attempts: number }> {
  const sleep =
    options.sleepFn ?? ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));

  let lastError: unknown;
  for (let attempt = 1; attempt <= options.maxRetries + 1; attempt += 1) {
    try {
      const result = await operation();
      return { result, attempts: attempt };
    } catch (err) {
      lastError = err;
      const isRetryable =
        err instanceof HttpApiError
          ? err.retryable
          : !(err instanceof RateLimitExceededError);

      if (!isRetryable || attempt > options.maxRetries) {
        throw err;
      }

      const delayMs = options.baseBackoffMs * Math.pow(2, attempt - 1);
      await sleep(delayMs);
    }
  }
  throw lastError;
}
