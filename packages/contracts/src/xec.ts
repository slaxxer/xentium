// XEC = Xentium Error Code. Format: XEC-<DOMAIN>-<NNNN>.
// Shared across backend + frontend so error-handling UI can render localized
// messages keyed off these codes (§14).

export const XEC = {
  // API
  API_VALIDATION: "XEC-API-4001",
  API_FORBIDDEN: "XEC-API-4003",
  API_ENCODED_BODY: "XEC-API-4150",
  API_NOT_FOUND: "XEC-API-4004",
  API_CONFLICT: "XEC-API-4009",
  API_RATE_LIMIT: "XEC-API-4290",
  API_INTERNAL: "XEC-API-5000",

  // Auth
  AUTH_INVALID_CREDENTIALS: "XEC-AUTH-1001",
  AUTH_SESSION_EXPIRED: "XEC-AUTH-1002",
  AUTH_BANNED: "XEC-AUTH-1003",
  AUTH_BANNED_PERMANENT: "XEC-AUTH-1004",
  AUTH_EMAIL_UNVERIFIED: "XEC-AUTH-1005",
  AUTH_PASSWORD_POLICY: "XEC-AUTH-1006",
  AUTH_EMAIL_TAKEN: "XEC-AUTH-2001",
  AUTH_USERNAME_TAKEN: "XEC-AUTH-2002",
  AUTH_EMAIL_CODE_INVALID: "XEC-AUTH-2003",
  AUTH_RESET_TOKEN_INVALID: "XEC-AUTH-1007",
  AUTH_UNAUTHENTICATED: "XEC-AUTH-1008",   // protected route hit without a Bearer token
  AUTH_TOKEN_INVALID: "XEC-AUTH-1009",     // access token failed verification / expired
  AUTH_NO_SESSION: "XEC-AUTH-1010",        // refresh attempted without a session cookie
  AUTH_LINK_INVALID: "XEC-AUTH-1011",      // sign-in link unknown, used or expired
  AUTH_PASSKEY_FAILED: "XEC-AUTH-1050",    // WebAuthn ceremony did not verify
  AUTH_PASSKEY_UNAVAILABLE: "XEC-AUTH-1051", // passkeys cannot work on this install (no secure origin)
  AUTH_OAUTH_FAILED: "XEC-AUTH-1060",      // provider exchange / state / profile failed
  AUTH_OAUTH_EMAIL_TAKEN: "XEC-AUTH-1061", // provider email belongs to an existing, unlinked account
  AUTH_OAUTH_UNAVAILABLE: "XEC-AUTH-1062", // provider not configured / disabled
  AUTH_LAST_SIGNIN_METHOD: "XEC-AUTH-1063", // removing it would leave no way to sign in
  AUTH_2FA_CODE_INVALID: "XEC-AUTH-1070",  // authenticator or recovery code is wrong
  AUTH_2FA_CODE_USED: "XEC-AUTH-1071",     // right code, already spent (wait for the next one)
  AUTH_2FA_LOCKED: "XEC-AUTH-1072",        // too many wrong codes for this account (429)
  AUTH_2FA_STEP_EXPIRED: "XEC-AUTH-1073",  // the sign-in waited too long for its code
  AUTH_2FA_REQUIRED: "XEC-AUTH-1074",      // this account must turn on two-factor sign-in first
  AUTH_STEP_UP_REQUIRED: "XEC-AUTH-1075",  // confirm this action with a code (X-Xentium-OTP)
  AUTH_2FA_STATE: "XEC-AUTH-1076",         // already on / not on / setup not started
  AUTH_INVITE_REQUIRED: "XEC-AUTH-1020",
  AUTH_INVITE_INVALID: "XEC-AUTH-1021",
  AUTH_BETA_REQUIRED: "XEC-AUTH-1030",
  AUTH_BETA_CODE_INVALID: "XEC-AUTH-1031",
  AUTH_BETA_IP_LOCKED: "XEC-AUTH-1032",
  AUTH_LOCKED_OUT: "XEC-AUTH-1040",        // failed-login lockout (429) — details carry username/ip
  AUTH_NAME_REQUIRED: "XEC-AUTH-2004",
  AUTH_REGISTRATION_CLOSED: "XEC-AUTH-2010",
  AUTH_LEGAL_CONSENT_REQUIRED: "XEC-AUTH-2011", // terms / privacy published and not accepted
  AUTH_LEGAL_PENDING: "XEC-AUTH-2012", // signed in, but a legal document still has to be accepted

  // Permissions / RBAC
  PERM_DENIED: "XEC-PERM-1001",
  PERM_CONTENT_TOO_LONG: "XEC-PERM-1040",
  PERM_DAILY_LIMIT: "XEC-PERM-1041",
  PERM_ATTACHMENT_LIMIT: "XEC-PERM-1042",

  // Articles
  ARTICLE_NOT_FOUND: "XEC-ARTICLE-3001",
  ARTICLE_NOT_PUBLISHED: "XEC-ARTICLE-3002",
  ARTICLE_SLUG_TAKEN: "XEC-ARTICLE-3003",
  ARTICLE_COMMENTS_CLOSED: "XEC-ARTICLE-3004",

  // Legal documents
  LEGAL_NOT_FOUND: "XEC-LEGAL-3501",
  LEGAL_EMPTY: "XEC-LEGAL-3502",
  LEGAL_NOT_ASKABLE: "XEC-LEGAL-3503",
  // One-click core updates
  UPDATE_UNAVAILABLE: "XEC-UPDATE-4091",  // no updater on this server (install-service not run)
  UPDATE_BUSY: "XEC-UPDATE-4092",         // an update or rollback is already running or queued
  UPDATE_NOT_OFFERED: "XEC-UPDATE-4093",  // not the version the update check offers
  UPDATE_NO_ROLLBACK: "XEC-UPDATE-4094",  // nothing finished to roll back
  UPDATE_REAUTH: "XEC-UPDATE-4221",       // the password did not match // ask again: only a published document members must accept

  // Storage / Uploads
  STORE_FILE_TOO_LARGE: "XEC-STORE-7001",
  STORE_TYPE_NOT_PERMITTED: "XEC-STORE-7002",
  STORE_MIME_MISMATCH: "XEC-STORE-7003",
  STORE_PATH_FORBIDDEN: "XEC-STORE-7004",
  /** The image is larger than the surface it is for allows. Dimensions, not bytes —
   *  7001 already answers "too big to store", and a 32x32 badge slot refuses a
   *  perfectly small 512x512 PNG for a reason a size limit cannot express. */
  STORE_IMAGE_TOO_LARGE: "XEC-STORE-7005",

  // Plugin
  PLUGIN_INVALID_MANIFEST: "XEC-PLUGIN-2001",
  PLUGIN_PACKAGE_INVALID: "XEC-PLUGIN-2002",   // not a ZIP / zip-slip / missing or malformed manifest.json
  PLUGIN_ALREADY_INSTALLED: "XEC-PLUGIN-2003",
  PLUGIN_NOT_FOUND: "XEC-PLUGIN-2004",         // update/manage a plugin that isn't installed
  PLUGIN_VERSION_NOT_NEWER: "XEC-PLUGIN-2005", // update package version ≤ installed (forward-only)
  PLUGIN_UPLOAD_DISABLED: "XEC-PLUGIN-2006",   // manual .xtplugin upload is switched off by the admin
  PLUGIN_INVALID_MIGRATION: "XEC-PLUGIN-2010",
  PLUGIN_MIGRATION_MISSING: "XEC-PLUGIN-2011", // up/down migration file absent from the package
  PLUGIN_MIGRATION_CHECKSUM: "XEC-PLUGIN-2012",// applied migration modified since install
  PLUGIN_TABLE_NAMING: "XEC-PLUGIN-2013",      // migration object touches a reserved (xcf_/xentium_) name or violates the plugin's declared tablePrefix
  PLUGIN_DISABLED: "XEC-PLUGIN-2020",
  PLUGIN_INCOMPATIBLE: "XEC-PLUGIN-2030",
  PLUGIN_REFUSED: "XEC-PLUGIN-4220",           // an add-on's filter refused the action; details carry its message key

  // Forum plugin (XEC-FORUM-6xxx)
  FORUM_NODE_NOT_FOUND:    "XEC-FORUM-6001",
  FORUM_THREAD_NOT_FOUND:  "XEC-FORUM-6002",
  FORUM_POST_NOT_FOUND:    "XEC-FORUM-6003",
  FORUM_POST_ACTIVE:       "XEC-FORUM-6004",
  FORUM_POST_NOT_DELETED:  "XEC-FORUM-6005",
  FORUM_NODE_CLOSED:       "XEC-FORUM-6010",
  FORUM_SELF_COMMENT:      "XEC-FORUM-6011",
  FORUM_DISLIKE_OWN:       "XEC-FORUM-6012",
  FORUM_ACCESS_DENIED:     "XEC-FORUM-6020",
  FORUM_PARTICIPANT_EXISTS:"XEC-FORUM-6030",
  FORUM_POST_COOLDOWN:     "XEC-FORUM-6040",
  FORUM_THREAD_COOLDOWN:   "XEC-FORUM-6041",

  // License / Marketplace (XEC-LICENSE-9xxx)
  LICENSE_NOT_FOUND:         "XEC-LICENSE-9001",  // no entitlement for this plugin
  LICENSE_EXPIRED:           "XEC-LICENSE-9002",  // past expiry, past grace
  LICENSE_DOMAIN_MISMATCH:   "XEC-LICENSE-9003",  // entitlement domain != this site's domain (prod)
  LICENSE_CAP_REACHED:       "XEC-LICENSE-9004",  // download gate: no free production activation slot
  LICENSE_ACCOUNT_REQUIRED:  "XEC-LICENSE-9005",  // no connected marketplace account
  LICENSE_TOKEN_INVALID:     "XEC-LICENSE-9006",  // RS256 verify failed (tampered / wrong key)
  LICENSE_SOURCE_UNREACHABLE:"XEC-LICENSE-9007",  // marketplace unreachable — grace applies
  LICENSE_ALREADY_ACTIVE:    "XEC-LICENSE-9008",  // activate refused: a license is already active
  LICENSE_SERVER_REJECTED:   "XEC-LICENSE-9009",  // license server refused (4xx) — message carries the reason
  LICENSE_SITE_ID_MISSING:   "XEC-LICENSE-9010",  // no xcf_installs row — this instance has no identity to license

  // Marketplace artifact intake (XEC-MARKETPLACE-91xx) — download-gate failures
  MARKETPLACE_NO_ARTIFACT: "XEC-MARKETPLACE-9101",      // source has no downloadable artifact
  MARKETPLACE_DOWNLOAD_FAILED: "XEC-MARKETPLACE-9102",  // download unreachable / non-200
  MARKETPLACE_ARTIFACT_INVALID: "XEC-MARKETPLACE-9103", // size cap / sha256 / manifest-id mismatch

  // Moderation: a warning or a ban is always one of the site's templates
  MOD_TEMPLATE_REQUIRED: "XEC-MOD-4101",  // no template named, or not one of the action's mode
  MOD_TARGET_MISMATCH:   "XEC-MOD-4102",  // the content named is not by the member being warned or banned
  MOD_TARGET_REQUIRED:   "XEC-MOD-4103",  // the template names the content ({type}/{where}) and none was given
  MOD_LIFT_OTHERS_FORBIDDEN: "XEC-MOD-4104",  // lifting a ban someone else (or the system) issued needs moderation.ban.lift.others

  // Core
  CORE_THEME_NOT_FOUND: "XEC-CORE-8001",
  // An uploaded `.xttheme` failed validation. Deliberately NOT given a localized
  // string in the `errors` namespace: the server composes a message naming the file
  // and the rule, and `apiErrorMessage` prefers a localized string when one exists —
  // so a generic code here would replace the only useful part of the response.
  CORE_THEME_INVALID: "XEC-CORE-8002",
  CORE_MAINTENANCE: "XEC-CORE-8010",   // site in maintenance mode, requester not allowed

  // Outbound mail (XEC-EMAIL-86xx)
  EMAIL_TEMPLATE_UNKNOWN: "XEC-EMAIL-8601",  // no such template key
  EMAIL_NOT_CONFIGURED:   "XEC-EMAIL-8602",  // no SMTP host set — nothing to send through
  EMAIL_SEND_FAILED:      "XEC-EMAIL-8603",  // transport rejected the message; message carries the reason

  // Queue / background jobs
  QUEUE_JOB_FAILED: "XEC-QUEUE-5000",
  QUEUE_INVALID_SCHEDULE: "XEC-QUEUE-5001",  // admin-supplied cron/interval rejected
} as const;

export type XecCode = (typeof XEC)[keyof typeof XEC] | (string & {});
