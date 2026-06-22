# Reelhand — YouTube Release Kit

Get optimized titles, tags, a full description, Shorts ideas, and a 10-video content plan for your YouTube video.

## Setup

1. Clone the repo and install dependencies:
   ```bash
   npm install
   ```

2. Create `.env.local` and add your Gemini API key:
   ```
   GEMINI_API_KEY=your_key_here
   ```
   Get a free key at https://aistudio.google.com/app/apikey

3. Run the dev server:
   ```bash
   npm run dev
   ```

4. Open http://localhost:3000

## How it works

- Enter your video title (required) and optionally a YouTube URL, channel topic, and notes
- Click **Generate kit** to get titles, tags, description, Shorts ideas, and a content plan
- Copy any section to your clipboard

## Stack

- Next.js 14 (App Router)
- Tailwind CSS
- Google Gemini API (gemini-2.0-flash)
