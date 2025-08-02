import puppeteer, { Browser, ElementHandle, Page } from 'puppeteer';
import fs from 'fs';
import path from 'path';
import csv from 'csv-parser';

// Configuration from environment variables
const WATCH_LATER_CSV_PATH: string = process.env.WATCH_LATER_CSV_PATH || '';
const DELAY_BETWEEN_VIDEOS: number = parseInt(
  process.env.DELAY_BETWEEN_VIDEOS || '2000'
);
const TIMEOUT_DURATION: number = parseInt(
  process.env.TIMEOUT_DURATION || '30000'
);
const LOGIN_WAIT_TIME: number = parseInt(
  process.env.LOGIN_WAIT_TIME || '30000'
);
const PAGE_LOAD_WAIT: number = parseInt(process.env.PAGE_LOAD_WAIT || '3000');
const SAVE_DIALOG_WAIT: number = parseInt(
  process.env.SAVE_DIALOG_WAIT || '1000'
);
const SUCCESS_CONFIRMATION_WAIT: number = parseInt(
  process.env.SUCCESS_CONFIRMATION_WAIT || '2000'
);
const DIALOG_CLOSE_WAIT: number = parseInt(
  process.env.DIALOG_CLOSE_WAIT || '1000'
);

// Browser settings
const BROWSER_HEADLESS: boolean = process.env.BROWSER_HEADLESS === 'true';
const USER_DATA_DIR: string = process.env.USER_DATA_DIR || '';

// Browser arguments
const BROWSER_ARGS: string[] =
  '--disable-blink-features=AutomationControlled,--disable-features=VizDisplayCompositor'.split(
    ','
  );

interface VideoEntry {
  url: string;
  title: string;
}

interface CSVRow {
  'Video ID': string;
  'Playlist Video Creation Timestamp': string;
}

class YouTubeWatchLaterAutomator {
  private browser: Browser | null;
  private page: Page | null;

  constructor() {
    this.browser = null;
    this.page = null;
  }

  async launch(): Promise<void> {
    console.log('🚀 Launching browser...');

    this.browser = await puppeteer.launch({
      headless: BROWSER_HEADLESS,
      defaultViewport: { width: 1280, height: 720 },
      args: [...BROWSER_ARGS, `--user-data-dir=${USER_DATA_DIR}`],
    });

    this.page = await this.browser.newPage();

    console.log('✅ Browser launched successfully');
  }

  async readWatchLaterData(): Promise<VideoEntry[]> {
    try {
      console.log('📖 Reading Workout-videos.csv...');
      const csvPath = path.resolve(WATCH_LATER_CSV_PATH);

      if (!fs.existsSync(csvPath)) {
        throw new Error(`File not found: ${csvPath}`);
      }

      const videoEntries: VideoEntry[] = [];

      return new Promise((resolve, reject) => {
        fs.createReadStream(csvPath)
          .pipe(csv())
          .on('data', (row: CSVRow) => {
            // Skip empty rows
            if (row['Video ID'] && row['Video ID'].trim()) {
              const videoId = row['Video ID'].trim();
              const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
              const title = `Video ${videoId}`;

              videoEntries.push({
                url: videoUrl,
                title: title,
              });
            }
          })
          .on('end', () => {
            console.log(`📊 Found ${videoEntries.length} videos to process`);
            resolve(videoEntries);
          })
          .on('error', (error) => {
            console.error('❌ Error reading CSV file:', error.message);
            reject(error);
          });
      });
    } catch (error) {
      console.error('❌ Error reading Workout-videos.csv:', error.message);
      throw error;
    }
  }

