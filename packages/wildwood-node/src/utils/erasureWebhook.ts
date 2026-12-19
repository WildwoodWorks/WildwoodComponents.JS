// Receiver side of Wildwood's signed `user.erased` webhook. Port of
// WildwoodComponents.Shared/Utilities/ErasureWebhookVerifier.cs; the same golden signature is pinned
// in both test suites and in WildwoodAPI's ErasureWebhookTests, so every stack agrees on the bytes.

import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

export const ERASURE_WEBHOOK_HEADERS = {
  event: 'x-wildwood-event',
  delivery: 'x-wildwood-delivery',
  timestamp: 'x-wildwood-timestamp',
  signature: 'x-wildwood-signature',
} as const;

export const ERASURE_WEBHOOK_EVENT = 'user.erased';

/** How far the timestamp may be from now, in seconds. Retried deliveries are re-signed at send time. */
export const ERASURE_WEBHOOK_TOLERANCE_SECONDS = 300;

/** The body of the `user.erased` event. It carries no email or name on purpose: key your data on `userId`. */
export interface ErasureWebhookEvent {
  event: string;
  /** The erasure reference. A retried delivery repeats it, so use it as an idempotency key. */
  eventId: string;
  occurredAt: string;
  appId: string;
  companyId: string;
  userId: string;
  source: string;
  /** Sent by WildwoodAdmin's "Send test event" button. Never erase anything for it. */
  test: boolean;
}

export type ErasureWebhookFailure =
  'missing-secret' | 'missing-signature' | 'bad-timestamp' | 'stale-timestamp' | 'bad-signature' | 'bad-payload';

export type ErasureWebhookVerification =
  { valid: true; event: ErasureWebhookEvent } | { valid: false; reason: ErasureWebhookFailure };

export interface VerifyErasureWebhookOptions {
  /** Unix seconds to treat as now (tests). Defaults to the clock. */
  now?: number;
  /** Defaults to {@link ERASURE_WEBHOOK_TOLERANCE_SECONDS}. */
  toleranceSeconds?: number;
}

type HeaderBag = Record<string, string | string[] | undefined> | Headers;

function header(headers: HeaderBag, name: string): string | undefined {
  if (typeof (headers as Headers).get === 'function') return (headers as Headers).get(name) ?? undefined;
  const bag = headers as Record<string, string | string[] | undefined>;
  let value = bag[name];
  if (value === undefined) {
    const key = Object.keys(bag).find((k) => k.toLowerCase() === name);
    value = key ? bag[key] : undefined;
  }
  return Array.isArray(value) ? value[0] : value;
}

/** `sha256=` + lowercase hex HMAC-SHA256 of `"{timestamp}.{rawBody}"`, keyed with the app's erasure webhook secret. */
export function signErasureWebhook(secret: string, unixTimestamp: number, rawBody: string | Buffer): string {
  const body = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8');
  return 'sha256=' + createHmac('sha256', secret).update(`${unixTimestamp}.${body}`, 'utf8').digest('hex');
}

/**
 * Verifies a `user.erased` delivery against the RAW request body (before any JSON parsing) and
 * returns the parsed event when the signature is right and the timestamp is within five minutes.
 * Compares in constant time.
 */
export function verifyErasureWebhook(
  rawBody: string | Buffer,
  headers: HeaderBag,
  secret: string,
  options: VerifyErasureWebhookOptions = {},
): ErasureWebhookVerification {
  if (!secret) return { valid: false, reason: 'missing-secret' };
  const signature = header(headers, ERASURE_WEBHOOK_HEADERS.signature)?.trim();
  if (!signature) return { valid: false, reason: 'missing-signature' };

  const timestampText = header(headers, ERASURE_WEBHOOK_HEADERS.timestamp)?.trim() ?? '';
  if (!/^[+-]?\d+$/.test(timestampText)) return { valid: false, reason: 'bad-timestamp' };
  const timestamp = Number(timestampText);
  if (!Number.isSafeInteger(timestamp)) return { valid: false, reason: 'bad-timestamp' };

  const now = options.now ?? Math.floor(Date.now() / 1000);
  const tolerance = options.toleranceSeconds ?? ERASURE_WEBHOOK_TOLERANCE_SECONDS;
  if (Math.abs(now - timestamp) > tolerance) return { valid: false, reason: 'stale-timestamp' };

  const expected = Buffer.from(signErasureWebhook(secret, timestamp, rawBody), 'utf8');
  const provided = Buffer.from(signature, 'utf8');
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) {
    return { valid: false, reason: 'bad-signature' };
  }

  const body = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8');
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return { valid: false, reason: 'bad-payload' };
  }
  if (!parsed || typeof parsed !== 'object') return { valid: false, reason: 'bad-payload' };
  const p = parsed as Record<string, unknown>;
  if (typeof p.userId !== 'string' || !p.userId || typeof p.eventId !== 'string' || !p.eventId) {
    return { valid: false, reason: 'bad-payload' };
  }
  return {
    valid: true,
    event: {
      event: typeof p.event === 'string' ? p.event : '',
      eventId: p.eventId,
      occurredAt: typeof p.occurredAt === 'string' ? p.occurredAt : '',
      appId: typeof p.appId === 'string' ? p.appId : '',
      companyId: typeof p.companyId === 'string' ? p.companyId : '',
      userId: p.userId,
      source: typeof p.source === 'string' ? p.source : '',
      test: p.test === true,
    },
  };
}

