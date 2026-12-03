# CVTailor

A free, local-first workspace for building CVs, cover letters, and a job search pipeline. No account, subscription, analytics, or remote service is required.

## View online

CVTailor is available on [GitHub Pages](https://cryptoumit.github.io/CVTailor/).

## Run locally

Install Node.js 20+ and npm, then run `npm install`, `npm run dev`. Use `npm run build` for a production build and `npm test` for the unit suite.

## Current functionality

- Private browser storage using IndexedDB, with autosaving and manual profile save.
- Master profile editing for contact details, summaries, experience and achievement libraries, education, skills, languages, certifications, projects, publications, awards, and custom sections.
- Multiple CV versions, template selection, preview, and browser print-to-PDF.
- Local PDF text import from the profile editor for recognizable contact details, summary, regular skills, languages, and dated work history with achievements.
- Editable DOCX export for CVs and cover letter drafts.
- 50 distinct declarative template definitions across eight categories, with search and ATS classifications.
- Single-column and editorial CV layouts use the full page width; side-rail layouts reserve a separate details column.
- Cover letter drafting, application tracking, and JSON backup/restore.
- Responsive, keyboard-friendly interface with dark mode by default and a light/dark workspace toggle.

PDF files with selectable text can be imported from the profile editor. Scanned PDFs require OCR and are not currently parsed. PDF export uses the browser's print dialog to preserve selectable document text; rendering can vary by browser. AI-assisted drafting, manual page-break controls, and richer tracker workflows are planned.

## Architecture

`src/model` owns validated persisted data and template metadata. `src/storage` provides the IndexedDB repository and backup portability. `src/components` contains reusable editing, preview, and navigation pieces; `src/App.tsx` composes screens. CV content is structured independently of template design. Templates are declarative combinations of layout, typography, palette, density, and accent treatment.

## Development

- `npm run dev` starts the Vite development server.
- `npm run build` type-checks and creates a production bundle.
- `npm test` runs unit tests.
- See [AGENTS.md](./AGENTS.md) for repository guidance and architecture boundaries.

All user content stays in this browser by default. Clearing browser storage removes local content, so export a JSON backup regularly. AI is not currently connected and no data is sent externally.


### Editing and imports
The profile editor edits the selected CV version when one is active, and changes autosave locally. Use **Save** to explicitly persist the current profile immediately. **Import PDF** extracts selectable text on this device and fills recognizable fields, including regular skills, languages, dated work history, and achievement bullets, without replacing other workspace data; review the results because PDF layouts vary. Scanned or password-protected PDFs may not import. Skills and languages accept comma-separated input. A validated CVTailor JSON backup can be restored from Settings after confirmation.

CV versions can customize section visibility and order, accent color, typeface, and spacing. Named snapshots save and restore a version’s profile and document settings. Undo and redo are available for edits during the current session.

The CV preview supports A4 and US Letter page sizes and adjustable zoom. To run the browser-based preview and pagination checks, install Chromium with `npm run test:render:install`, then run `npm run test:render`.
