# CreatorLink YouTube Integration – Step 2A: Backend Read-Only Audit

> **Scope:** Strictly read-only audit. No application source files were created or modified.

---

## 1. Existing Backend Folder Structure & Relevant File Paths

- **App & Route Mounting**:
  - `backend/src/app.js` — Mounts `/api` (`line 55`) and `errorMiddleware` (`line 58`).
  - `backend/src/routes/index.js` — Mounts `/creator/instagram` (`line 75`) and `/creator/facebook` (`line 76`).
- **Instagram Module** (`backend/src/modules/creator/instagram/`):
  - `instagram.route.js`, `instagram.controller.js`, `instagram.service.js`, `instagram.model.js`, `instagramOAuthState.model.js`, `instagramOAuthState.helper.js`.
- **Facebook Module** (`backend/src/modules/creator/facebook/`):
  - `facebook.route.js`, `facebook.controller.js`, `facebook.service.js`, `facebook.model.js`, `facebookProfile.model.js`, `facebookOAuthState.model.js`, `facebookOAuthState.helper.js`.
- **Shared Utilities & Middleware**:
  - `backend/src/middleware/auth.middleware.js` (`authenticateUser`, `lines 10-71`)
  - `backend/src/middleware/role.middleware.js` (`authorizeRoles`, `lines 7-31`)
  - `backend/src/middleware/rateLimiter.middleware.js` (`express-rate-limit` limiters)
  - `backend/src/middleware/error.middleware.js` (`errorMiddleware`, `lines 5-16`)
  - `backend/src/utils/helpers/encryption.helper.js` (`encryptToken`, `decryptToken`)
- **Social Sync Scheduler**:
  - `backend/src/modules/creator/socialSync/socialSyncScheduler.service.js` (`runSocialSyncJob`, `lines 81-341`)
  - `backend/src/modules/creator/socialSync/socialSyncLock.model.js` (`SocialSyncLock`)
  - `backend/src/scripts/runSocialSyncScheduler.js`
- **Creator Onboarding & Profile**:
  - `backend/src/modules/creator/profile/profile.service.js` (`getMyProfileService`, `completeOnboardingService` at `line 599`)
  - `backend/src/modules/creator/profile/profile.controller.js` (`completeOnboarding` at `line 96`)
  - `backend/src/modules/creator/profile/profile.route.js` (`POST /complete-onboarding` at `line 56`)
- **YouTube Step 1 Files** (`backend/src/modules/creator/youtube/`):
  - `youtubeConnection.model.js`, `youtube.model.js`, `youtubeOAuthState.model.js`, `youtubeOAuthState.helper.js`.

---

## 2. Instagram vs. Facebook OAuth Flow Comparison

| Area | Instagram | Facebook |
| :--- | :--- | :--- |
| **Initiation** | `GET /api/creator/instagram/connect` (`META_CONFIG_ID`) | `GET /api/creator/facebook/connect` (`META_FACEBOOK_CONFIG_ID`) |
| **Callback** | `GET /api/creator/instagram/callback` (public) | `GET /api/creator/facebook/callback` (public) |
| **Multi-Account** | `>1` accounts → encrypted selection ticket → `POST /pending-accounts` + `POST /select-account` | Persists all discovered Pages directly in callback |
| **Token Storage** | `InstagramAccount.encryptedAccessToken` | `FacebookAccount.encryptedPageAccessToken` + `FacebookProfile.encryptedUserAccessToken` (`select: false`) |
| **Profile Sync** | Updates `CreatorProfile.followerCount`, `engagementRate`, `socialLinks.instagram` | Updates `CreatorProfile.socialLinks.facebook` only |

---

## 3. Authentication, Authorization & Rate Limiting

