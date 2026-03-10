const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
    try {
        const browser = await chromium.launch();
        const page = await browser.newPage();

        let logs = [];

        page.on('console', msg => {
            logs.push(`[PAGE LOG: ${msg.type()}] ${msg.text()}`);
        });

        page.on('pageerror', err => {
            logs.push(`[PAGE ERROR] ${err.message}\n${err.stack}`);
        });

        page.on('dialog', async dialog => {
            logs.push(`[DIALOG] ${dialog.type()}: ${dialog.message()}`);
            await dialog.dismiss();
        });

        await page.goto('http://localhost:8080');
        await page.waitForTimeout(1000);

        // Force Execute
        const result = await page.evaluate(async () => {
            let res = [];

            // Switch tab
            document.querySelector('.nav-btn[data-mode="generate"]').click();

            // Wait a bit
            await new Promise(r => setTimeout(r, 500));

            const btn = document.getElementById('btn-generate');
            res.push("Button exists: " + !!btn);

            const txt = document.getElementById('text-input');
            txt.value = 'aaaa';
            res.push("Text set to: " + txt.value);

            res.push("Clicking button...");
            btn.click();

            // Wait for generation
            await new Promise(r => setTimeout(r, 2000));

            const dbg = document.getElementById('visual-debug');
            res.push("Debug DOM Text: " + (dbg ? dbg.textContent : "null"));

            return res;
        });

        fs.writeFileSync('clean_log.txt', logs.join('\n') + '\n\nEVALUATE RESULT:\n' + result.join('\n'));
        console.log("DONE. Wrote to clean_log.txt");

        await browser.close();
    } catch (e) {
        console.error(e);
    }
})();