  async checkIfLoggedIn(): Promise<boolean> {
    console.log('🔐 Checking if logged into YouTube...');

    try {
      await this.page?.goto('https://www.youtube.com', {
        waitUntil: 'networkidle2',
        timeout: TIMEOUT_DURATION,
      });

      // Check if sign-in button exists (if it does, user is not logged in)
      const signInButton = await this.page?.$('a[aria-label="Sign in"]');

      if (signInButton) {
        console.log(
          '❌ Not logged in to YouTube. Please log in manually and restart the script.'
        );
        console.log(
          '💡 The script will wait for 30 seconds for you to log in...'
        );

        // Wait for configured time to allow manual login
        await new Promise((resolve) => setTimeout(resolve, LOGIN_WAIT_TIME));

        // Check again
        const stillNotLoggedIn = await this.page?.$('a[aria-label="Sign in"]');
        if (stillNotLoggedIn) {
          throw new Error('Please log in to YouTube and restart the script');
        }
      }

      console.log('✅ Successfully logged into YouTube');
      return true;
    } catch (error) {
      console.error('❌ Error checking login status:', error.message);
      throw error;
    }
  }

  async addVideoToWatchLater(
    videoUrl: string,
    title: string,
    index: number,
    total: number
  ): Promise<void> {
    console.log(`\n[${index + 1}/${total}] 🎬 Processing: ${title}`);
    console.log(`🔗 URL: ${videoUrl}`);

    try {
      // Navigate to the video
      await this.page?.goto(videoUrl, {
        waitUntil: 'networkidle2',
        timeout: TIMEOUT_DURATION,
      });

      // Wait for the page to load
      await new Promise((resolve) => setTimeout(resolve, PAGE_LOAD_WAIT));

      // Look for the "More actions" button (three dots menu)
      const moreActionsButton = await this.page?.waitForSelector(
        '#button-shape > button > yt-touch-feedback-shape > div > div.yt-spec-touch-feedback-shape__fill',
        { timeout: 10000 }
      );

      if (!moreActionsButton) {
        throw new Error('Could not find More actions button');
      }

      // Click the More actions button
      await moreActionsButton.click();
      console.log('📱 Clicked More actions button');

      // Wait for the dropdown menu to appear and look for Save option
      await new Promise((resolve) => setTimeout(resolve, SAVE_DIALOG_WAIT));

      // Find Save button using XPath or by evaluating page content
      const saveButton = await this.page
        ?.waitForSelector('tp-yt-paper-listbox [role="menuitem"]', {
          timeout: 5000,
        })
        .then(async () => {
          // Find the Save menuitem by text content
          return await this.page?.evaluateHandle(() => {
            const menuItems = Array.from(
              document.querySelectorAll('[role="menuitem"]')
            );
            return menuItems.find(
              (item) => item.textContent && item.textContent.trim() === 'Save'
            );
          });
        })
        .catch(async () => {
          return await this.page?.waitForSelector(
            'span[contains(text(), "Save")]',
            {
              timeout: 5000,
            }
          );
        });

      if (!saveButton) {
        throw new Error('Could not find Save button in dropdown menu');
      }

      // Click the Save button
      await (saveButton as ElementHandle<Element>).click();
      console.log('💾 Clicked Save button');

      // Wait for the save dialog to appear and look for Watch later option
      await new Promise((resolve) => setTimeout(resolve, SAVE_DIALOG_WAIT));

      // Look for Watch later checkbox/option
      const watchLaterOption = await this.page
        ?.evaluateHandle(() => {
          // Look for checkbox with Watch later text
          const checkboxes = Array.from(
            document.querySelectorAll('tp-yt-paper-checkbox, [role="checkbox"]')
          );
          const watchLaterCheckbox = checkboxes.find((checkbox) => {
            const text =
              checkbox.textContent || checkbox.getAttribute('aria-label') || '';
            return text.toLowerCase().includes('watch later');
          });

          if (watchLaterCheckbox) return watchLaterCheckbox;

          // Fallback: look for any element containing "Watch later"
          const allElements = Array.from(document.querySelectorAll('*'));
          return allElements.find((el) => {
            const text = el.textContent || '';
            return (
              text.trim().toLowerCase() === 'watch later' &&
              (el as HTMLElement).offsetParent !== null
            );
          });
        })
        .catch(async () => {
          // Alternative: use XPath
          return await this.page?.waitForSelector(
            'span[contains(text(), "Watch later")]',
            { timeout: 5000 }
          );
        });

      if (!watchLaterOption) {
        // Try to find by text content
        const watchLaterElements = await this.page?.$$eval('*', (elements) => {
          return elements
            .filter(
              (el) => el.textContent && el.textContent.includes('Watch later')
            )
            .map((el) => el.tagName);
        });
        console.log(
          '🔍 Found elements with "Watch later" text:',
          watchLaterElements
        );

        throw new Error('Could not find Watch later option in save dialog');
      }

      // Click the Watch later option
      await (watchLaterOption as ElementHandle<Element>).click();
      console.log('⏰ Added to Watch later playlist');

      // Wait a moment for the action to complete
      await new Promise((resolve) =>
        setTimeout(resolve, SUCCESS_CONFIRMATION_WAIT)
      );

      // Look for success confirmation
      try {
        await this.page?.waitForFunction(
          () => {
            return document.body?.textContent?.includes('Saved to Watch later');
          },
          { timeout: 3000 }
        );
        console.log('✅ Confirmed: Video saved to Watch later');
      } catch {
        console.log('⚠️  Could not confirm save (but likely successful)');
      }

      // Close any open dialogs by pressing Escape
      await this.page?.keyboard.press('Escape');
      await new Promise((resolve) => setTimeout(resolve, DIALOG_CLOSE_WAIT));
    } catch (error) {
      console.error(`❌ Error processing "${title}":`, error.message);
      console.log('⏭️  Continuing with next video...');
    }

    // Add delay between videos to avoid rate limiting
    if (index < total - 1) {
      console.log(
        `⏳ Waiting ${DELAY_BETWEEN_VIDEOS / 1000} seconds before next video...`
      );
      await new Promise((resolve) => setTimeout(resolve, DELAY_BETWEEN_VIDEOS));
    }
  }

