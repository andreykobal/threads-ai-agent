import { browserController } from './core/browser';
import { feedManager } from './actions/feed';
import { interactionManager } from './actions/interaction';
import { humanBehavior } from './core/human-behavior';
import { config } from './config';

async function testLike() {
    console.log('🧪 Starting LIKE TEST (Scroll → 1 Like → Wait)...');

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

        console.log('✅ Warmup complete. Looking for a post to like...\n');

        // 2. Find and like ONE post
        let liked = false;
        let attempts = 0;
        const maxAttempts = 5;

        while (!liked && attempts < maxAttempts) {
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

            for (let i = skipCount; i < posts.length && !liked; i++) {
                const post = posts[i];

                // Random mouse movement (25% chance)
                if (Math.random() < 0.25) {
                    await browserController.randomMouseMovement();
                }

                // 2% chance of accidental click elsewhere
                if (Math.random() < 0.02) {
                    await humanBehavior.maybeAccidentalClick(browserController.page!);
                }

                // Reading pause
                const readTime = Math.random() * 3000 + 2000;
                console.log(`Reading post by ${post.author}... (${Math.round(readTime / 1000)}s)`);
                await browserController.page?.waitForTimeout(readTime);

                // Try to like
                console.log(`💙 Attempting to LIKE post by ${post.author}...`);
                const success = await interactionManager.likePost(post.element);

                if (success) {
                    liked = true;
                    console.log('✅ Like successful!');
                } else {
                    console.log('⚠️ Like failed (maybe already liked?)');
                }
            }

            if (!liked) {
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

        if (liked) {
            console.log('\n🎉 TEST COMPLETE: Successfully liked 1 post!');
            console.log('⏳ Waiting 2 minutes to observe and verify...');
            await browserController.page?.waitForTimeout(120000); // 2 minutes
        } else {
            console.log('\n⚠️ TEST INCOMPLETE: Could not like any post.');
        }

    } catch (error) {
        console.error('❌ Error in like test:', error);
    } finally {
        console.log('Closing browser...');
        await browserController.close();
    }
}

testLike();
