// Account deletion and data export (GDPR Art. 15, 17, 20).
// Port of WildwoodComponents.Shared/Models/AccountDeletionModels.cs; the API is
// WildwoodAPI AccountController (api/account/deletion, api/account/export).

/** How the user confirms a deletion request. */
export type AccountDeletionConfirmation = 'password' | 'emailCode' | 'none';

/** A scheduled deletion of the signed-in user's account that can still be cancelled. */
export interface PendingDeletion {
  requestId: string;
  /** ISO 8601 date the account will be erased. */
  scheduledFor: string;
}

/** `GET api/account/deletion`: what the deletion UI needs for the signed-in user and their app. */
export interface AccountDeletionStatus {
  /** The app lets users delete their own account. */
  enabled: boolean;
  /** Days between the request and the erasure; 0 erases immediately. */
  gracePeriodDays: number;
  /** The app lets users download a copy of their data. */
  exportEnabled: boolean;
  /**
   * `password`: type the password. `emailCode`: the user has no password, so request a code
   * with `sendDeletionCode()` and type it. `none`: the app asks for no confirmation.
   */
  confirmation: AccountDeletionConfirmation;
  pending?: PendingDeletion | null;
}

/** Body of `POST api/account/deletion`. Send the field that matches `confirmation`. */
export interface AccountDeletionRequest {
  password?: string;
  emailCode?: string;
}

/** Status of a deletion request as returned by the API. */
export type AccountDeletionRequestStatus = 'Scheduled' | 'Completed' | 'Processing' | 'Cancelled' | (string & {});

/** `POST api/account/deletion`: the result of a deletion request. */
export interface AccountDeletionResult {
  requestId: string;
  /**
   * `Scheduled` (erased after the grace period; every session has been signed out),
   * `Completed` (erased now, grace period 0; `erasureReference` is set), or `Processing`
   * (an immediate erasure hit a temporary problem and will be retried; sessions are intact).
   */
  status: AccountDeletionRequestStatus;
  scheduledFor?: string | null;
  /** Set when the account was erased immediately. Show it to the user. */
  erasureReference?: string | null;
}

/** A downloaded copy of the user's data (`GET api/account/export`). */
export interface AccountDataExport {
  /** The export document as JSON text. A body the client already parsed is re-serialized, indented. */
  content: string;
  fileName: string;
  contentType: string;
}
