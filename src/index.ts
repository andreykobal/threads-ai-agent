import { browserController } from './core/browser';
import { feedManager } from './actions/feed';
import { interactionManager } from './actions/interaction';
import { llmService } from './core/llm';
import { config } from './config';

async function main() {
    console.log('Starting Threads Agent...');

    try {
        await browserController.init();
        console.log('Browser initialized.');

        // Navigate to home if not already there (though init might load cookies/state)
        await browserController.page?.goto(config.THREADS_URL);
        await browserController.page?.waitForLoadState('networkidle');

        // Stats tracking
        let sessionLikes = 0;
        let sessionComments = 0;
        let lastActionTime = 0;

        // Warmup Phase
        console.log('🔥 Warming up: Scrolling feed for ~1-2 minutes...');
        const warmupStartTime = Date.now();
        const warmupDuration = Math.random() * 60000 + 60000; // 1-2 minutes

        while (Date.now() - warmupStartTime < warmupDuration) {
            await browserController.checkForChallenge();
            await browserController.humanScroll();
            await browserController.page?.waitForTimeout(Math.random() * 5000 + 2000);
        }

        // Main Loop
        while (true) {
            await browserController.checkForChallenge();

            console.log('Scanning feed...');
            const posts = await feedManager.getVisiblePosts();
            console.log(`Found ${posts.length} potential posts.`);

            // Skip first few posts in the batch to avoid top-heavy bias
            const skipCount = Math.floor(Math.random() * 2) + 1;

            for (let i = skipCount; i < posts.length; i++) {
                const post = posts[i];
                await browserController.checkForChallenge();

                // 1. Check session limits
                if (sessionLikes >= config.SAFETY.MAX_LIKES_PER_SESSION && sessionComments >= config.SAFETY.MAX_COMMENTS_PER_SESSION) {
                    console.log('Session limits reached. Stopping agent.');
                    return;
                }

                // 2. Check cooldown
                const now = Date.now();
                const timeSinceLastAction = now - lastActionTime;
                if (timeSinceLastAction < config.SAFETY.MIN_DELAY_BETWEEN_ACTIONS) {
                    // Just read/scroll if in cooldown
                    continue;
                }

                // 3. Roll the dice (Interaction Probability)
                // Only interact if we pass the probability check AND we aren't in cooldown
                const shouldInteract = Math.random() < config.SAFETY.INTERACTION_PROBABILITY;

                if (!shouldInteract) {
                    // Simulate reading
                    console.log(`Reading post by ${post.author}... (no interaction)`);
                    await browserController.page?.waitForTimeout(Math.random() * 3000 + 1000);
                    continue;
                }

                // 4. Decide TYPE of interaction (Like vs Comment)
                const decision = await llmService.shouldInteract(post.text);

                let actionTaken = false;

                // 1. Like Logic
                if (decision.like && sessionLikes < config.SAFETY.MAX_LIKES_PER_SESSION) {
                    console.log(`Decided to LIKE post by ${post.author}`);
                    const success = await interactionManager.likePost(post.element);
                    if (success) {
                        sessionLikes++;
                        actionTaken = true;

                        // If we are also going to comment, we need a "thinking/reading" pause
                        if (decision.comment && sessionComments < config.SAFETY.MAX_COMMENTS_PER_SESSION) {
                            const thinkDelay = Math.random() * 10000 + 5000; // 5-15 seconds pause between like and comment
                            console.log(`Liked. Reading/Thinking for ${Math.round(thinkDelay / 1000)}s before commenting...`);
                            await browserController.page?.waitForTimeout(thinkDelay);
                        }
                    }
                }

                // 2. Comment Logic
                if (decision.comment && sessionComments < config.SAFETY.MAX_COMMENTS_PER_SESSION) {
                    console.log(`Decided to COMMENT on post by ${post.author}`);
                    const commentText = await llmService.generateComment(post.text, post.author);
                    if (commentText) {
                        console.log(`Generated comment: "${commentText}"`);

                        // Simulate typing preparation time
                        await browserController.page?.waitForTimeout(Math.random() * 3000 + 1000);

                        const success = await interactionManager.commentOnPost(post.element, commentText);
                        if (success) {
                            sessionComments++;
                            actionTaken = true;
                            console.log('Comment posted. Waiting 60s...');
                            await browserController.page?.waitForTimeout(60000);
                        }
                    }
                }

                if (actionTaken) {
                    lastActionTime = Date.now();
                    // Long pause after action
                    const delay = Math.floor(Math.random() * (config.SAFETY.MAX_DELAY_BETWEEN_ACTIONS - config.SAFETY.MIN_DELAY_BETWEEN_ACTIONS) + config.SAFETY.MIN_DELAY_BETWEEN_ACTIONS);
                    console.log(`Action taken. Cooling down for ${Math.round(delay / 1000)}s...`);
                    await browserController.page?.waitForTimeout(delay);

                    // Break inner loop to scroll and refresh feed after an action
                    // This prevents interacting with multiple posts in the same view batch
                    break;
                }

                // Small pause between processing posts in the same batch
                await browserController.page?.waitForTimeout(Math.random() * 2000 + 1000);
            }

            console.log('Scrolling...');
            await browserController.humanScroll();
            // Wait for new posts to load
            const scrollDelay = Math.floor(Math.random() * (config.SAFETY.MAX_SCROLL_DELAY - config.SAFETY.MIN_SCROLL_DELAY) + config.SAFETY.MIN_SCROLL_DELAY);
            await browserController.page?.waitForTimeout(scrollDelay);
        }

    } catch (error) {
        console.error('Error running agent:', error);
    } finally {
        await browserController.close();
    }
}

main();
