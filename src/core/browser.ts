import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import fs from 'fs';
import { config } from '../config';

class BrowserController {
    public browser: Browser | null = null;
    public context: BrowserContext | null = null;
    public page: Page | null = null;

    async init() {
        console.log('Launching browser...');
        this.browser = await chromium.launch({
            headless: config.HEADLESS,
            args: ['--disable-blink-features=AutomationControlled']
        });

        const contextOptions: any = {
            userAgent: config.USER_AGENT,
            viewport: { width: 1280, height: 800 },
            locale: 'en-US',
            timezoneId: 'America/New_York'
        };

        if (fs.existsSync(config.COOKIES_PATH)) {
            console.log('Loading cookies from', config.COOKIES_PATH);
            const cookies = JSON.parse(fs.readFileSync(config.COOKIES_PATH, 'utf8'));
            contextOptions.storageState = { cookies, origins: [] };
            // Note: Playwright storageState format might be slightly different depending on how it was saved.
            // Usually it's { cookies: [], origins: [] }.
            // If we saved the whole state, we can pass it directly.
            // Let's assume we save the full state object.
        } else {
            console.log('No cookies found. Starting fresh session.');
        }

        // If we are loading from a file that contains the full storage state object
        if (fs.existsSync(config.COOKIES_PATH)) {
            const state = JSON.parse(fs.readFileSync(config.COOKIES_PATH, 'utf8'));
            this.context = await this.browser.newContext({ ...contextOptions, storageState: state });
        } else {
            this.context = await this.browser.newContext(contextOptions);
        }

        this.page = await this.context.newPage();

        await this.page.addInitScript(() => {
            Object.defineProperty(navigator, 'webdriver', {
                get: () => undefined,
            });
        });
    }

    async saveCookies() {
        if (this.context) {
            const storageState = await this.context.storageState();
            fs.writeFileSync(config.COOKIES_PATH, JSON.stringify(storageState, null, 2));
            console.log('Cookies saved to', config.COOKIES_PATH);
        }
    }

    async close() {
        if (this.browser) {
            await this.saveCookies();
            await this.browser.close();
        }
    }

    async humanType(selector: string, text: string) {
        if (!this.page) throw new Error('Page not initialized');
        const element = this.page.locator(selector);
        await element.click();

        // Type with occasional errors and variable speed
        for (let i = 0; i < text.length; i++) {
            const char = text[i];

            // 5% chance to make a typo (if not the last char)
            if (Math.random() < 0.05 && i < text.length - 1) {
                const possibleTypos = 'qwertyuiopasdfghjklzxcvbnm';
                const typo = possibleTypos[Math.floor(Math.random() * possibleTypos.length)];

                await this.page.keyboard.type(typo, { delay: Math.random() * 100 + 50 });
                await this.page.waitForTimeout(Math.random() * 400 + 200); // Realize mistake
                await this.page.keyboard.press('Backspace', { delay: Math.random() * 100 + 50 });
                await this.page.waitForTimeout(Math.random() * 200 + 100); // Pause before correcting
            }

            // Normal typing
            await this.page.keyboard.type(char, { delay: Math.random() * 150 + 30 });

            // Occasional pauses (thinking)
            if (Math.random() < 0.1) {
                await this.page.waitForTimeout(Math.random() * 600 + 200);
            }
        }
    }

    async humanScroll() {
        if (!this.page) throw new Error('Page not initialized');

        // Total scroll distance (200-700px)
        const totalScroll = Math.floor(Math.random() * 500) + 200;

        // Break it into small increments for smooth scrolling
        const steps = Math.floor(Math.random() * 10) + 15; // 15-25 steps
        const scrollPerStep = totalScroll / steps;

        // Get current viewport size for random mouse movements
        const viewport = this.page.viewportSize();
        const maxX = viewport?.width || 1280;
        const maxY = viewport?.height || 800;

        // Scroll in small increments with slight variations
        for (let i = 0; i < steps; i++) {
            // Add some randomness to each step (±20%)
            const variance = scrollPerStep * (Math.random() * 0.4 - 0.2);
            const stepScroll = scrollPerStep + variance;

            await this.page.mouse.wheel(0, stepScroll);

            // Occasionally move mouse a bit (30% chance) - humans do this while scrolling
            if (Math.random() < 0.3) {
                const randomX = Math.floor(Math.random() * maxX * 0.6) + maxX * 0.2; // Keep in center area
                const randomY = Math.floor(Math.random() * maxY * 0.6) + maxY * 0.2;
                await this.page.mouse.move(randomX, randomY, { steps: 5 });

                // Micro-pause after mouse movement (10-50ms)
                await this.page.waitForTimeout(Math.random() * 40 + 10);
            }

            // Small delay between steps (10-40ms) - makes it smooth
            await this.page.waitForTimeout(Math.random() * 30 + 10);
        }

        // Pause after scrolling (like human reading)
        await this.page.waitForTimeout(Math.random() * 1000 + 500);
    }