  async processAllVideos(): Promise<void> {
    try {
      const watchLaterData = await this.readWatchLaterData();

      for (let i = 0; i < watchLaterData.length; i++) {
        const video = watchLaterData[i];
        await this.addVideoToWatchLater(
          video.url,
          video.title,
          i,
          watchLaterData.length
        );
      }

      console.log('\n🎉 Successfully processed all videos!');
    } catch (error) {
      console.error('❌ Error processing videos:', error.message);
      throw error;
    }
  }

  async close(): Promise<void> {
    if (this.browser) {
      console.log('🔒 Closing browser...');
      await this.browser.close();
      console.log('✅ Browser closed');
    }
  }

  async run(): Promise<void> {
    try {
      await this.launch();
      await this.checkAllVideos();
    } catch (error) {
      console.error('❌ Script failed:', error.message);
      throw error;
    } finally {
      await this.close();
    }
  }

  async checkAllVideos(): Promise<void> {
    try {
      await this.checkIfLoggedIn();
      await this.processAllVideos();
    } catch (error) {
      console.error('❌ Error processing videos:', error.message);
      throw error;
    }
  }
}

// Enhanced error handling for the script
async function main(): Promise<void> {
  const automator = new YouTubeWatchLaterAutomator();

  try {
    console.log('🎬 YouTube Watch Later Automator Starting...\n');
    await automator.run();
    console.log('\n✨ All done! Your videos have been added to Watch Later.');
  } catch (error) {
    console.error('\n💥 Script failed with error:', error.message);
    console.log('\n🔧 Troubleshooting tips:');
    console.log('1. Make sure you are logged into YouTube');
    console.log('2. Check that Workout-videos.csv exists and is valid CSV');
    console.log('3. Ensure you have a stable internet connection');
    console.log('4. Some videos might be private or unavailable');

    process.exit(1);
  }
}

// Handle script interruption gracefully
process.on('SIGINT', async () => {
  console.log('\n⚠️  Script interrupted by user');
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n⚠️  Script terminated');
  process.exit(0);
});

// Run the script
main();
