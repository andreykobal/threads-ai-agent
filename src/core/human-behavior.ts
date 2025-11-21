import { type Page, type Locator } from 'playwright';

/**
 * Centralized human behavior utilities for anti-detection
 * All mouse movements, clicks, and behavioral patterns in one place
 */
class HumanBehavior {
    /**
     * Move mouse with realistic Bezier curve and jitter
     */
    async moveMouseNaturally(page: Page, fromX: number, fromY: number, toX: number, toY: number) {
        const steps = Math.floor(Math.random() * 15) + 10; // 10-25 steps

        // Generate Bezier control points for curved movement
        const cpX = (fromX + toX) / 2 + (Math.random() - 0.5) * 100;
        const cpY = (fromY + toY) / 2 + (Math.random() - 0.5) * 100;

        for (let i = 0; i <= steps; i++) {
            const t = i / steps;

            // Quadratic Bezier curve
            const x = (1 - t) * (1 - t) * fromX + 2 * (1 - t) * t * cpX + t * t * toX;
            const y = (1 - t) * (1 - t) * fromY + 2 * (1 - t) * t * cpY + t * t * toY;

            // Add micro-jitter (±1-2px tremor)
            const jitterX = x + (Math.random() - 0.5) * 2;
            const jitterY = y + (Math.random() - 0.5) * 2;

            await page.mouse.move(jitterX, jitterY);

            // Variable speed - slower at start/end, faster in middle
            const speed = Math.sin(t * Math.PI) * 30 + 10; // 10-40ms
            await page.waitForTimeout(speed);
        }
    }

    /**
     * Click with realistic human behavior:
     * - Hover before click
     * - Random hold time
     * - Occasional miss and correction
     */
    async humanClick(locator: Locator) {
        const box = await locator.boundingBox();
        if (!box) {
            await locator.click();
            return;
        }

        const page = await locator.page();

        // Get current mouse position
        // Note: Playwright doesn't expose current position, so we'll move from center
        const viewport = page.viewportSize();
        const currentX = viewport?.width ? viewport.width / 2 : 640;
        const currentY = viewport?.height ? viewport.height / 2 : 400;

        // Calculate target position (10-90% of element)
        const targetX = box.x + box.width * (0.1 + Math.random() * 0.8);
        const targetY = box.y + box.height * (0.1 + Math.random() * 0.8);

        // 15% chance to miss and correct
        if (Math.random() < 0.15) {
            const missOffset = Math.random() * 10 + 5;
            const missX = targetX + (Math.random() < 0.5 ? missOffset : -missOffset);
            const missY = targetY + (Math.random() < 0.5 ? missOffset : -missOffset);

            // Move to miss
            await this.moveMouseNaturally(page, currentX, currentY, missX, missY);
            await page.waitForTimeout(Math.random() * 100 + 50);

            // Correct
            await this.moveMouseNaturally(page, missX, missY, targetX, targetY);
        } else {
            // Normal movement
            await this.moveMouseNaturally(page, currentX, currentY, targetX, targetY);
        }

        // Hover pause
        await page.waitForTimeout(Math.random() * 150 + 50);

        // Click with hold
        const holdTime = Math.random() * 200 + 100;
        await page.mouse.down();
        await page.waitForTimeout(holdTime);
        await page.mouse.up();

        // Post-click pause
        await page.waitForTimeout(Math.random() * 100 + 50);
    }

    /**
     * Sometimes unlike immediately after liking (change of mind)
     */
    async maybeUnlike(likeButton: Locator, unlikeButton: Locator): Promise<boolean> {
        // 1-2% chance to unlike
        if (Math.random() < 0.015) {
            console.log('🔄 Changed mind - unliking...');
            const thinkTime = Math.random() * 1000 + 500;
            await unlikeButton.page().waitForTimeout(thinkTime);

            await this.humanClick(unlikeButton);
            console.log('Unliked (changed mind)');
            return true;
        }
        return false;
    }

    /**
     * Start typing and delete (5% chance)
     */
    async maybeTypeAndDelete(page: Page): Promise<boolean> {
        if (Math.random() < 0.05) {
            console.log('✏️ Started typing but changed mind...');

            // Type 2-5 characters
            const chars = Math.floor(Math.random() * 3) + 2;
            for (let i = 0; i < chars; i++) {
                const char = 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)];
                await page.keyboard.type(char, { delay: Math.random() * 150 + 50 });
            }