    /**
     * Scroll UP (backwards) - humans sometimes do this to re-read or check something
     * Call this randomly in the main loop
     */
    async scrollUp() {
        if (!this.page) throw new Error('Page not initialized');

        // Scroll up a smaller amount (100-300px)
        const totalScroll = Math.floor(Math.random() * 200) + 100;

        const steps = Math.floor(Math.random() * 8) + 10; // 10-18 steps
        const scrollPerStep = totalScroll / steps;

        for (let i = 0; i < steps; i++) {
            const variance = scrollPerStep * (Math.random() * 0.4 - 0.2);
            const stepScroll = scrollPerStep + variance;

            // Negative scroll = upward
            await this.page.mouse.wheel(0, -stepScroll);
            await this.page.waitForTimeout(Math.random() * 30 + 10);
        }

        // Pause after scrolling up
        await this.page.waitForTimeout(Math.random() * 1500 + 500);
    }

    /**
     * Idle time - just stare at the screen doing nothing
     * Randomized duration
     */
    async randomIdleTime() {
        if (!this.page) throw new Error('Page not initialized');

        // Idle for 2-8 seconds
        const idleDuration = Math.floor(Math.random() * 6000) + 2000;
        console.log(`💤 Idle time: staring at screen for ${Math.round(idleDuration / 1000)}s...`);

        // During idle, occasionally move mouse slightly (like humans fidgeting)
        const idleStart = Date.now();
        while (Date.now() - idleStart < idleDuration) {
            // 20% chance to slightly move mouse every 500ms
            if (Math.random() < 0.2) {
                const viewport = this.page.viewportSize();
                const maxX = viewport?.width || 1280;
                const maxY = viewport?.height || 800;

                const randomX = Math.floor(Math.random() * maxX);
                const randomY = Math.floor(Math.random() * maxY);

                // Move very slowly (more steps = slower)
                await this.page.mouse.move(randomX, randomY, { steps: 20 });
            }

            await this.page.waitForTimeout(500);
        }
    }

    /**
     * Random subtle mouse movement without any action
     * Like humans moving cursor while reading
     */
    async randomMouseMovement() {
        if (!this.page) throw new Error('Page not initialized');

        const viewport = this.page.viewportSize();
        const maxX = viewport?.width || 1280;
        const maxY = viewport?.height || 800;

        // Move to random position
        const randomX = Math.floor(Math.random() * maxX);
        const randomY = Math.floor(Math.random() * maxY);

        // Smooth movement with randomized speed (10-30 steps)
        const steps = Math.floor(Math.random() * 20) + 10;
        await this.page.mouse.move(randomX, randomY, { steps });

        // Micro-pause after movement (50-200ms)
        await this.page.waitForTimeout(Math.random() * 150 + 50);
    }

    async checkForChallenge() {
        if (!this.page) return;

        // Common texts for challenges/captchas on Meta platforms
        const challengeTexts = [
            'Help us confirm',
            'Confirm it\'s you',
            'Confirm you\'re human',
            'Prove you are human',
            'security check',
            'Enter the code'
        ];

        let detected = false;
        for (const text of challengeTexts) {
            try {
                // Use a short timeout to not slow down normal operation too much
                if (await this.page.getByText(text, { exact: false }).isVisible({ timeout: 1000 })) {
                    detected = true;
                    break;
                }
            } catch (e) {
                // Ignore timeout errors
            }
        }

        if (detected) {
            console.log('\n🔴 SECURITY CHALLENGE DETECTED! 🔴');
            console.log('Please solve the CAPTCHA/Challenge in the browser window.');
            console.log('When you are done and back on the feed, press ENTER in this terminal to continue...');

            await new Promise(resolve => process.stdin.once('data', resolve));
            console.log('Resuming...\n');
        }
    }
}

export const browserController = new BrowserController();
