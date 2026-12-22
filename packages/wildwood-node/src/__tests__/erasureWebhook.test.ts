import { describe, it, expect, vi } from 'vitest';
import { Readable } from 'node:stream';
import type { Request, Response } from 'express';
import {
  verifyErasureWebhook,
  signErasureWebhook,
  createErasureWebhookMiddleware,
  ERASURE_WEBHOOK_TOLERANCE_SECONDS,
} from '../index.js';

// The same golden value is pinned in WildwoodAPI's ErasureWebhookTests and in
// WildwoodComponents.Net's ErasureWebhookVerifierTests, computed independently.
const SECRET = 'whsec_golden_secret';
const TS = 1766059200;
const BODY = '{"event":"user.erased","eventId":"rec-1"}';
const GOLDEN = 'sha256=85eee4ca5c740cdeeddf33c251d908d7e0f226051a3ac781fe5127bcc3390ef4';

const event = {
  event: 'user.erased',
  eventId: 'ref-1',
  occurredAt: '2026-12-18T10:00:00Z',
  appId: 'app-1',
  companyId: 'co-1',
  userId: 'user-1',
  source: 'SelfService',
  test: false,
};

function headersFor(body: string, ts = TS, secret = SECRET) {
  return {
    'x-wildwood-event': 'user.erased',
    'x-wildwood-timestamp': String(ts),
    'x-wildwood-signature': signErasureWebhook(secret, ts, body),
  };
}

describe('signErasureWebhook', () => {
  it('matches the golden signature shared with .NET and the API', () => {
    expect(signErasureWebhook(SECRET, TS, BODY)).toBe(GOLDEN);
    expect(signErasureWebhook(SECRET, TS, Buffer.from(BODY))).toBe(GOLDEN);
  });
});

describe('verifyErasureWebhook', () => {
  const body = JSON.stringify(event);

  it('accepts a correctly signed, fresh event and returns it', () => {
    const result = verifyErasureWebhook(body, headersFor(body), SECRET, { now: TS + 10 });
    expect(result).toEqual({ valid: true, event });
  });

  it('reads headers case-insensitively and from a Fetch Headers object', () => {
    const h = headersFor(body);
    const upper = {
      'X-Wildwood-Timestamp': h['x-wildwood-timestamp'],
      'X-Wildwood-Signature': h['x-wildwood-signature'],
    };
    expect(verifyErasureWebhook(body, upper, SECRET, { now: TS }).valid).toBe(true);
    expect(verifyErasureWebhook(body, new Headers(h), SECRET, { now: TS }).valid).toBe(true);
  });

  it('rejects a tampered body, a wrong secret and a missing signature', () => {
    const h = headersFor(body);
    expect(verifyErasureWebhook(body.replace('user-1', 'user-2'), h, SECRET, { now: TS })).toEqual({
      valid: false,
      reason: 'bad-signature',
    });
    expect(verifyErasureWebhook(body, h, 'other-secret', { now: TS })).toEqual({
      valid: false,
      reason: 'bad-signature',
    });
    expect(verifyErasureWebhook(body, { 'x-wildwood-timestamp': String(TS) }, SECRET, { now: TS })).toEqual({
      valid: false,
      reason: 'missing-signature',
    });
    expect(verifyErasureWebhook(body, h, '', { now: TS })).toEqual({ valid: false, reason: 'missing-secret' });
  });

  it('rejects timestamps outside five minutes and ones that are not numbers', () => {
    const h = headersFor(body);
    expect(verifyErasureWebhook(body, h, SECRET, { now: TS + ERASURE_WEBHOOK_TOLERANCE_SECONDS }).valid).toBe(true);
    expect(verifyErasureWebhook(body, h, SECRET, { now: TS + ERASURE_WEBHOOK_TOLERANCE_SECONDS + 1 })).toEqual({
      valid: false,
      reason: 'stale-timestamp',
    });
    expect(verifyErasureWebhook(body, h, SECRET, { now: TS - ERASURE_WEBHOOK_TOLERANCE_SECONDS - 1 }).valid).toBe(
      false,
    );
    expect(verifyErasureWebhook(body, { ...h, 'x-wildwood-timestamp': '12a' }, SECRET, { now: TS })).toEqual({
      valid: false,
      reason: 'bad-timestamp',
    });
  });

  it('rejects a correctly signed body without a user id', () => {
    const bare = '{"event":"user.erased","eventId":"rec-1"}';
    expect(verifyErasureWebhook(bare, headersFor(bare), SECRET, { now: TS })).toEqual({
      valid: false,
      reason: 'bad-payload',
    });
  });
});

