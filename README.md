# Kitchen log

A small installable web app (PWA) for collecting a month of household food data: meals, grocery receipts and online orders, and food-habit check-ins.

- Data is stored on the phone (IndexedDB) and, after Google sign-in, copied to a "Kitchen log" Google Sheet and `kitchen-log.json` in the person's own Drive (scope `drive.file`: the app only sees files it created).
- Receipts are read on the phone with Tesseract.js (bundled in `vendor/`, Apache 2.0). Photos are never uploaded or stored.
- Reminders are added to the phone calendar as an `.ics` file.
- No server, no tracking, no third-party scripts except Google sign-in.

Setup: see `SETUP.md`. Put the OAuth client ID in `config.js`.
