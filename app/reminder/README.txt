HOMEKEEP — PWA Standalone + Persistent Sessions + Google Apps Script API

FILES
- Index.html: standalone mobile-friendly frontend
- Code.gs: Apps Script API and complete spreadsheet setup function
- manifest.json: PWA install metadata
- sw.js: service worker; caches only public app shell, never API/private data
- icon-192.png and icon-512.png: app icons

SHEET SETUP
1. Create a Google Spreadsheet and a private Drive folder for attachments.
2. Apps Script: paste Code.gs. In Project Settings > Script Properties set SPREADSHEET_ID and UPLOAD_FOLDER_ID.
3. Run setupHomeKeep() once. It creates all seven sheets and headers: Households, Users, Memberships, Categories, Items, AuditLog and Sessions. It also adds default categories. It can be run again safely; existing data rows are preserved.
4. Set Apps Script project timezone to Asia/Kolkata.
5. Deploy as Web app, execute as Me. Restrict access to Google accounts if suitable for your household. Copy /exec URL.
6. Replace PASTE_YOUR_APPS_SCRIPT_WEB_APP_URL_HERE in Index.html.
7. Host ALL frontend files (Index.html, manifest.json, sw.js and both PNG icons) together at the root of an HTTPS site. PWA install/service workers require HTTPS (localhost for development).
8. Open the site. Supported browsers show an install banner when the browser says installation is available. On iOS, use Share > Add to Home Screen. A website cannot force the native install prompt on first page load; the browser controls eligibility and timing.

PERSISTENT LOGIN
Login token is stored in browser localStorage and the SHA-256 hash is stored in the Sessions sheet. The session remains active until explicit logout or manual deactivation of the session row. It is not an expiring cache session. Logging out marks the server-side session inactive and clears the local token. For security, do not use this on shared/public devices; use Sign out. If a device is lost, deactivate its Sessions row in the spreadsheet.

SECURITY
- Never share the spreadsheet, Apps Script project or private upload folder with household members.
- All active members of a household currently can view/edit/delete that household's items.
- Password authentication in this starter build does not verify email ownership; use unique strong passwords and add verified identity/OTP before sensitive use.
- Permanent sessions are convenient but increase risk if a device is lost. Add session revocation UI and optional device/session expiry for production.
- Attachments are limited to 5 MB. The app grants Drive viewer access to the registered email; it must be a Google account and your Workspace sharing policy must allow this.
- Service worker caches only the static HTML/app shell. API responses and household data are not cached.
- Apps Script quotas and Google Sheets are suitable for a small household/community tool, not a high-scale SaaS.
