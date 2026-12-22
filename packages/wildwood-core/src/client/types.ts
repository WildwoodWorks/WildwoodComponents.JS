// Client configuration types

import type { StorageAdapter } from '../platform/types.js';
import type { ConsentServiceOptions } from '../consent/types.js';
import type { AttributionServiceOptions } from '../attribution/types.js';

export interface WildwoodConfig {
  /** Base URL for the WildwoodAPI server (e.g. https://localhost:5291) */
  baseUrl: string;
  /** Optional API key for server-to-server authentication */
  apiKey?: string;
  /** Application identifier */
  appId?: string;
  /** Application version sent with auth requests. Default: "1.0.0". */
  appVersion?: string;
  /** Show detailed error messages (default: true) */
  enableDetailedErrors?: boolean;
  /** HTTP request timeout in seconds (default: 30) */
  requestTimeoutSeconds?: number;
  /** Enable automatic retry on failure (default: true) */
  enableRetry?: boolean;
  /** Maximum retry attempts (default: 3) */
  maxRetryAttempts?: number;
  /** @deprecated Not yet implemented — reserved for future use */
  enableCaching?: boolean;
  /** @deprecated Not yet implemented — reserved for future use */
  cacheDurationMinutes?: number;
  /** Session expiration in minutes (default: 60) */
  sessionExpirationMinutes?: number;
  /** Automatically refresh JWT before expiry (default: false) */
  enableAutoTokenRefresh?: boolean;
  /** Extend session on activity (default: true) */
  slidingExpiration?: boolean;
  /** @deprecated Not yet implemented — reserved for future use */
  persistentSession?: boolean;
  /** Storage adapter - 'localStorage', 'memory', or custom StorageAdapter (default: 'localStorage') */
  storage?: 'localStorage' | 'memory' | StorageAdapter;
  /**
   * Consent engine options (cookie name/lifetime, and a synchronous persistence adapter). Pass a
   * `storage` adapter to persist consent on non-DOM hosts such as React Native; on the web the
   * first-party cookie is used by default.
   */
  consent?: ConsentServiceOptions;
  /**
   * Campaign Attribution options. Capture is switched on per app in WildwoodAdmin; pass
   * `enabled: false` to keep this client from capturing at all, or `platform` to label payloads
   * from a native host such as React Native.
   */
  attribution?: AttributionServiceOptions;
}

export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
  skipAuth?: boolean;
  timeout?: number;
  /** Hint to parse response body as 'arraybuffer' for binary downloads */
  responseType?: 'arraybuffer';
  /**
   * Do not refresh the token and replay on a 401. For endpoints whose handler, not the auth
   * middleware, answers 401 (for example a wrong confirmation password), where a replay would
   * repeat the attempt.
   */
  skipRefreshReplay?: boolean;
}

export interface ApiResponse<T = unknown> {
  data: T;
  status: number;
  headers: Record<string, string>;
}

export interface ApiError {
  message: string;
  status: number;
  code?: string;
  details?: unknown;
}

export type RequestInterceptor = (url: string, init: RequestInit) => RequestInit | Promise<RequestInit>;
export type ResponseInterceptor = (url: string, response: Response, durationMs: number) => void | Promise<void>;
