import { browserController } from './core/browser';
import { feedManager } from './actions/feed';
import { interactionManager } from './actions/interaction';
import { llmService } from './core/llm';
import { humanBehavior } from './core/human-behavior';
import { config } from './config';

async function testComment() {
    console.log('🧪 Starting COMMENT TEST (Scroll → 1 Comment → Wait)...');

    try {
        // Faster config for testing
        config.SAFETY.MIN_DELAY_BETWEEN_ACTIONS = 2000;
        config.SAFETY.MAX_DELAY_BETWEEN_ACTIONS = 5000;

        await browserController.init();
        console.log('Browser initialized.');

        await browserController.page?.goto(config.THREADS_URL);
        await browserController.page?.waitForLoadState('networkidle');

        // 1. Warmup: Scroll for 2-5 MINUTES (be very cautious)
        console.log('🔥 Warming up: Scrolling feed for 2-5 minutes...');
        const warmupStartTime = Date.now();
        const warmupDuration = Math.random() * 180000 + 120000; // 2-5 minutes
        console.log(`   Target warmup: ${Math.round(warmupDuration / 1000)}s`);

        while (Date.now() - warmupStartTime < warmupDuration) {
            await browserController.checkForChallenge();
            await browserController.humanScroll();

            // Frequently idle during warmup (30% chance - look like real user)
            if (Math.random() < 0.3) {
                await humanBehavior.idle(browserController.page!, 3000, 10000); // 3-10s idle
            }

            // Mouse movements (40% chance)
            if (Math.random() < 0.4) {
                await browserController.randomMouseMovement();
            }

            // Occasionally scroll up (15% chance)
            if (Math.random() < 0.15) {
                await browserController.scrollUp();
            }

            await browserController.page?.waitForTimeout(Math.random() * 4000 + 2000); // 2-6s between scrolls
        }

        console.log('✅ Warmup complete. Looking for a post to comment on...\n');

        // 2. Find and comment on ONE post
        let commented = false;
        let attempts = 0;
        const maxAttempts = 5;

        while (!commented && attempts < maxAttempts) {
            await browserController.checkForChallenge();

            console.log(`Scan attempt ${attempts + 1}/${maxAttempts}`);
            const posts = await feedManager.getVisiblePosts();
            console.log(`Found ${posts.length} posts.`);

            if (posts.length === 0) {
                console.log('No posts found, scrolling...');
                await browserController.humanScroll();
                await browserController.page?.waitForTimeout(3000);
                attempts++;
                continue;
            }

            // Skip first 1-2 posts
            const skipCount = Math.floor(Math.random() * 2) + 1;
            console.log(`Skipping first ${skipCount} posts...`);

            for (let i = skipCount; i < posts.length && !commented; i++) {
                const post = posts[i];

                // Random mouse movement (25% chance)
                if (Math.random() < 0.25) {
                    await browserController.randomMouseMovement();
                }

                // 2% chance of accidental click elsewhere
                if (Math.random() < 0.02) {
                    await humanBehavior.maybeAccidentalClick(browserController.page!);
                }

                // Reading pause (longer for comment consideration)
                const readTime = Math.random() * 4000 + 3000; // 3-7s
                console.log(`Reading post by ${post.author}... (${Math.round(readTime / 1000)}s)`);
                await browserController.page?.waitForTimeout(readTime);

                // Generate comment
                console.log(`💬 Attempting to COMMENT on post by ${post.author}...`);
                const commentText = await llmService.generateComment(post.text, post.author);

                if (commentText) {
                    console.log(`💭 Generated comment: "${commentText}"`);

                    // Thinking/typing preparation pause
                    const thinkTime = Math.random() * 3000 + 2000; // 2-5s
                    console.log(`Preparing to type... (${Math.round(thinkTime / 1000)}s)`);
                    await browserController.page?.waitForTimeout(thinkTime);

                    // Post comment
                    const success = await interactionManager.commentOnPost(post.element, commentText);

                    if (success) {
                        commented = true;
                        console.log('✅ Comment successful!');
                    } else {
                        console.log('⚠️ Comment failed');
                    }
                } else {
                    console.log('⚠️ Failed to generate comment');
                }
            }

            if (!commented) {
                console.log('Scrolling to find more posts...');

                // 15% chance to scroll up first
                if (Math.random() < 0.15) {
                    console.log('📜 Scrolling up to re-check...');
                    await browserController.scrollUp();
                }

                await browserController.humanScroll();
                await browserController.page?.waitForTimeout(3000);
                attempts++;
            }
        }

        if (commented) {
            console.log('\n🎉 TEST COMPLETE: Successfully commented on 1 post!');
            console.log('⏳ Waiting 2 minutes to observe and verify...');
            await browserController.page?.waitForTimeout(120000); // 2 minutes
        } else {
            console.log('\n⚠️ TEST INCOMPLETE: Could not comment on any post.');
        }

    } catch (error) {
        console.error('❌ Error in comment test:', error);
    } finally {
        console.log('Closing browser...');
        await browserController.close();
    }
}

testComment();
