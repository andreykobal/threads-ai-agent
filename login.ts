import { browserController } from './src/core/browser';
import { config } from './src/config';

(async () => {
    // Force headless false for manual login
    // We need to cast to any to bypass read-only if it was read-only, but here it's just a property
    (config as any).HEADLESS = false;

    await browserController.init();
    const page = browserController.page;

    if (!page) {
        console.error('Failed to initialize page');
        process.exit(1);
    }

    console.log('Navigating to Threads...');
    await page.goto(config.THREADS_URL);

    console.log('Please log in manually in the browser window.');
    console.log('Press Enter here when you have successfully logged in and are on the feed.');

    await new Promise(resolve => process.stdin.once('data', resolve));

    console.log('Saving cookies...');
    await browserController.saveCookies();

    console.log('Closing browser...');
    await browserController.close();
    process.exit(0);
})();
