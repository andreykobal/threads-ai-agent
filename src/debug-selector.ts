import { browserController } from './core/browser';
import { feedManager } from './actions/feed';
import * as fs from 'fs';

async function debugSelector() {
    console.log('🕵️ Starting Selector Debugger...');

    try {
        await browserController.init();
        await browserController.page?.goto(config.THREADS_URL);
        await browserController.page?.waitForLoadState('networkidle');

        console.log('Scanning feed...');
        const posts = await feedManager.getVisiblePosts();
        if (posts.length === 0) {
            console.error('No posts found');
            return;
        }

        const post = posts[0];
        console.log(`Opening reply for post by ${post.author}...`);

        const replyButton = post.element.locator('svg[aria-label="Reply"]');
        await replyButton.click();

        console.log('Waiting for modal...');
        await browserController.page?.waitForTimeout(2000);

        const inputSelector = 'div[role="textbox"][contenteditable="true"]';
        await browserController.page?.waitForSelector(inputSelector);
        await browserController.humanType(inputSelector, 'debug test comment');

        console.log('Typed text. Capturing state...');
        await browserController.page?.waitForTimeout(2000);

        // Capture HTML
        const html = await browserController.page?.content();
        fs.writeFileSync('debug_page.html', html || '');
        console.log('Saved debug_page.html');

        // Capture Screenshot
        await browserController.page?.screenshot({ path: 'debug_modal.png' });
        console.log('Saved debug_modal.png');

        // Log all buttons with "Post" text
        const buttons = await browserController.page?.getByRole('button').all();
        console.log(`Found ${buttons?.length} buttons. Checking for "Post"...`);

        for (const btn of buttons || []) {
            const text = await btn.textContent();
            const label = await btn.getAttribute('aria-label');
            if (text?.includes('Post') || label?.includes('Post')) {
                console.log(`Found candidate: Text="${text}", Label="${label}", Visible=${await btn.isVisible()}`);
            }
        }

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await browserController.close();
    }
}

import { config } from './config';
debugSelector();
