# Work Progress Tracker

A local-first app for tracking the hours you spend on work, study, lab, gym and anything else. It has categories with daily and weekly targets, a calendar, repeating entries, a live timer, charts and a spreadsheet view.

**Privacy:** there is no server and no cloud database. Everything is stored in your browser's IndexedDB, on your own computer.

Built with React + Vite (JavaScript), Tailwind CSS, Recharts, date-fns, lucide-react, idb and SheetJS. It is an installable PWA and also works offline.

---

## Run it locally

You need [Node.js](https://nodejs.org/) 20.19 or newer.

```bash
cd work-progress-tracker
npm install      # first time only
npm run dev      # starts the dev server
```

Then open the address it prints (usually http://localhost:5173).

## Build for production

```bash
npm run build    # outputs a static site to /dist
npm run preview  # serves /dist at http://localhost:4173 to test the build (incl. the PWA)
```

## Deploy to Vercel (via GitHub)

1. Create a new repository on GitHub and push this folder to it:
   ```bash
   git init
   git add .
   git commit -m "Work Progress Tracker"
   git branch -M main
   git remote add origin https://github.com/<your-user>/<your-repo>.git
   git push -u origin main
   ```
2. Go to [vercel.com](https://vercel.com), sign in with GitHub, click **Add New → Project** and import the repository.
3. Vercel detects **Vite** automatically (build command `npm run build`, output directory `dist`). Click **Deploy**.
4. Every later `git push` redeploys automatically.

`vercel.json` makes page refreshes on routes like `/calendar` work by serving `index.html`.

> Each person who opens your Vercel URL gets their **own, separate, private** data in their own browser. Nothing is shared between users or sent to Vercel.

## Install as an app on Windows (PWA)

1. Open the deployed site (or `npm run preview` locally) in **Microsoft Edge** or **Google Chrome**.
2. **Edge:** click the "App available" icon in the address bar, or **⋯ → Apps → Install this site as an app**.
   **Chrome:** click the install icon in the address bar, or **⋮ → Cast, save and share → Install page as app**.
3. The app opens in its own window and gets a Start menu entry. You can pin it to the taskbar.
4. Updates install automatically the next time you open the app after a new deployment.

## Desktop shortcut (Windows)

`npm run shortcut` creates a **Work Progress Tracker** icon on your desktop. Clicking it starts a small local server (http://localhost:4173) in the background and opens the app in its own window. If the app is already open, the click brings that window to the front.

The shortcut window uses its own browser profile in **`app-browser-data`**, next to this project folder. Your tracker data lives there, so **don't delete that folder** (and make backups, see below).

## ⚠️ Your data lives in the browser: make backups

Data is stored in the browser profile on this PC. It is **deleted** if you clear the site's browsing data, uninstall the browser, or use a different browser or PC. Use **Settings** to protect it:

- **Export backup**: downloads a `.json` file with all your data. **Import backup** restores it (on any PC or browser).
- **Export to Excel / CSV**: for spreadsheets (entries, categories and totals).
- **Auto-save backup to a folder** (Chrome / Edge only): choose a folder, ideally one synced by OneDrive or Google Drive. The app rewrites `work-progress-backup.json` there after every change. After a browser restart you may need to click **Allow access** once.

---

## Features

| | |
|---|---|
| **Categories** | Name, color, optional daily and/or weekly hour targets. Deleting one asks whether to move its entries to another category or delete them. |
| **Calendar** | Month and week views. Each day shows its total hours and colored dots per category. Click a day to add, edit, skip or delete entries. |
| **Entries** | Hours or start/end time (times past midnight count on the start day). |
| **Repeating entries** | A *plan*: every day, weekdays only, or weekly on chosen days, with an optional end date. Each occurrence shows as **planned** and does **not** count toward totals or targets until you press **✓ Done**. You can also edit the hours first or skip that day. |
| **Live timer** | Start / Pause / Resume / Stop. It survives refreshes and closing the app because it stores timestamps, not a counter. A session that crosses midnight is split between the two days. A timer bar shows on every page. |
| **Targets** | e.g. `Study 5h / 4h (+1h extra)` highlighted as **Over target**, or `2h left`. |
| **Dashboard** | Today's overview, timer, targets, weekly stacked bar chart, monthly trend line, category donut, and a **Final summary** (today / week / month per category, plus exceeded and missed targets). |
| **Table** | Spreadsheet view: sort by column, filter by date range, category or text, edit cells inline, totals row. |
| **Theme** | Light, dark or system (default), remembered on this device. |

## Project structure

```
src/
  db/          database.js (IndexedDB setup), storage.js (all reads/writes – swap this to change storage)
  hooks/       useAppData (data context), useTimer (timer context), useTheme, useNow
  components/  Layout, TimerBar, Modal, EntryForm, DayDetail, ProgressRow, FinalSummary, charts helpers…
  pages/       Dashboard, CalendarPage, TimerPage, TablePage, CategoriesPage, SettingsPage
  utils/       dates, format, stats, recurrence, timerSplit, backup (JSON/Excel), autoBackup (folder)
scripts/
  generate-icons.mjs   regenerates the PWA icons in /public (npm run icons)
```

### How the data flows (for learning)

1. Pages call functions from `src/db/storage.js` (e.g. `saveEntry`).
2. `storage.js` writes to IndexedDB and then emits a "data changed" event.
3. `AppDataProvider` (`src/hooks/useAppData.jsx`) listens, reloads the data, and React re-renders every page that uses `useAppData()`.
4. Repeating entries are stored once as a *rule* and expanded into "virtual" (planned) entries when displayed (`src/utils/recurrence.js`). `getEntriesInRange()` returns only real logged entries unless you pass `{ includePlanned: true }`; pressing **Done** turns a planned occurrence into a real entry.
