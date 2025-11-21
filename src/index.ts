import { browserController } from './core/browser';
import { feedManager } from './actions/feed';
import { interactionManager } from './actions/interaction';
import { llmService } from './core/llm';
import { humanBehavior } from './core/human-behavior';
import { config } from './config';

async function main() {
    console.log('🤖 Starting Threads Agent with Natural Behavior...');

    try {
        await browserController.init();
        console.log('Browser initialized.');

        await browserController.page?.goto(config.THREADS_URL);
        await browserController.page?.waitForLoadState('networkidle');

        // Stats tracking
        let sessionLikes = 0;
        let sessionComments = 0;

        // ========================================
        // PHASE 1: WARMUP (1-2 minutes)
        // ========================================
        console.log('🔥 Phase 1: Warming up - Scrolling feed for 1-2 minutes...');
        const warmupStartTime = Date.now();
        const warmupDuration = Math.random() * 60000 + 60000; // 1-2 minutes

        while (Date.now() - warmupStartTime < warmupDuration) {
            await browserController.checkForChallenge();
            await browserController.humanScroll();
            const scrollPause = Math.random() * 5000 + 2000; // 2-7s between scrolls
            await browserController.page?.waitForTimeout(scrollPause);
        }

        console.log('✅ Warmup complete. Starting natural browsing...\n');

        // ========================================
        // MAIN LOOP
        // ========================================
        while (true) {
            // Check session limits
            if (sessionLikes >= config.SAFETY.MAX_LIKES_PER_SESSION &&
                sessionComments >= config.SAFETY.MAX_COMMENTS_PER_SESSION) {
                console.log('📊 Session limits reached. Stopping agent.');
                break;
            }

            await browserController.checkForChallenge();

            // ========================================
            // PHASE 2: CASUAL BROWSING (1-2 likes)
            // ========================================
            const casualLikesGoal = Math.floor(Math.random() * 2) + 1; // 1-2 likes
            let casualLikesDone = 0;

            console.log(`\n👀 Phase 2: Casual browsing - Planning to do ${casualLikesGoal} casual like(s)...\n`);

            while (casualLikesDone < casualLikesGoal && sessionLikes < config.SAFETY.MAX_LIKES_PER_SESSION) {
                await browserController.checkForChallenge();

                console.log('Scanning feed for posts to casually like...');
                const posts = await feedManager.getVisiblePosts();

                if (posts.length === 0) {
                    console.log('No posts found, scrolling...');
                    await browserController.humanScroll();
                    await browserController.page?.waitForTimeout(3000);
                    continue;
                }

                // Skip first 1-3 posts to be more human
                const skipCount = Math.floor(Math.random() * 3) + 1;
                console.log(`Skipping first ${skipCount} posts...`);

                // Browse through posts
                for (let i = skipCount; i < posts.length && casualLikesDone < casualLikesGoal; i++) {
                    const post = posts[i];
                    await browserController.checkForChallenge();

                    // Occasionally just idle and stare (10% chance)
                    if (Math.random() < 0.1) {
                        await humanBehavior.idle(browserController.page!, 2000, 8000);
                    }

                    // Random mouse movement while reading (20% chance)
                    if (Math.random() < 0.2) {
                        await browserController.randomMouseMovement();
                    }

                    // Simulate reading the post
                    const readingTime = Math.random() * 4000 + 2000; // 2-6s
                    console.log(`Reading post by ${post.author}... (${Math.round(readingTime / 1000)}s)`);
                    await browserController.page?.waitForTimeout(readingTime);

                    // Roll the dice - do we like this one?
                    const shouldLike = Math.random() < 0.3; // 30% chance to like during casual browsing

                    if (shouldLike) {
                        console.log(`💙 Casually liking post by ${post.author}...`);
                        const success = await interactionManager.likePost(post.element);

                        if (success) {
                            sessionLikes++;
                            casualLikesDone++;
                            console.log(`✅ Liked (${casualLikesDone}/${casualLikesGoal} casual likes done)`);

                            // Pause after like to simulate natural reading
                            const likeDelay = Math.random() * 5000 + 3000; // 3-8s
                            console.log(`Pausing for ${Math.round(likeDelay / 1000)}s...`);
                            await browserController.page?.waitForTimeout(likeDelay);

                            // Scroll a bit after like
                            console.log('Scrolling after like...');
                            await browserController.humanScroll();
                            await browserController.page?.waitForTimeout(Math.random() * 3000 + 2000);

                            // Break to rescan feed (more natural)
                            break;
                        }
                    }

                    // Small pause between viewing posts
                    await browserController.page?.waitForTimeout(Math.random() * 2000 + 1000);
                }

                // If didn't like anything in this batch, scroll to see more
                if (casualLikesDone < casualLikesGoal) {
                    console.log('Scrolling to find more posts...');

                    // 15% chance to scroll up first (re-read something)
                    if (Math.random() < 0.15) {
                        console.log('📜 Scrolling up to re-check something...');
                        await browserController.scrollUp();
                    }

                    await browserController.humanScroll();
                    await browserController.page?.waitForTimeout(Math.random() * 4000 + 2000);
                }
            }

            console.log(`\n✅ Casual browsing phase complete (${casualLikesDone} likes done)\n`);

            // Between phases - high chance of idle time (40%)
            if (Math.random() < 0.4) {
                await humanBehavior.idle(browserController.page!, 2000, 8000);
            }

            // Pause before potentially commenting
            const betweenPhasePause = Math.random() * 10000 + 5000; // 5-15s
            console.log(`Taking a break for ${Math.round(betweenPhasePause / 1000)}s before next activity...\n`);
            await browserController.page?.waitForTimeout(betweenPhasePause);

            // ========================================
            // PHASE 3: COMMENT DECISION (if not at limit)
            // ========================================
            if (sessionComments < config.SAFETY.MAX_COMMENTS_PER_SESSION) {
                console.log('💬 Phase 3: Looking for a post to potentially comment on...\n');

                // Scroll a bit to refresh feed
                await browserController.humanScroll();
                await browserController.page?.waitForTimeout(3000);

                await browserController.checkForChallenge();

                const posts = await feedManager.getVisiblePosts();

                if (posts.length === 0) {
                    console.log('No posts found for commenting phase.');
                    continue;
                }

                // Skip first few again
                const skipCount = Math.floor(Math.random() * 3) + 1;

                // Browse to find a post worthy of commenting
                let commentedThisRound = false;
                for (let i = skipCount; i < posts.length && !commentedThisRound; i++) {
                    const post = posts[i];
                    await browserController.checkForChallenge();

                    // Random mouse fidgeting (15% chance)
                    if (Math.random() < 0.15) {
                        await browserController.randomMouseMovement();
                    }

                    // Reading time
                    const readingTime = Math.random() * 5000 + 3000; // 3-8s (longer for comment consideration)
                    console.log(`Reading post by ${post.author}... (${Math.round(readingTime / 1000)}s)`);
                    await browserController.page?.waitForTimeout(readingTime);

                    // Ask LLM if we should comment (using shouldInteract)
                    console.log(`Asking LLM: Should we comment on this post?`);
                    const decision = await llmService.shouldInteract(post.text);

                    if (decision.comment) {
                        console.log(`🤔 LLM says: YES, let's comment!`);

                        // Generate comment
                        const commentText = await llmService.generateComment(post.text, post.author);

                        if (commentText) {
                            console.log(`💭 Generated comment: "${commentText}"`);

                            // Thinking/typing preparation pause
                            const thinkTime = Math.random() * 4000 + 2000; // 2-6s
                            console.log(`Preparing to type... (${Math.round(thinkTime / 1000)}s)`);
                            await browserController.page?.waitForTimeout(thinkTime);

                            // Post comment (with human typing - already in interactionManager)
                            const success = await interactionManager.commentOnPost(post.element, commentText);

                            if (success) {
                                sessionComments++;
                                commentedThisRound = true;
                                console.log('✅ Comment posted successfully!');

                                // Long pause after commenting (simulate reading responses, etc.)
                                const commentCooldown = Math.random() * 30000 + 60000; // 60-90s
                                console.log(`Relaxing for ${Math.round(commentCooldown / 1000)}s after comment...\n`);
                                await browserController.page?.waitForTimeout(commentCooldown);

                                // Scroll after comment
                                console.log('Scrolling after comment...');
                                await browserController.humanScroll();
                                await browserController.page?.waitForTimeout(3000);
                            }
                        }
                    } else {
                        console.log(`🤷 LLM says: Nah, not worth commenting.`);

                        // Small pause before checking next post
                        await browserController.page?.waitForTimeout(Math.random() * 2000 + 1000);
                    }
                }

                if (!commentedThisRound) {
                    console.log('No suitable post found for commenting this round.\n');
                }
            }

            // ========================================
            // END OF CYCLE - Big pause before next round
            // ========================================

            // 30% chance to have some idle time at end of cycle
            if (Math.random() < 0.3) {
                await humanBehavior.idle(browserController.page!, 2000, 8000);
            }

            const cycleCooldown = Math.floor(
                Math.random() * (config.SAFETY.MAX_DELAY_BETWEEN_ACTIONS - config.SAFETY.MIN_DELAY_BETWEEN_ACTIONS)
                + config.SAFETY.MIN_DELAY_BETWEEN_ACTIONS
            );
            console.log(`\n⏸️  End of cycle. Cooling down for ${Math.round(cycleCooldown / 1000)}s before next round...\n`);
            console.log(`📊 Session stats: ${sessionLikes} likes, ${sessionComments} comments\n`);
            console.log('='.repeat(60) + '\n');
            await browserController.page?.waitForTimeout(cycleCooldown);

            // Scroll to refresh feed for next cycle
            // 10% chance to scroll up first
            if (Math.random() < 0.1) {
                console.log('📜 Scrolling up before next cycle...');
                await browserController.scrollUp();
            }

            await browserController.humanScroll();
            await browserController.page?.waitForTimeout(Math.random() * 5000 + 2000);
        }

        console.log('\n🎉 Session complete!');
        console.log(`Final stats: ${sessionLikes} likes, ${sessionComments} comments`);

    } catch (error) {
        console.error('❌ Error running agent:', error);
    } finally {
        console.log('Closing browser...');
        await browserController.close();
    }
}

main();
