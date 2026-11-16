# NewClient / server integration TODO

Reviewed: 2026-11-12. Compared this Expo application with `../Server/SURRO_SERVER`. Server-owned work is in [the server checklist](../Server/SURRO_SERVER/NEWCLIENT_API_TODO.md). Paths below are relative to this repository.

Source review of API services, authentication/session handling, stores, and principal payment, subscription, chat, KYC, profile and reward flows. This is not an exhaustive runtime/device audit. No live account, database or provider calls were made; pre-existing working-tree changes were preserved. M01/M02 payment handling and M03 account isolation were implemented; fully completed items M09, M13 and M28 were removed from this checklist.

Validation: the account-session A -> logout -> B smoke test passed. ESLint reports no errors in the changes, though existing warnings remain. Full TypeScript checking still exits 1 with existing errors in chat, notifications and profile areas; M04 remains open. No build/submit scripts were run.

P0 = financial/privacy release blocker; P1 = broken core flow; P2 = other functionality/maintenance. Each checkbox includes evidence, required change and a completion check.

## P0 — Payment and account isolation


## P1 — Core flows

- [ ] **M04. Repair the typecheck blocker and rerun full checks.** Wrap the adjacent JSX roots at `components/examples/GalleryExample.tsx:108`. Then resolve subsequent compiler errors rather than assuming this is the only one. Also inspect `services/appBootstrapper.ts`: Promise.allSettled returns an array result but is assigned to Promise<void>. Complete when the full no-emit command passes.
- [ ] **M05. Correct subscription paths and response adapters.** `services/subscriptionApi.ts` calls singular /subscription; server uses /subscriptions. `types/subscription.ts` and `components/subscription/SubscriptionScreen.tsx` expect regions[] instead of region and isSubscribed instead of active/subscription. Align activation response fields, INTENDED_PARENT role and nullable features. Complete when actual server fixtures load pricing, active status and activation without fallback defaults.
- [ ] **M06. Fix subscription pricing presentation.** SubscriptionScreen selects only the first monthly/yearly plan and divides yearly price by intervalCount rather than 12 * intervalCount. Render all applicable tiers, use returned currency and safely normalize features. Complete with multiple tiers and one-/two-year price examples.
- [ ] **M07. Integrate one supported unlock contract.** `services/unlockApi.ts` uses /unlocks/fees/:role, /unlocks/status/:id, /unlocks and a paginated history; none are implemented. Existing server purchase is /surrogates/:profileId/unlock and has different semantics. Coordinate S01/S02 instead of simply redirecting the URL or trusting client prices. Complete when quote, purchase, reload, repeat purchase and authorized chat work for each supported role.
- [ ] **M08. Preserve user IDs separately from profile IDs.** `store/surrogates/actions.ts` maps profile.id and drops userId; chat expects a user ID. `hooks/useUnlock.ts` compares unlockedBy to user.userId while real auth responses use user.id. Define distinct userId/profileId fields and normalize identity at the boundary. Complete when a real, non-dev account opens the intended user's chat and recognizes its own unlock.


- [ ] **M10. Wire live chat and read receipts end to end.** `lib/socket.ts` connect/disconnect functions have no callers; current chat flow uses REST. /chat/messages/read is absent and its failure is swallowed; list responses lack unreadCount. Add authenticated connection, room joins, deduplication, reconnect and cleanup, using the server's agreed event/read contract. Complete with two devices receiving REST-originated messages, correct badges and persisted read state. Depends on S05.
- [ ] **M11. Align payment methods and initiation shapes.** `paymentMode.tsx` still maps Flutterwave/Interswitch while the server implements Paystack/Stripe. Stripe returns a client secret, not the required checkout URL. Expose supported methods only and implement the correct provider flow with discriminated response types. Complete with sandbox success/cancel/failure for every visible option.
- [ ] **M12. Fix KYC upload and status contracts.** `app/kyc/face-scan.tsx` sends faceScan; server accepts only idFront/idBack, causing unexpected-file rejection. /kyc/status is absent and submit returns message/result rather than kycStatus. Coordinate selfie/idType support and use an agreed status endpoint or auth/me. Complete with device multipart upload and subsequent pending/approved/rejected refresh.


