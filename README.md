# RepRage

A simple workout tracker that works like an app on your phone. Pick your split (Push Pull Legs, Bro Split, Upper/Lower, Full Body, Arnold, or your own), pick the day, and log sets, reps and weight for each exercise. It also shows your progress over time.

## Features
- **Log**: pick a date, split and day. That day's exercises load for you. Enter weight × reps for each set. It shows what you did **last time** for each exercise, and has a "Copy last time" button.
- **History**: every workout grouped by month. You can edit or delete a workout, or use **Repeat today** to load it again.
- **Progress**: for any exercise, see your best weight, estimated 1RM (Epley formula), % change, and a chart of top weight, 1RM or volume.
- **Splits (on the Log tab)**: pick a split, tap **+ Custom split** to make your own, or **✏️ Edit split** to rename it, add or remove days and set each day's exercises (one per line). Other settings (units, cute reminders, backups) are behind the ⚙️ button at the top.
- **How-to demos**: tap the small picture next to an exercise (or "How to do it" on Progress) to see an animated stick-figure demo with steps, a tip and a common mistake to avoid. Drawn in code, so it works offline.
- kg / lb setting, backup **export/import** (JSON), and it works **offline**.

Your data is saved in your browser on your device (localStorage). Nothing is sent to a server. Export a backup to move your data to another device.

## Hosting on GitHub Pages
1. Push these files to the `main` branch.
2. On GitHub, open the repo, then **Settings → Pages**.
3. Under *Build and deployment*, set **Source: Deploy from a branch**, **Branch: `main`**, folder **`/ (root)`**, then click Save.
4. After about a minute your app is live at `https://<your-username>.github.io/RepTracker/`.

## Install it on your phone like an app
- **iPhone (Safari)**: open the link, tap Share, then **Add to Home Screen**.
- **Android (Chrome)**: open the link, tap ⋮, then **Install app** (or **Add to Home screen**).

It opens full screen with its own icon, just like a normal app.

## Updating
After you change any file, raise `CACHE` in `sw.js` and the `?v=` numbers for `app.js` / `style.css` in both `index.html` and `sw.js`, so the page and its code always update together.
