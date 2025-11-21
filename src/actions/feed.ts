import { type Page } from 'playwright';
import { browserController } from '../core/browser';

export interface PostData {
    author: string;
    text: string;
    element: any; // Playwright locator
}

class FeedManager {
    async getVisiblePosts(): Promise<PostData[]> {
        const page = browserController.page;
        if (!page) throw new Error('Page not initialized');

        // Based on inspection, posts are often in pressable containers
        // We might need to filter out the header or other non-post items
        const articleSelector = 'div[data-pressable-container="true"]';

        const posts = await page.locator(articleSelector).all();
        const postData: PostData[] = [];

        for (const post of posts) {
            try {
                // Check if it looks like a post (has like button)
                const hasLike = await post.locator('svg[aria-label="Like"]').count() > 0;
                if (!hasLike) continue;

                const textElement = post.locator('div[dir="auto"] > span').first();
                let text = '';
                if (await textElement.count() > 0) {
                    text = await textElement.innerText();
                } else {
                    // Fallback: get all text and try to clean it
                    const fullText = await post.innerText();
                    text = fullText.split('\n').slice(1).join('\n'); // Skip author?
                }

                // Author is usually the first link with @ in href or just the first bold text
                // Let's try finding the link to profile
                const authorLink = post.locator('a[href^="/@"]').first();
                let author = '';
                if (await authorLink.count() > 0) {
                    const href = await authorLink.getAttribute('href');
                    author = href ? href.replace('/@', '') : 'unknown';
                }

                if (author && text) {
                    postData.push({
                        author,
                        text,
                        element: post
                    });
                }
            } catch (e) {
                // Ignore stale elements
            }
        }

        return postData;
    }
}

export const feedManager = new FeedManager();
