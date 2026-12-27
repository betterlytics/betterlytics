export type JobDefinition = {
  name: string;
  schedule?: string;
  retryLimit: number;
  retryBackoff: boolean;
  expireInSeconds: number;
  deadLetter?: string;
  policy?: 'standard' | 'short' | 'singleton' | 'stately' | 'exclusive' | 'key_strict_fifo';
  /** How many of these run side by side in one worker. One when left out. */
  concurrency?: number;
  /** For jobs that may run long: when the worker goes quiet for this many seconds, the job is tried again. */
  heartbeatSeconds?: number;
  saasOnly?: boolean;
  selfHostOnly?: boolean;
};

export type Job<TData = unknown> = JobDefinition & {
  runOnStart: boolean;
  /** The signal says that the job ran out of time or the worker is stopping. Only jobs that may run long need it. */
  handler: (data: TData, signal?: AbortSignal) => Promise<void>;
};