- [ ] **M14. Fix social-login payloads.** `store/auth/actions.ts` sends Apple identityToken containing an AppleAuth object, while the server expects idToken and role. Google treats role as optional but the DTO requires it. Align both flows and distinguish registration role from existing-account login. Complete with new and returning Apple/Google users. Depends on S12 for the chosen role policy.
- [ ] **M15. Establish the token before authenticated bootstrap.** Login/social login set isAuthenticated before awaiting secureSet(auth_token), while root bootstrap immediately starts authenticated requests. Store and validate the token first, then publish session readiness; handle storage failure and hydrated stale sessions. Complete when slow storage does not trigger a false 401/logout.
- [ ] **M16. Correct notification settings and read state.** `services/notificationApi.ts` sends emailPromotions/smsPromotions/pushNotificationPromotions; server DTO uses emailNotification/smsNotification/pushNotification. Reminders GET returns an array rather than the declared settings object; PATCH /notifications/:id is absent. Adapt the agreed contracts and distinguish failed saves from success. Complete when toggles and read badges persist after relaunch.
- [ ] **M17. Match push tokens to the delivery transport.** `hooks/usePushNotifications.ts` registers Expo push tokens, but the server sends through Firebase Admin. Agree Expo delivery or native-token delivery, handle token rotation and account/logout registration, and refresh state on receipt. Complete on physical Android and iOS devices with correct account targeting.
- [ ] **M18. Gate unsupported withdrawals and bank management.** `services/walletApi.tsx` calls /wallet/bank/accounts and /wallet/withdraw which have no controllers. Disable unavailable actions with clear status until S08 exists, then map validated responses. Complete when no visible withdrawal/bank action silently calls a missing API.
- [ ] **M19. Align ad display, statistics and reward flows.** `services/adApi.ts` calls missing /ads/current, /ads/claim and /ads/analytics; /ads/current can be treated as an ad ID. /ads/daily-stats DOES exist but returns impression/click statistics, not adsWatchedToday/earnedToday/dailyMax. Use active-ad and impression/click APIs where appropriate, and gate reward claims until S09 provides a secure contract. Complete when display/tracking works and rewards reflect persisted server credits.
- [ ] **M20. Handle unimplemented referral, resource and report features.** `services/referralApi.ts`, `resourceApi.ts` and `reportApi.ts` call /referrals, /referrals/redeem, /resources, /resources/bookmark and /reports/unresponsive without server routes. Coordinate S10/S11 or explicitly mark unavailable. Never substitute administrator routes. Complete with authenticated, user-scoped flows or clearly disabled entry points.
- [ ] **M21. Repair agent onboarding and match-preference calls.** `hooks/profile/useAgentProfile.ts` uses POST /agents/profile, but the server auto-creates the profile and exposes PATCH. Parent hooks/store call POST /intended-parents/match-preferences, which is missing. Reuse the supported profile update where semantically appropriate; agree the preference schema with S13. Complete when agent onboarding and parent preference saving survive reload.

## P2 — Data accuracy and maintainability

- [ ] **M22. Load all discovery pages.** `services/profileApi.ts` getSurrogatesList supplies no pagination and `store/surrogates/actions.ts` consumes only the returned results. Add page/limit metadata, load-more and server-side filter handling. Complete with a dataset larger than the server's default page size and no duplicates.
- [ ] **M23. Restore saved-surrogate state from the server.** `store/surrogates/actions.ts` saved-ID fetch is a no-op. Use /intended-parents/saved and normalize profile IDs. Complete when saved indicators agree across relaunch and devices.
- [ ] **M24. Standardize errors and remove success-shaped fallbacks.** `services/httpClient.ts` rejects plain APIError values but auth callers read error.response.data; subscriptions and ad stats swallow failures into empty/zero data. Normalize message arrays and use status/message/details consistently. Complete when validation, offline, unauthorized and empty-data states remain distinguishable with retry.
- [ ] **M25. Use one environment configuration for REST and sockets.** `httpClient.ts` defaults to a production Railway API; `lib/socket.ts` defaults to dev.surrosantara.space and retains its first token. Resolve both from the selected deployment, refresh authentication on reconnect and validate missing configuration. Complete when staging/release communicate only with their intended services.
- [ ] **M26. Correct wallet adapters and currency display.** `services/walletApi.tsx` transaction helpers expect balance although server returns a message; UI funding labels assume NGN. Fetch authoritative wallet state or use an agreed receipt and display the transaction currency. Do not use arbitrary CREDIT as a top-up workaround. Complete when all purchases update balances accurately without undefined/false-zero values.
- [ ] **M27. Fix gallery cache response handling and role parity.** `services/galleryApi.ts` refreshGalleryCache reads response.images although getGalleryImages returns data.images; caching only nonempty results can retain stale data. Handle empty lists and expiry. Coordinate S14 so agents can delete their own uploads. Complete with upload/delete-to-empty, relaunch and role-switch checks.


- [ ] **M29. Remove or repair stale API helpers.** `authApi.ts` declares /auth/refresh-token and /auth/logout although neither exists; `profileApi.ts` legacy PATCH branch sends PUT and generic user helpers target admin-restricted APIs. Audit callers before wiring these helpers into UI; remove dead code or implement a supported contract. These declarations alone do not prove currently visible flows fail.
- [ ] **M30. Add contract and device regression coverage.** No test script is defined. Add focused service fixtures for strict DTOs and real response shapes, then exercise login, payment, unlock-to-chat, subscription, KYC, push and account switching on devices. Complete with passing typecheck and documented staging results; keep build/submission separate from test execution.

## Route comparison summary

All paths below are relative to /api/v1.

| Area | Client expectation | Server snapshot |
| --- | --- | --- |
| Subscription | /subscription/*; regions[]; isSubscribed | /subscriptions/*; region; active/subscription |
| Chat create/read | partnerId; PATCH /chat/messages/read | otherUserId; no read controller route |
| Payments | verify(reference); URL checkout for all | verify(reference, gateway); provider-specific results |
| Unlock | /unlocks/*, generic targetUserId | /surrogates/:profileId/unlock only |
| KYC | faceScan upload; /kyc/status | idFront/idBack only; no status route |
| Notifications | promotion booleans; PATCH /:id | notification booleans; no read PATCH |
| Push | Expo token | Firebase Admin sender |
| Banking | accounts CRUD, withdrawal | not implemented |
| Ads | current/claim/analytics; reward statistics | active list, impression/click, aggregate daily statistics |
| Referral/resources/report | member APIs | absent; admin referral APIs are separate |
| Agent profile | POST /agents/profile | GET/PATCH; profile auto-created |
| Match preferences | POST /intended-parents/match-preferences | no matching route |

Recommended order: address server financial/privacy blockers and M01-M04 first; then agree contracts for payments, unlock/chat, subscriptions and KYC before enabling dependent features.