            // Think
            await page.waitForTimeout(Math.random() * 1000 + 500);

            // Delete all
            for (let i = 0; i < chars; i++) {
                await page.keyboard.press('Backspace', { delay: Math.random() * 100 + 50 });
                await page.waitForTimeout(Math.random() * 100 + 50);
            }

            console.log('Deleted comment draft');
            return true;
        }
        return false;
    }

    /**
     * Scroll with micro-adjustments and jitter
     */
    async naturalScroll(page: Page, distance: number) {
        const steps = Math.floor(Math.random() * 10) + 15;
        const scrollPerStep = distance / steps;

        for (let i = 0; i < steps; i++) {
            // Add variance to each step
            const variance = scrollPerStep * (Math.random() * 0.4 - 0.2);
            const stepScroll = scrollPerStep + variance;

            // Occasional tiny opposite scroll (jitter/overshoot correction)
            if (Math.random() < 0.1) {
                const jitter = (Math.random() * 10 + 5) * (distance > 0 ? -1 : 1);
                await page.mouse.wheel(0, jitter);
                await page.waitForTimeout(Math.random() * 50 + 20);
            }

            await page.mouse.wheel(0, stepScroll);

            // Random mouse movement during scroll (30% chance)
            if (Math.random() < 0.3) {
                const viewport = page.viewportSize();
                const maxX = viewport?.width || 1280;
                const maxY = viewport?.height || 800;
                const randomX = Math.floor(Math.random() * maxX * 0.6) + maxX * 0.2;
                const randomY = Math.floor(Math.random() * maxY * 0.6) + maxY * 0.2;
                await page.mouse.move(randomX, randomY, { steps: 5 });
                await page.waitForTimeout(Math.random() * 40 + 10);
            }

            await page.waitForTimeout(Math.random() * 30 + 10);
        }
    }

    /**
     * Random idle with occasional micro mouse movements
     */
    async idle(page: Page, minMs: number = 2000, maxMs: number = 8000) {
        const duration = Math.floor(Math.random() * (maxMs - minMs)) + minMs;
        console.log(`💤 Idle: ${Math.round(duration / 1000)}s`);

        const start = Date.now();
        while (Date.now() - start < duration) {
            if (Math.random() < 0.2) {
                const viewport = page.viewportSize();
                const maxX = viewport?.width || 1280;
                const maxY = viewport?.height || 800;
                const x = Math.floor(Math.random() * maxX);
                const y = Math.floor(Math.random() * maxY);
                await page.mouse.move(x, y, { steps: 20 });
            }
            await page.waitForTimeout(500);
        }
    }

    /**
     * Sometimes accidentally click slightly outside element and notice
     */
    async maybeAccidentalClick(page: Page): Promise<boolean> {
        if (Math.random() < 0.02) {
            console.log('🖱️ Accidental click...');
            const viewport = page.viewportSize();
            const x = Math.random() * (viewport?.width || 1280);
            const y = Math.random() * (viewport?.height || 800);

            await page.mouse.move(x, y, { steps: 5 });
            await page.mouse.click(x, y);
            await page.waitForTimeout(Math.random() * 200 + 100);
            return true;
        }
        return false;
    }

    /**
     * Type with human-like errors and variable speed
     */
    async humanType(locator: Locator, text: string) {
        const page = await locator.page();

        for (let i = 0; i < text.length; i++) {
            const char = text[i];

            // 5% chance to make a typo
            if (Math.random() < 0.05 && i < text.length - 1) {
                const possibleTypos = 'qwertyuiopasdfghjklzxcvbnm';
                const typo = possibleTypos[Math.floor(Math.random() * possibleTypos.length)];
                await page.keyboard.type(typo, { delay: Math.random() * 100 + 50 });
                await page.waitForTimeout(Math.random() * 400 + 200);
                await page.keyboard.press('Backspace', { delay: Math.random() * 100 + 50 });
                await page.waitForTimeout(Math.random() * 200 + 100);
            }

            await page.keyboard.type(char, { delay: Math.random() * 150 + 30 });

            // Occasional thinking pauses
            if (Math.random() < 0.1) {
                await page.waitForTimeout(Math.random() * 600 + 200);
            }
        }
    }
}

export const humanBehavior = new HumanBehavior();
