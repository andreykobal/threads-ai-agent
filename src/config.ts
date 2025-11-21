import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

export const config = {
    COOKIES_PATH: path.join(process.cwd(), 'cookies.json'),
    THREADS_URL: 'https://www.threads.net',
    HEADLESS: process.env.HEADLESS === 'true',
    USER_AGENT: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    SAFETY: {
        MIN_DELAY_BETWEEN_ACTIONS: 60000, // 1 minute
        MAX_DELAY_BETWEEN_ACTIONS: 300000, // 5 minutes
        MIN_SCROLL_DELAY: 5000,
        MAX_SCROLL_DELAY: 15000,
        INTERACTION_PROBABILITY: 0.15, // 15% chance to interact with a post
        MAX_LIKES_PER_SESSION: 20,
        MAX_COMMENTS_PER_SESSION: 5,
    }
};
