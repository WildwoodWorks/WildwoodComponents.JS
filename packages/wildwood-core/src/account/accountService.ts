// Account deletion and data export - port of WildwoodComponents.Blazor/Services/AccountDeletionService.cs.
// Every call acts on the signed-in user only; there is no user id to pass.

import type { HttpClient } from '../client/httpClient.js';
import type {
  AccountDataExport,
  AccountDeletionRequest,
  AccountDeletionResult,
  AccountDeletionStatus,
} from './types.js';

const DEFAULT_EXPORT_FILE_NAME = 'account-export.json';

export class AccountService {
  constructor(private http: HttpClient) {}

  /** Settings for the signed-in user's app, how to confirm, and any scheduled deletion. */
  async getDeletionStatus(): Promise<AccountDeletionStatus> {
    const { data } = await this.http.get<AccountDeletionStatus>('api/account/deletion');
    return data;
  }

  /** Emails a one-time confirmation code. Only for `confirmation: 'emailCode'` (users with no password). */
  async sendDeletionCode(): Promise<void> {
    await this.http.post('api/account/deletion/code');
  }

  /**
   * Schedules the deletion, or erases at once when the app's grace period is 0.
   * A `Scheduled` or `Completed` result means the API has signed the user out everywhere, so sign
   * out locally too. A wrong password or code throws a `WildwoodError` with status 401.
   */
  async requestDeletion(request: AccountDeletionRequest = {}): Promise<AccountDeletionResult> {
    const body: AccountDeletionRequest = {};
    if (request.password) body.password = request.password;
    if (request.emailCode) body.emailCode = request.emailCode.trim();
    // The handler answers a wrong confirmation with 401; a refresh-and-replay would repeat the
    // attempt and count it twice toward the account lockout.
    const { data } = await this.http.post<AccountDeletionResult>('api/account/deletion', body, {
      skipRefreshReplay: true,
    });
    return data;
  }

  /** Cancels a scheduled deletion. Throws when there is nothing to cancel or it has already started. */
  async cancelDeletion(): Promise<void> {
    await this.http.delete('api/account/deletion');
  }

  /**
   * A JSON copy of everything the platform holds about the signed-in user. The API allows one
   * export every 10 minutes; a second call inside that window throws with status 429.
   */
  async exportData(): Promise<AccountDataExport> {
    const response = await this.http.get<ArrayBuffer>('api/account/export', { responseType: 'arraybuffer' });
    const content = decodeBody(response.data);
    return {
      content,
      fileName: fileNameFromDisposition(response.headers['content-disposition']) ?? DEFAULT_EXPORT_FILE_NAME,
      contentType: response.headers['content-type']?.split(';')[0]?.trim() || 'application/json',
    };
  }
}

function decodeBody(data: unknown): string {
  if (typeof data === 'string') return data;
  if (data instanceof ArrayBuffer) return new TextDecoder('utf-8').decode(data);
  if (ArrayBuffer.isView(data)) return new TextDecoder('utf-8').decode(data);
  // A JSON content type is parsed by the HttpClient before responseType is considered.
  return data === undefined || data === null ? '' : JSON.stringify(data, null, 2);
}

/** Reads the file name from a Content-Disposition header (RFC 6266), preferring `filename*`. */
export function fileNameFromDisposition(header: string | undefined): string | undefined {
  if (!header) return undefined;
  const extended = /filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/.exec(header);
  if (extended?.[1]) {
    try {
      return sanitizeFileName(decodeURIComponent(extended[1].trim()));
    } catch {
      // fall through to the plain form
    }
  }
  const plain = /filename\s*=\s*"?([^";]+)"?/.exec(header);
  return plain?.[1] ? sanitizeFileName(plain[1].trim()) : undefined;
}

function sanitizeFileName(name: string): string | undefined {
  const base = name.split(/[\\/]/).pop()?.trim();
  return base ? base : undefined;
}
