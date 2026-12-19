# Quiz content and account operations

## Staging and release

Point `EXPO_PUBLIC_QUIZ_API_URL` at the staging Hosting site's `/api/quiz/` path. Configure the admin app and Google sign-in against the same Firebase project. For local HTTP testing, the quiz API also runs in the Firebase emulators. Android emulator clients can use the Functions endpoint through `10.0.2.2` when using an emulator-aware auth configuration.

Deploy the quiz Functions code, Firestore rules and indexes, and the Hosting build to the release environment. Check that the deployed Hosting rewrite serves `GET /api/quiz/manifest`. Before the first publication this returns JSON `null`. The bundle remains playable with no remote release.

In the admin panel, open **Quiz Management → Import the bundled quiz**. Validate the imported draft and confirm 600 questions and 120 lessons before publishing. The import preserves the existing editorial status. A live publication exposes the release ID and checksum through the manifest. Admin changes are drafts until published. Restoring an earlier release updates what the app downloads and preserves the current draft for editing.

On two Android test devices, sign in to the same Google account. Complete rounds and save questions on both, including one run offline. Verify that the dashboard and history converge after reconnecting and that the daily reward stays once per day. Sign in to a second Google account on one device and check that its quiz progress is isolated. Test a downloaded bank without a network connection before releasing the app.

Check quiz deployment logs for publishing errors. The existing app analytics collects `quiz_content_delivery` with download or fallback status and `quiz_account_sync_failed` for account sync failures. Their event properties contain no question text, selected choices, or account identifiers.

## Verified account deletion

The existing account deletion page sends a request to the operator for identity verification. After verifying the request and resolving the user's Firebase UID, run the following from the repository with Firebase Admin credentials authorized for the named project.

```sh
node firebase/functions/delete-progress-account.mjs FIREBASE_PROJECT_ID VERIFIED_USER_UID
```

The operation blocks further writes by that UID and deletes its Firebase Authentication account, synced daily progress, quiz summary and quiz subcollections. It can be retried if interrupted. Local data on a user's phone can be cleared separately through the app or device settings.
