# Security

Kineframe is a static website. It has no server, accounts or secrets, and it stores workout data only in the visitor's own browser.

If you find a vulnerability (for example a way to run script through imported data), please report it privately using GitHub's "Report a vulnerability" option on the Security tab of this repository, rather than a public issue. Please include the steps to reproduce it. This is a personal project, so there is no guaranteed response time.

Deployment sends a Content-Security-Policy and other headers from `vercel.json`. Imported JSON is validated and cleaned in `src/store.js` and all text is inserted as text, never as HTML.