- **Auth Middleware**: `authenticateUser` (`auth.middleware.js:10-71`) reads `req.cookies?.accessToken`, verifies JWT, checks `Auth.passwordVersion`, and sets `req.user`.
- **Role Middleware**: `authorizeRoles("creator")` (`role.middleware.js:7-31`) enforces `req.user.role === "creator"`.
- **Rate Limiter**: `rateLimiter.middleware.js` currently only defines password limiters (`changePasswordLimiter`, `forgotPasswordLimiter`, `resetPasswordLimiter`). Dedicated `socialOAuthLimiter` (keyed by `req.user?.userId`) and `socialCallbackLimiter` (IP-based) must be added for YouTube routes.

---

## 4. Token Encryption, Scheduler & Onboarding Validation

- **Encryption**: `encryption.helper.js` uses `AES-256-GCM` with `TOKEN_ENCRYPTION_KEY` (64-hex) and a 12-byte random IV (`{ iv, content, tag }`).
- **Scheduler**: `runSocialSyncJob` (`socialSyncScheduler.service.js:81-341`) acquires a 15-minute `SocialSyncLock` distributed lease and runs `syncStaleInstagramAccounts` then `syncStaleFacebookAccounts` sequentially. `syncStaleYouTubeAccounts` should be hooked in here.
- **Onboarding Validation**: `completeOnboardingService` (`profile.service.js:599`) queries `InstagramAccount` (`line 616`) and `FacebookAccount` (`line 779`) for `status: "CONNECTED"`. YouTube must add a 4-part check verifying `YouTubeAccount` (`status: "CONNECTED"`, valid `channelId`) AND its linked `YouTubeConnection` (`status: "CONNECTED"`), both owned by `userId`.

---

## 5. Proposed YouTube Backend Structure & Responsibilities

### New Files (`backend/src/modules/creator/youtube/`)
- `youtube.service.js` — OAuth URL (`access_type=offline`, conditional `prompt=consent`), callback handling, `connectionId`-locked token refresh (`oauth2.googleapis.com/token`), refresh-token preservation, `invalid_grant` cascading `EXPIRED`, `channels.list` + `playlistItems.list` + conditional `videos.list` (10s `AbortController`), pending-channel/select-channels, channel & connection disconnect (with best-effort `oauth2.googleapis.com/revoke`), `syncStaleYouTubeAccounts`.
- `youtube.controller.js` — `asyncHandler` controllers for all endpoints.
- `youtube.route.js` — Standardized routes: `GET /connect`, `GET /account`, `POST /refresh`, `POST /sync`, `POST /channels/:channelId/refresh`, `DELETE /channels/:channelId`, `DELETE /connection`, `POST /pending-channels`, `POST /select-channels`, and public `GET /callback`.

### Modified Files
- `backend/src/middleware/rateLimiter.middleware.js` — Add `socialOAuthLimiter` and `socialCallbackLimiter`.
- `backend/src/routes/index.js` — Mount `router.use("/creator/youtube", creatorYouTubeRoutes)`.
- `backend/src/modules/creator/socialSync/socialSyncScheduler.service.js` — Add `syncStaleYouTubeAccounts` to `runSocialSyncJob`.
- `backend/src/modules/creator/profile/profile.service.js` — Enrich `youtubeConnection` in `getMyProfileService` and enforce YouTube connection in `completeOnboardingService`.

---

## 6. Potential Risks & Recommended Implementation Order

- **Risks**: Google Testing-mode 7-day refresh-token expiry (`invalid_grant`), concurrent token refresh across channels sharing one `YouTubeConnection` (mitigated by `connectionId` lock), quota exhaustion if `search.list` were used (mitigated by `playlistItems.list`), and missing `YOUTUBE_CLIENT_ID` / `YOUTUBE_CLIENT_SECRET` / `YOUTUBE_REDIRECT_URI` env vars.
- **Recommended Order**:
  1. Add `socialOAuthLimiter` & `socialCallbackLimiter` to `rateLimiter.middleware.js`.
  2. Implement `youtube.service.js`, `youtube.controller.js`, `youtube.route.js`, and mount in `routes/index.js`.
  3. Hook `syncStaleYouTubeAccounts` into `socialSyncScheduler.service.js`.
  4. Update `profile.service.js` (`getMyProfileService` + `completeOnboardingService`).
