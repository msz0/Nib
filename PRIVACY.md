# Privacy Policy — Nib

**Last updated: November 28, 2026**

Nib is a Windows desktop companion. This document describes behavior visible in the Nib source code reviewed for this documentation. It is **not** a promise that third-party services, modified builds, or future releases behave identically.

## Account requirements

The core desktop app does not require a Nib account. Optional services such as Spotify and Anthropic may require their own accounts or credentials. An optional Nib support account uses an email sign-in link; connecting an account alone does not turn on telemetry or remote support.

## Data stored or processed on your computer

| Feature | What Nib handles | Where / how |
| --- | --- | --- |
| Settings and customization | Widget choices, launcher preferences, file sorting destinations, and other settings | Local `settings.json` in the Electron user-data folder |
| Live weather | Current weather and air-quality snapshot, including forecast values | Cached in local `settings.json`; device coordinates are used for each lookup but are not saved |
| Notes | Notes that you create | Local `notes.json` in the Electron user-data folder |
| Clipboard widget | Recent copied text, up to 12 entries of up to 2,000 characters each | Application memory while enabled; not intentionally written to a clipboard-history file |
| AI chat | Your prompts, recent chat context, and API key | Recent conversation held in application memory; API key stored locally using Electron `safeStorage` when supported |
| Spotify | Access and refresh tokens needed for the connection | Local encrypted token file using Electron `safeStorage` |
| Apple Calendar | Public iCloud calendar URL (a bearer link that grants read access) | Local encrypted `apple-calendar-url.bin` in the current Windows user's Electron user-data folder |
| Nib Calendar | Events created in Nib, including title, time, location, notes, and Google event ID when synced | Local `nib-calendar-events.json` in the current Windows user's Electron user-data folder |
| Google Calendar | OAuth refresh token; the OAuth Client ID is a public app identifier | Refresh token in local encrypted `google-calendar.bin`; Client ID in local `settings.json` |
| File organizer | Paths of files you drop or choose to tidy | Files are moved locally; a limited Undo history is held in application memory |
| Claude Code integration | Events sent by Claude Code hooks, including tool names and some tool input | Delivered to the local Nib process for display or permission interaction |
| Nib support account | Email address used for sign-in; account UUID and a random installation UUID | Supabase Auth handles email sign-in; refresh token is stored locally encrypted with Electron `safeStorage` |
| Opt-in support telemetry | Account/installation IDs, app version, platform, last-seen time, daily counts of feature tabs opened | Sent to Nib's configured Supabase project only after explicit opt-in in Settings → General |
| Approved support actions | Update requirement, allowlisted feature setting, predefined repair, or a request to share limited diagnostics | Received only while support is enabled; repairs/flags are fixed allowlists; diagnostic upload asks again and excludes raw logs |

**Important:** A public calendar URL grants read access to anyone who has the link. Treat it as a secret. Nib encrypts the URL with Electron `safeStorage`; it is not included in `settings.json` or sent to a Nib server. Disconnect Apple Calendar in Settings to remove the saved URL.

Google Calendar uses OAuth in the system browser and requests access to calendar events on the signed-in account’s primary calendar. Nib stores the refresh token with Electron `safeStorage`. Calendar event details are read from Google when the calendar view is opened; Nib-created events are also sent to Google when connected. Disconnecting removes Nib’s local token but does not delete Google events or revoke access from Google’s account settings. Events created in Nib are stored locally even when Google is disconnected.

## When Nib accesses the internet

Nib may communicate with the following services when features are used:

- **Anthropic API:** If you configure AI chat, your messages and limited recent conversation context are sent to the configured API endpoint with your API key. Consult Anthropic's privacy information for that service's handling of data.
- **Spotify:** If you connect Spotify, Nib uses Spotify's authorization and playback APIs to obtain and control playback state.
- **Apple Calendar:** If you connect a public Apple Calendar link, Nib requests its iCloud-hosted calendar feed every 30 seconds while running. The link is sent only to iCloud HTTPS hosts, and anyone holding it may read that public calendar. Nib does not send calendar data to a Nib server and does not create, change, or delete events.
- **Google Calendar:** If connected, Nib exchanges OAuth authorization with Google and requests events from the account’s primary calendar. Nib may create, update, and delete events there when you perform those actions in Nib. Events you create in Nib are stored locally and copied to Google while connected. Nib does not send Google or local calendar data to a Nib server.
- **Live weather (optional):** After you enable it and grant location permission, Nib sends your coordinates to Open-Meteo’s weather and air-quality APIs for current conditions and forecasts. Results are cached locally for 5 minutes; coordinates are kept only in memory while Nib runs and are not saved or sent to a Nib server.
- **Lyrics and artwork services:** Music metadata may be used to retrieve lyrics or album artwork from third-party services.
- **GitHub / release infrastructure:** Packaged builds check for updates and can download an update after you agree.
- **Nib Support / Supabase (optional):** If you connect a Nib account and explicitly enable remote support, Nib sends the limited identifiers and aggregate usage listed above, refreshes last-seen state, and checks for approved actions. Disconnecting or disabling consent stops action polling. Revoking consent also requests deletion of stored usage counts and diagnostic rows and cancels queued actions; if offline, deletion is retried when the account reconnects.

This policy does **not** claim Nib works completely offline or that no network requests occur.

## What you can control

- Enable or remove widgets in Settings.
- Disconnect Spotify or Claude Code integration.
- Disconnect Apple Calendar to remove its saved local URL.
- Disconnect Google Calendar to remove Nib's saved refresh token; manage or revoke the app’s authorization from your Google Account if desired.
- Turn off Live weather in Settings → Island to stop location lookups.
- Delete Nib-created events from the Nib calendar; deleting the local data file does not delete the corresponding events in Google Calendar.
- Disconnect the optional Nib support account or turn off its consent switch in Settings → General. This disables remote support on the PC and requests deletion of its stored usage and diagnostics. Account email is handled by the configured Supabase Auth project.
- Remove the saved AI chat API key using the tray menu.
- Clear the in-app clipboard list; quitting Nib also clears its in-memory clipboard history.
- Remove notes and settings from the app, where supported, or delete Nib's user-data folder after closing the app and backing up anything you want to retain.

Uninstalling the app may not automatically delete the Electron user-data folder. Deleting data on your device does not erase copies already submitted to third-party services.

## Security limitations

Nib's current implementation uses a local HTTP listener for integrations and offers functionality that can move files, open programs, and interact with Claude Code. Localhost-only access does not make those features risk-free. Do not assume clipboard content or integration events are appropriate for secrets.

## Changes to this policy

Update this file whenever Nib's data handling, integrations, permissions, or storage behavior changes. If a newer release behaves differently, the documentation for that release should take precedence.

## Questions and privacy concerns

Use the project's [GitHub issue tracker](https://github.com/msz0/nib/issues) for non-sensitive questions. Do not post credentials or private calendar URLs in public issues. For sensitive security reports, follow [SECURITY.md](SECURITY.md).
