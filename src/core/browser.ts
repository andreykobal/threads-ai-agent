import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import fs from 'fs';
import { config } from '../config';
import { humanBehavior } from './human-behavior';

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
        const distance = Math.floor(Math.random() * 500) + 200; // 200-700px
        await humanBehavior.naturalScroll(this.page, distance);
        await this.page.waitForTimeout(Math.random() * 1000 + 500);
    }

    /**
     * Scroll UP (backwards)
     */
    async scrollUp() {
        if (!this.page) throw new Error('Page not initialized');
        const distance = -(Math.floor(Math.random() * 200) + 100); // -100 to -300px
        await humanBehavior.naturalScroll(this.page, distance);
        await this.page.waitForTimeout(Math.random() * 1500 + 500);
    }

    /**
     * Idle time - just stare at the screen doing nothing
     */
    async randomIdleTime() {
        if (!this.page) throw new Error('Page not initialized');
        await humanBehavior.idle(this.page, 2000, 8000);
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
