# BillSaathi UI checkpoint

The 25 December 2026 redesign builds on `d075b0b`. It uses the existing Expo version, data model and reminder service. It adds Plus Jakarta Sans and bundles the SVG icons in `assets/figma` through the Metro transformer.

## Changes

- Home, Bills and bill details use the same colours for overdue, due-today and paid amounts. Notifications and auto-pay confirmations have visible prompts.
- Setup, bill entry, payment, backup and settings use more compact controls. The existing System, Light, Dark and Larger text settings still apply.
- Notes groups pinned and recent items in a grid that adapts to text size. Use the pencil to write, + for voice or photos, ⋮ for note actions, and ✓ to save. Back prompts before discarding unsaved edits.
- Navigation and persistence live in `App.tsx`. Shared controls and colours live in `src/components`, icons in `src/icons`, and screens in `src/pages`. See the [user guide](BillSaathi_User_Guide.md) for the updated flows.

## Verification

All 13 app tests and 7 native reminder tests passed. The TypeScript check, Android bundle, local release build and APK signature verification also passed. The internal test build is version 1.4.0 (6), with arm64-v8a and x86_64 support and local debug signing.

An isolated Android 16 emulator with synthetic records covered setup, custom recurrence, backup restore, light and dark themes, larger text, payment history, receipt options, warning colours and note search. A note with text, a photo, a recording and a daily reminder survived saving, reopening and an APK update. Playback controls and the unsaved-edit prompt were also checked.

## Resuming verification

Run the checks in the [README](README.md#verification). To reproduce the local build with cached dependencies, set `NODE_ENV=production` and run the following from `android` in PowerShell.

```powershell
.\gradlew.bat :app:assembleRelease :billsaathi-reminders:testDebugUnitTest "-PreactNativeArchitectures=arm64-v8a,x86_64" --max-workers=2 --offline
```

The output is `android/app/build/outputs/apk/release/app-release.apk`. The physical-phone pilot remains separate. It should cover microphone quality, camera access, fingerprint unlock, backup restore and reminder delivery while the app is closed and after a reboot.
