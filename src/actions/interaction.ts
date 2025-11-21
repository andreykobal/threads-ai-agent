import { type Page, type Locator } from 'playwright';
import { browserController } from '../core/browser';

class InteractionManager {
    /**
     * Click at a random position within the element (not center)
     * This makes clicks look more human-like
     */
    private async randomClickPosition(locator: Locator) {
        const box = await locator.boundingBox();
        if (!box) {
            // Fallback to regular click if we can't get bounding box
            await locator.click();
            return;
        }

        // Click at a random position within the element
        // Leave some margin from edges (10-90% of width/height)
        const x = box.width * (0.1 + Math.random() * 0.8);
        const y = box.height * (0.1 + Math.random() * 0.8);

        await locator.click({ position: { x, y } });
    }

    async likePost(postElement: Locator) {
        // Check if already liked
        const unlikeButton = postElement.locator('svg[aria-label="Unlike"]');
        if (await unlikeButton.count() > 0) {
            console.log('Post already liked');
            return false;
        }

        // Find the button container that has the Like SVG
        // Click the div[role="button"] that contains svg[aria-label="Like"]
        const likeButton = postElement.locator('div[role="button"]:has(svg[aria-label="Like"])').first();

        if (await likeButton.count() > 0) {
            await this.randomClickPosition(likeButton);
            console.log('Liked post');

            // Wait a bit to ensure action registers (randomized for natural behavior)
            const postLikeDelay = Math.random() * 500 + 500; // 500-1000ms
            await postElement.page().waitForTimeout(postLikeDelay);
            return true;
        }

        console.log('Like button not found');
        return false;
    }

    async commentOnPost(postElement: Locator, text: string) {
        // Click reply button - find the button container that has Reply SVG
        const replyButton = postElement.locator('div[role="button"]:has(svg[aria-label="Reply"])').first();

        if (await replyButton.count() > 0) {
            await this.randomClickPosition(replyButton);

            // Wait for modal or input
            const page = browserController.page;
            if (!page) return false;

            // Use .last() to target the most recently opened reply box (modal)
            // This fixes the "strict mode violation" when multiple textboxes are present
            const inputSelector = 'div[role="textbox"][contenteditable="true"]';
            const textbox = page.locator(inputSelector).last();

            await textbox.waitFor({ state: 'visible' });

            // We need to pass the selector string to humanType, but humanType expects a string selector.
            // Since humanType uses page.locator(selector), we can't pass a locator object.
            // We'll modify humanType or just click and type manually here to be safe with .last()

            await this.randomClickPosition(textbox);

            // Type with occasional errors and variable speed (inline implementation of humanType logic for locator)
            for (let i = 0; i < text.length; i++) {
                const char = text[i];
                if (Math.random() < 0.05 && i < text.length - 1) {
                    const possibleTypos = 'qwertyuiopasdfghjklzxcvbnm';
                    const typo = possibleTypos[Math.floor(Math.random() * possibleTypos.length)];
                    await page.keyboard.type(typo, { delay: Math.random() * 100 + 50 });
                    await page.waitForTimeout(Math.random() * 400 + 200);
                    await page.keyboard.press('Backspace', { delay: Math.random() * 100 + 50 });
                    await page.waitForTimeout(Math.random() * 200 + 100);
                }
                await page.keyboard.type(char, { delay: Math.random() * 150 + 30 });
                if (Math.random() < 0.1) await page.waitForTimeout(Math.random() * 600 + 200);
            }

            // Click Send (Submit) button
            // The submit button is unique: it has a Reply SVG rotated 90 degrees
            // Selector targets the button > span with rotate(90deg) > svg[aria-label="Reply"]
            await page.waitForTimeout(1000);

            // Option 1: Target by the rotated span (most specific)
            const sendButton = page.locator('div[role="button"] span[style*="rotate(90deg)"]').first();

            // Wait for it to be visible and enabled
            try {
                await sendButton.waitFor({ state: 'visible', timeout: 5000 });
                await this.randomClickPosition(sendButton);
                console.log('Commented:', text);
                return true;
            } catch (error) {
                console.error('Send (Submit) button not found or not clickable:', error);
                return false;
            }
        }
        return false;
    }

    async followUser(postElement: Locator) {
        // Look for a Follow button within the post or near the author
        // Sometimes it's in the hover card, but often visible on feed for recommendations
        // Or we might need to click the profile, follow, and go back.
        // For simplicity, let's look for a visible "Follow" button in the post container.
        const followButton = postElement.locator('button:has-text("Follow")');
        if (await followButton.isVisible()) {
            await this.randomClickPosition(followButton);
            console.log('Followed user');
            return true;
        }
        return false;
    }
}

export const interactionManager = new InteractionManager();
