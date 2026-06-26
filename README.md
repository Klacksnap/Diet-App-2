# CutCoach Diet Tracker

A phone-installable Next.js PWA for calorie/macro tracking, barcode lookup, weight projections, saved meals, and digital coach notes.

## Run locally
```bash
npm install
npm run dev
```
Open http://localhost:3000.

## Deploy to phone app
1. Push this folder to GitHub.
2. Import it into Vercel.
3. Open the Vercel URL on your phone.
4. iPhone: Share -> Add to Home Screen. Android: Chrome menu -> Add to Home screen / Install app.

## Notes
- Data is stored locally in the browser with localStorage.
- Barcode lookup uses Open Food Facts API.
- Camera scanning uses the experimental Barcode Detection API when the browser supports it, otherwise use manual UPC entry.
- For a production app, add login + database such as Supabase/Firebase so data syncs across devices.
