# YouTube Watch Later Automator

This script automatically adds YouTube videos from your `Playlist-videos.csv` file to your YouTube Watch Later playlist using Puppeteer browser automation.

## Features

- 🎯 Automatically processes all videos in your Playlist-videos.csv file
- 🔐 Uses your existing browser profile to stay logged in
- 📱 Handles YouTube's interface interactions automatically
- ⚡ Includes delays and error handling to avoid rate limiting
- 🎬 Provides detailed progress logging for each video
- 🛡️ Gracefully handles errors and continues with remaining videos

## Prerequisites

1. **Node.js** (version 22.6.0 or higher for TypeScript support)
2. **A valid `Playlist-videos.csv` file** in the project directory
3. **YouTube account** (you'll need to be logged in)

## Installation

1. Clone or download this project
2. Open a terminal in the project directory
3. Install dependencies:

```bash
   npm install
```

## Usage

### Step 1: Prepare your Playlist-videos.csv file

To get your current YouTube Watch Later playlist, use Google Takeout:

1. **Go to Google Takeout:** Visit [takeout.google.com](https://takeout.google.com)
2. **Select YouTube data:** Choose "YouTube and YouTube Music" from the available services
3. **Configure export:** Select "Watch later" from the YouTube data options
4. **Download and extract:** Download the ZIP file and extract it to find your playlist data

### Step 2: Run the script

```bash
npm start
```

Or directly:

```bash
node --experimental-strip-types --env-file=.env index.ts
```

### Step 3: Login if needed

- The script will open a Chrome browser window
- If you're not logged into YouTube, it will wait 30 seconds for you to log in manually
- Once logged in, the script will automatically process all your videos

## How it works

1. **Browser Launch**: Opens Chrome with a persistent profile to maintain login state
2. **Login Check**: Verifies you're logged into YouTube
3. **Video Processing**: For each video in your CSV file:
   - Navigates to the video URL
   - Clicks the "More actions" (⋯) button
   - Clicks "Save" in the dropdown menu
   - Selects "Watch later" from the save dialog
   - Confirms the action and moves to the next video
4. **Progress Tracking**: Shows detailed progress for each video with emojis and status updates

## Configuration Options

### Environment Variables

The application uses environment variables for configuration. Copy `.env.example` to `.env` and modify the values as needed:

#### Available Environment Variables

**File paths:**

- `WATCH_LATER_CSV_PATH`: Path to your Playlist-videos.csv file

**Timing settings (in milliseconds):**

- `DELAY_BETWEEN_VIDEOS`: Time to wait between processing videos (default: 2000)
- `TIMEOUT_DURATION`: Maximum time to wait for page operations (default: 30000)
- `LOGIN_WAIT_TIME`: Time to wait for manual login (default: 30000)
- `PAGE_LOAD_WAIT`: Time to wait for page loading (default: 3000)
- `SAVE_DIALOG_WAIT`: Time to wait for save dialog (default: 1000)
- `SUCCESS_CONFIRMATION_WAIT`: Time to wait for success confirmation (default: 2000)
- `DIALOG_CLOSE_WAIT`: Time to wait after closing dialogs (default: 1000)

**Browser settings:**

- `BROWSER_HEADLESS`: Run browser in headless mode (default: false)
- `USER_DATA_DIR`: Chrome user data directory path
