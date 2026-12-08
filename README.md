# Wonderla Ticket Dashboard

A web scraping tool that collects public ticket and offer listings from [wonderla.com](https://www.wonderla.com) and shows them on a React dashboard. Built as a task for a V2Code internship.

## Features
- Choose which pages to scrape: offers, Chennai, Kochi, Bengaluru, Hyderabad, Bhubaneswar
- Search, sort by price, and summary cards (item count, cheapest, average price)
- Export the table to CSV
- Demo mode with placeholder data
- 10-minute cache so the site is not requested repeatedly

## Tech stack
- **Frontend:** React (Vite), Axios
- **Backend:** Node.js, Express, CORS
- **Scraping:** Playwright (headless Chromium)

## How it works
1. The React dashboard sends a request to the Express server (`/api/scrape`).
2. The server opens the public Wonderla pages in a headless browser, waits for the content to load, and finds blocks that contain a price.
3. The server returns the name, price, details and link of each item, and the dashboard displays them.

## Run locally
Requires Node.js. Run these on your own computer (the dashboard cannot be opened from GitHub).

```bash
cd client
npm install
npm run build

cd ../server
npm install
npx playwright install chromium
node index.js
```
Then open `http://localhost:5000` in your browser. It only works while the server is running.

## Demo
Demo video: https://drive.google.com/file/d/1L2LBdGAlRk5-jjJfWUyU0PKybBFgyoQk/view?usp=drivesdk

## Responsible scraping
- Only public pages are visited, from a fixed allow-list.
- No login, OTP or payment flows are automated.
- Wonderla's `robots.txt` disallows `/api/*` and `*.json`, so those URLs are never requested directly.
- Requests are spaced out and cached.
- For learning purposes only.

## Screenshots
<img width="1920" height="1080" alt="Screenshot 2026-12-08 120301" src="https://github.com/user-attachments/assets/e4ddea40-45fb-4388-adb0-0d8d80e5597b" />
<img width="1920" height="1080" alt="Screenshot 2026-12-08 122738" src="https://github.com/user-attachments/assets/793500a6-4ca5-462f-a0bc-546c38f12f74" />
<img width="1920" height="1080" alt="Screenshot 2026-12-08 122817" src="https://github.com/user-attachments/assets/42f511e5-2694-412c-9c78-058216fd6e18" />
<img width="1920" height="1080" alt="Screenshot 2026-12-08 122840" src="https://github.com/user-attachments/assets/e40d6bc4-afa5-4ca2-b1d2-f84fa03f7377" />
<img width="1920" height="1080" alt="Screenshot 2026-12-08 122931" src="https://github.com/user-attachments/assets/edf23487-7437-4be8-abd6-b6ebc89888c4" />
<img width="1920" height="1080" alt="Screenshot 2026-12-08 123027" src="https://github.com/user-attachments/assets/55416ac5-9fe5-4e42-b6e8-47360e0b9c59" />






