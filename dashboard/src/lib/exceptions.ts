export class ForbiddenError extends Error {
  constructor(message = 'Forbidden') {
    super(message);
    this.name = 'ForbiddenError';
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, ForbiddenError);
    }
  }
}

/**
 * Webhook processing failure that no Stripe retry can fix (missing metadata,
 * config drift, orphaned subscription). The webhook route acks these with 200
 * instead of letting Stripe retry for 3 days.
 */
export class NonRetryableWebhookError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NonRetryableWebhookError';
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, NonRetryableWebhookError);
    }
  }
}

/** ClickHouse stopped a query at its time limit. The message is safe to show to API and MCP callers. */
export class QueryTimeoutError extends Error {
  constructor(seconds: number) {
    super(
      `The query took longer than ${seconds} seconds and was stopped. Don't retry it automatically. Shorten the range or use fewer filters first.`,
    );
    this.name = 'QueryTimeoutError';
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, QueryTimeoutError);
    }
  }
}

/** ClickHouse stopped a query at its memory limit. The message is safe to show to API and MCP callers. */
export class QueryMemoryLimitError extends Error {
  constructor(gigabytes: number) {
    super(
      `The query needed more than ${gigabytes} GB of memory and was stopped. Shorten the range, or use fewer dimensions or metrics.`,
    );
    this.name = 'QueryMemoryLimitError';
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, QueryMemoryLimitError);
    }
  }
}

/** No query slot came free in time. The message is safe to show to API and MCP callers. */
export class TooManyQueriesError extends Error {
  constructor() {
    super('Too many queries are running at once. Try again in a few seconds.');
    this.name = 'TooManyQueriesError';
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, TooManyQueriesError);
    }
  }
}

/**
 * UserException is a special exception type that indicates an error message
 * that is safe to show to the end user. All other exceptions should be
 * considered internal and not exposed directly to users.
 */
export class UserException extends Error {
  // Stable identifier the UI can use to render a localized message
  code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'UserException';
    this.code = code;

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, UserException);
    }
  }
}
