import { browserController } from './core/browser';
import { feedManager } from './actions/feed';
import { interactionManager } from './actions/interaction';
import { llmService } from './core/llm';
import { config } from './config';

async function testRun() {
    console.log('🧪 Starting TEST RUN (1 Like, 1 Comment, then Exit)...');

    try {
        // Override safety config for this test run to be faster
        config.SAFETY.MIN_DELAY_BETWEEN_ACTIONS = 2000;
        config.SAFETY.MAX_DELAY_BETWEEN_ACTIONS = 5000;
        config.SAFETY.MIN_SCROLL_DELAY = 2000;
        config.SAFETY.MAX_SCROLL_DELAY = 4000;

        await browserController.init();
        console.log('Browser initialized.');

        await browserController.page?.goto(config.THREADS_URL);
        await browserController.page?.waitForLoadState('networkidle');

        // 1. Warmup: Scroll for a bit (random 20-60s) before doing anything
        console.log('🔥 Warming up: Scrolling feed for ~30-60s...');
        const warmupStartTime = Date.now();
        const warmupDuration = Math.random() * 30000 + 30000; // 30-60s

        while (Date.now() - warmupStartTime < warmupDuration) {
            await browserController.checkForChallenge();
            await browserController.humanScroll();
            await browserController.page?.waitForTimeout(Math.random() * 3000 + 1000);
        }

        let liked = false;
        let commented = false;
        let attempts = 0;
        const maxAttempts = 5; // Scans

        while ((!liked || !commented) && attempts < maxAttempts) {
            await browserController.checkForChallenge();

            console.log(`\n--- Scan Attempt ${attempts + 1}/${maxAttempts} ---`);
            console.log('Scanning feed...');
            const posts = await feedManager.getVisiblePosts();
            console.log(`Found ${posts.length} potential posts.`);

            // Skip the first 1-3 posts to be more human (don't interact with the very top one immediately)
            const skipCount = Math.floor(Math.random() * 3) + 1;
            console.log(`Skipping first ${skipCount} posts...`);

            for (let i = skipCount; i < posts.length; i++) {
                const post = posts[i];
                await browserController.checkForChallenge();

                if (liked && commented) break;

                // Try to Like if not yet liked
                if (!liked) {
                    console.log(`[TEST] Attempting to LIKE post by ${post.author}`);
                    const success = await interactionManager.likePost(post.element);
                    if (success) {
                        liked = true;
                        console.log('✅ [TEST] Like successful.');

                        // If we still need to comment, wait a bit (human pause)
                        if (!commented) {
                            const pause = Math.random() * 3000 + 2000;
                            console.log(`[TEST] Pausing for ${Math.round(pause / 1000)}s before next action...`);
                            await browserController.page?.waitForTimeout(pause);
                        }
                    }
                }

                // Try to Comment if not yet commented
                if (!commented) {
                    // Don't comment on the same post we just liked (unless we want to test that flow)
                    // For this test, let's allow it to verify the sequence
                    console.log(`[TEST] Attempting to COMMENT on post by ${post.author}`);
                    const commentText = await llmService.generateComment(post.text, post.author);
                    if (commentText) {
                        console.log(`[TEST] Generated comment: "${commentText}"`);

                        // Typing preparation pause
                        await browserController.page?.waitForTimeout(Math.random() * 2000 + 1000);

                        const success = await interactionManager.commentOnPost(post.element, commentText);
                        if (success) {
                            commented = true;
                            console.log('✅ [TEST] Comment successful.');
                            console.log('⏳ Waiting 60s to ensure comment is posted and simulate reading...');
                            await browserController.page?.waitForTimeout(60000);
                        }
                    }
                }
            }

            if (!liked || !commented) {
                console.log('Scrolling to find more posts...');
                await browserController.humanScroll();
                await browserController.page?.waitForTimeout(3000);
                attempts++;
            }
        }

        if (liked && commented) {
            console.log('\n🎉 TEST RUN COMPLETE: Successfully performed 1 Like and 1 Comment.');
        } else {
            console.log('\n⚠️ TEST RUN INCOMPLETE: Could not perform all actions.');
            console.log(`Liked: ${liked}, Commented: ${commented}`);
        }

    } catch (error) {
        console.error('❌ Error running test:', error);
    } finally {
        console.log('Closing browser...');
        await browserController.close();
    }
}

testRun();
