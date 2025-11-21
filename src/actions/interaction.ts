import { type Page, type Locator } from 'playwright';
import { browserController } from '../core/browser';
import { humanBehavior } from '../core/human-behavior';

class InteractionManager {
    async likePost(postElement: Locator) {
        // Check if already liked
        const unlikeButton = postElement.locator('svg[aria-label="Unlike"]');
        if (await unlikeButton.count() > 0) {
            console.log('Post already liked');
            return false;
        }

        // Find the button container that has the Like SVG
        const likeButton = postElement.locator('div[role="button"]:has(svg[aria-label="Like"])').first();

        if (await likeButton.count() > 0) {
            await humanBehavior.humanClick(likeButton);
            console.log('Liked post');

            // Wait a bit to ensure action registers (randomized for natural behavior)
            const postLikeDelay = Math.random() * 500 + 500; // 500-1000ms
            await postElement.page().waitForTimeout(postLikeDelay);

            // 1-2% chance to unlike (change of mind)
            const unlikeBtn = postElement.locator('div[role="button"]:has(svg[aria-label="Unlike"])').first();
            if (await unlikeBtn.count() > 0) {
                const didUnlike = await humanBehavior.maybeUnlike(likeButton, unlikeBtn);
                if (didUnlike) {
                    return false; // We unliked it
                }
            }

            return true;
        }

        console.log('Like button not found');
        return false;
    }

    async commentOnPost(postElement: Locator, text: string) {
        // Click reply button - find the button container that has Reply SVG
        const replyButton = postElement.locator('div[role="button"]:has(svg[aria-label="Reply"])').first();

        if (await replyButton.count() > 0) {
            await humanBehavior.humanClick(replyButton);

            // Wait for modal or input
            const page = browserController.page;
            if (!page) return false;

            // Use .last() to target the most recently opened reply box (modal)
            // This fixes the "strict mode violation" when multiple textboxes are present
            const inputSelector = 'div[role="textbox"][contenteditable="true"]';
            const textbox = page.locator(inputSelector).last();

            await textbox.waitFor({ state: 'visible' });

            await humanBehavior.humanClick(textbox);

            // 5% chance to type and delete (change of mind)
            const didDelete = await humanBehavior.maybeTypeAndDelete(page);
            if (didDelete) {
                // Still decided to comment after deleting draft
                await page.waitForTimeout(Math.random() * 1000 + 500);
            }

            // Type with occasional errors and variable speed
            await humanBehavior.humanType(textbox, text);

            // Click Send (Submit) button
            // The submit button is unique: it has a Reply SVG rotated 90 degrees
            // Selector targets the button > span with rotate(90deg) > svg[aria-label="Reply"]
            await page.waitForTimeout(1000);

            // Option 1: Target by the rotated span (most specific)
            const sendButton = page.locator('div[role="button"] span[style*="rotate(90deg)"]').first();

            // Wait for it to be visible and enabled
            try {
                await sendButton.waitFor({ state: 'visible', timeout: 5000 });
                await humanBehavior.humanClick(sendButton);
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
            await humanBehavior.humanClick(followButton);
            console.log('Followed user');
            return true;
        }
        return false;
    }
}

export const interactionManager = new InteractionManager();
