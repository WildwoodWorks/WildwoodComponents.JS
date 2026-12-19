import { describe, it, expect, vi } from 'vitest';
import { AccountService, fileNameFromDisposition } from '../account/accountService.js';
import type { HttpClient } from '../client/httpClient.js';

const ok = (data: unknown, headers: Record<string, string> = {}) => ({ data, status: 200, headers });

function makeHttp() {
  return {
    get: vi.fn(async () => ok(undefined)),
    post: vi.fn(async () => ok(undefined)),
    delete: vi.fn(async () => ok(undefined)),
  } as unknown as HttpClient & Record<'get' | 'post' | 'delete', ReturnType<typeof vi.fn>>;
}

describe('AccountService', () => {
  it('getDeletionStatus reads api/account/deletion', async () => {
    const http = makeHttp();
    http.get.mockResolvedValueOnce(
      ok({ enabled: true, gracePeriodDays: 7, exportEnabled: true, confirmation: 'password', pending: null }),
    );

    const status = await new AccountService(http).getDeletionStatus();

    expect(http.get).toHaveBeenCalledWith('api/account/deletion');
    expect(status.gracePeriodDays).toBe(7);
    expect(status.confirmation).toBe('password');
  });

  it('sendDeletionCode posts to the code endpoint', async () => {
    const http = makeHttp();
    await new AccountService(http).sendDeletionCode();
    expect(http.post).toHaveBeenCalledWith('api/account/deletion/code');
  });

  it('requestDeletion sends only the confirmation given and never replays a 401', async () => {
    const http = makeHttp();
    http.post.mockResolvedValueOnce(ok({ requestId: 'r1', status: 'Scheduled', scheduledFor: '2026-12-26T00:00:00Z' }));

    const result = await new AccountService(http).requestDeletion({ emailCode: ' 123456 ' });

    expect(http.post).toHaveBeenCalledWith(
      'api/account/deletion',
      { emailCode: '123456' },
      { skipRefreshReplay: true },
    );
    expect(result.status).toBe('Scheduled');
  });

  it('requestDeletion with no confirmation sends an empty body', async () => {
    const http = makeHttp();
    http.post.mockResolvedValueOnce(ok({ requestId: 'r1', status: 'Completed', erasureReference: 'ref-1' }));

    const result = await new AccountService(http).requestDeletion();

    expect(http.post).toHaveBeenCalledWith('api/account/deletion', {}, { skipRefreshReplay: true });
    expect(result.erasureReference).toBe('ref-1');
  });

  it('cancelDeletion deletes api/account/deletion', async () => {
    const http = makeHttp();
    await new AccountService(http).cancelDeletion();
    expect(http.delete).toHaveBeenCalledWith('api/account/deletion');
  });

  it('exportData decodes the body and takes the file name from Content-Disposition', async () => {
    const http = makeHttp();
    const bytes = new TextEncoder().encode('{"profile":{"email":"a@b.c"}}');
    http.get.mockResolvedValueOnce(
      ok(bytes.buffer, {
        'content-type': 'application/json; charset=utf-8',
        'content-disposition': 'attachment; filename="wildwood-export-20261218.json"',
      }),
    );

    const exported = await new AccountService(http).exportData();

    expect(http.get).toHaveBeenCalledWith('api/account/export', { responseType: 'arraybuffer' });
    expect(exported.content).toBe('{"profile":{"email":"a@b.c"}}');
    expect(exported.fileName).toBe('wildwood-export-20261218.json');
    expect(exported.contentType).toBe('application/json');
  });

  it('exportData re-serializes a body the client already parsed and falls back to a default name', async () => {
    const http = makeHttp();
    http.get.mockResolvedValueOnce(ok({ profile: { email: 'a@b.c' } }));

    const exported = await new AccountService(http).exportData();

    expect(JSON.parse(exported.content)).toEqual({ profile: { email: 'a@b.c' } });
    expect(exported.fileName).toBe('account-export.json');
  });
});

describe('fileNameFromDisposition', () => {
  it('prefers filename* and strips any path', () => {
    expect(fileNameFromDisposition('attachment; filename="x.json"; filename*=UTF-8\'\'my%20data.json')).toBe(
      'my data.json',
    );
    expect(fileNameFromDisposition('attachment; filename="../../etc/passwd"')).toBe('passwd');
  });

  it('returns undefined when there is no name', () => {
    expect(fileNameFromDisposition(undefined)).toBeUndefined();
    expect(fileNameFromDisposition('attachment')).toBeUndefined();
  });
});