function mockRes() {
  const res = { statusCode: 0, payload: undefined as unknown };
  const api = {
    status(code: number) {
      res.statusCode = code;
      return api;
    },
    json(p: unknown) {
      res.payload = p;
      return api;
    },
  };
  return { res, api: api as unknown as Response };
}

function rawRequest(body: string, headers: Record<string, string>): Request {
  const stream = Readable.from([Buffer.from(body)]) as unknown as Request;
  (stream as unknown as { headers: Record<string, string> }).headers = headers;
  return stream;
}

describe('createErasureWebhookMiddleware', () => {
  const now = Math.floor(Date.now() / 1000);

  it('erases for a valid event read from the raw stream', async () => {
    const body = JSON.stringify(event);
    const onErasure = vi.fn();
    const { res, api } = mockRes();
    await createErasureWebhookMiddleware({ secret: SECRET, onErasure })(
      rawRequest(body, headersFor(body, now)),
      api,
      vi.fn(),
    );
    expect(res.statusCode).toBe(200);
    expect(onErasure).toHaveBeenCalledWith(event, expect.anything());
  });

  it('accepts a Buffer body from express.raw and skips test events', async () => {
    const body = JSON.stringify({ ...event, test: true });
    const onErasure = vi.fn();
    const onTestEvent = vi.fn();
    const req = { body: Buffer.from(body), headers: headersFor(body, now) } as unknown as Request;
    const { res, api } = mockRes();
    await createErasureWebhookMiddleware({ secret: SECRET, onErasure, onTestEvent })(req, api, vi.fn());
    expect(res.statusCode).toBe(200);
    expect(onErasure).not.toHaveBeenCalled();
    expect(onTestEvent).toHaveBeenCalled();
  });

  it('answers 401 for a bad signature and 400 when a JSON parser already consumed the body', async () => {
    const body = JSON.stringify(event);
    const onErasure = vi.fn();
    const bad = { ...headersFor(body, now), 'x-wildwood-signature': 'sha256=00' };
    const first = mockRes();
    await createErasureWebhookMiddleware({ secret: SECRET, onErasure })(rawRequest(body, bad), first.api, vi.fn());
    expect(first.res.statusCode).toBe(401);

    const parsed = { body: event, headers: headersFor(body, now), readable: false } as unknown as Request;
    const second = mockRes();
    await createErasureWebhookMiddleware({ secret: SECRET, onErasure })(parsed, second.api, vi.fn());
    expect(second.res.statusCode).toBe(400);
    expect(onErasure).not.toHaveBeenCalled();
  });

  it('answers 413 for a body over the cap without reading it into a verification', async () => {
    const onErasure = vi.fn();
    const big = Buffer.alloc(70 * 1024, 'a');
    const req = { body: big, headers: headersFor(big.toString(), now) } as unknown as Request;
    const { res, api } = mockRes();
    await createErasureWebhookMiddleware({ secret: SECRET, onErasure })(req, api, vi.fn());
    expect(res.statusCode).toBe(413);
    expect(onErasure).not.toHaveBeenCalled();

    const streamed = rawRequest('x'.repeat(200), { ...headersFor('x', now), 'content-length': '200' });
    const small = mockRes();
    await createErasureWebhookMiddleware({ secret: SECRET, onErasure, maxBodyBytes: 100 })(
      streamed,
      small.api,
      vi.fn(),
    );
    expect(small.res.statusCode).toBe(413);
  });

  it('passes an erasure failure to next so Wildwood retries', async () => {
    const body = JSON.stringify(event);
    const failure = new Error('db down');
    const next = vi.fn();
    const { api } = mockRes();
    await createErasureWebhookMiddleware({
      secret: SECRET,
      onErasure: () => {
        throw failure;
      },
    })(rawRequest(body, headersFor(body, now)), api, next);
    expect(next).toHaveBeenCalledWith(failure);
  });
});