export interface ErasureWebhookMiddlewareOptions {
  /** The app's erasure webhook secret (WildwoodAdmin, app, Account Deletion). */
  secret: string;
  /**
   * Delete everything this app holds for `event.userId`. Must be idempotent on `event.eventId`:
   * a failed delivery is retried. Throwing answers 500 so Wildwood retries.
   */
  onErasure: (event: ErasureWebhookEvent, req: Request) => void | Promise<void>;
  /** Called for WildwoodAdmin's "Send test event"; nothing is erased. */
  onTestEvent?: (event: ErasureWebhookEvent, req: Request) => void | Promise<void>;
  toleranceSeconds?: number;
  /** Largest body read before the signature is checked. Defaults to {@link ERASURE_WEBHOOK_MAX_BODY_BYTES}. */
  maxBodyBytes?: number;
}

/** The event is a few hundred bytes; the cap keeps an unauthenticated request from filling memory. */
export const ERASURE_WEBHOOK_MAX_BODY_BYTES = 64 * 1024;

class BodyTooLargeError extends Error {}

async function readRawBody(req: Request, maxBytes: number): Promise<Buffer | string | undefined> {
  const body: unknown = (req as { body?: unknown }).body;
  if (Buffer.isBuffer(body)) {
    if (body.length > maxBytes) throw new BodyTooLargeError();
    return body;
  }
  if (typeof body === 'string') {
    if (Buffer.byteLength(body) > maxBytes) throw new BodyTooLargeError();
    return body;
  }
  // A JSON body parser already consumed and re-shaped the body: the original bytes are gone.
  if (body !== undefined && body !== null && !(typeof body === 'object' && Object.keys(body).length === 0)) {
    return undefined;
  }
  if (req.readableEnded || !req.readable) return undefined;
  const declared = Number(req.headers?.['content-length']);
  if (Number.isFinite(declared) && declared > maxBytes) throw new BodyTooLargeError();
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk) : (chunk as Buffer);
    total += buf.length;
    if (total > maxBytes) throw new BodyTooLargeError();
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

/**
 * Express handler for `POST /your/erasure/endpoint`. Mount it BEFORE any JSON body parser, or with
 * `express.raw({ type: 'application/json' })`, because the signature covers the raw bytes:
 *
 * ```ts
 * app.post('/api/webhooks/wildwood/user-erased',
 *   express.raw({ type: 'application/json', limit: '64kb' }),
 *   createErasureWebhookMiddleware({ secret: process.env.WILDWOOD_ERASURE_SECRET!, onErasure: (e) => eraseUser(e.userId) }));
 * ```
 *
 * Answers 401 for a bad signature or stale timestamp, 413 for a body over `maxBodyBytes`, 400 for a body that was already parsed,
 * 500 when `onErasure` throws (so Wildwood retries), and 200 otherwise.
 */
export function createErasureWebhookMiddleware(options: ErasureWebhookMiddlewareOptions) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      let raw: Buffer | string | undefined;
      try {
        raw = await readRawBody(req, options.maxBodyBytes ?? ERASURE_WEBHOOK_MAX_BODY_BYTES);
      } catch (err) {
        if (err instanceof BodyTooLargeError) {
          res.status(413).json({ error: 'body_too_large' });
          return;
        }
        throw err;
      }
      if (raw === undefined) {
        res.status(400).json({ error: 'raw_body_required' });
        return;
      }
      const result = verifyErasureWebhook(raw, req.headers, options.secret, {
        toleranceSeconds: options.toleranceSeconds,
      });
      if (!result.valid) {
        res.status(401).json({ error: result.reason });
        return;
      }
      if (result.event.test) {
        await options.onTestEvent?.(result.event, req);
      } else {
        await options.onErasure(result.event, req);
      }
      res.status(200).json({ received: true });
    } catch (err) {
      next(err);
    }
  };
}
