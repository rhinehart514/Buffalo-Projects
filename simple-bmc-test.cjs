// Simple BMC Typing Test - Navigate directly to an existing workspace
const { chromium } = require('playwright');

async function runSimpleBMCTest() {
  console.log('🧪 Starting Simple BMC Typing Test...');

  const browser = await chromium.launch({
    headless: false,
    slowMo: 100
  });

  const context = await browser.newContext();
  const page = await context.newPage();

  // Capture console messages
  const consoleMessages = [];
  page.on('console', msg => {
    const text = msg.text();
    const timestamp = new Date().toISOString();
    consoleMessages.push({
      type: msg.type(),
      text: text,
      timestamp: timestamp
    });

    // Log all messages for debugging
    console.log(`[${timestamp}] [${msg.type()}] ${text}`);
  });

  try {
    // First, let's try to access an existing workspace or create one
    console.log('📍 Navigating to Buffalo Projects...');
    await page.goto('http://localhost:5180');
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: '.playwright-mcp/test-01-homepage.png' });

    // Try to access existing workspace by code first
    console.log('🔍 Looking for code entry...');
    const codeInput = page.locator('input[placeholder*="code" i], input[placeholder*="BUF" i]').first();

    if (await codeInput.isVisible({ timeout: 3000 })) {
      console.log('✅ Using existing workspace with test code...');
      await codeInput.fill('BUF-KFI0'); // Use one of the codes from the console output
      await page.keyboard.press('Enter');
      await page.waitForTimeout(3000);
    } else {
      // Create new workspace
      console.log('📝 Creating new workspace...');
      const startButton = page.locator('button:has-text("Start")').first();
      if (await startButton.isVisible()) {
        await startButton.click();
        await page.waitForTimeout(2000);

        // Fill out workspace creation form
        const personalOption = page.locator('button:has-text("Personal")').first();
        if (await personalOption.isVisible({ timeout: 3000 })) {
          await personalOption.click();
          await page.waitForTimeout(1000);
        }

        const createButton = page.locator('button:has-text("Create My Workspace")').first();
        if (await createButton.isVisible({ timeout: 3000 })) {
          await createButton.click();
          await page.waitForTimeout(3000);
        }
      }
    }

    await page.screenshot({ path: '.playwright-mcp/test-02-workspace.png' });

    // Look for Business Model Canvas tool
    console.log('🎯 Looking for Business Model Canvas...');

    const bmcSelectors = [
      'a:has-text("Business Model Canvas")',
      'button:has-text("Business Model Canvas")',
      'a:has-text("Business Model")',
      'button:has-text("Business Model")',
      '[href*="canvas"]',
      '[href*="bmc"]'
    ];

    let bmcClicked = false;
    for (const selector of bmcSelectors) {
      const element = page.locator(selector).first();
      if (await element.isVisible({ timeout: 3000 })) {
        console.log(`✅ Found BMC: ${selector}`);
        await element.click();
        bmcClicked = true;
        await page.waitForTimeout(3000);
        break;
      }
    }

    if (!bmcClicked) {
      console.log('🔍 BMC not found directly, looking for tool cards...');

      // Try to find tool cards or links
      const toolCards = await page.locator('.tool-card, .card, .tool, a, button').all();
      for (let i = 0; i < Math.min(toolCards.length, 20); i++) {
        const text = await toolCards[i].textContent();
        if (text && text.toLowerCase().includes('business') || text.toLowerCase().includes('canvas')) {
          console.log(`✅ Found potential BMC tool: "${text}"`);
          await toolCards[i].click();
          bmcClicked = true;
          await page.waitForTimeout(3000);
          break;
        }
      }
    }

    await page.screenshot({ path: '.playwright-mcp/test-03-bmc-page.png' });
    console.log(`📍 Current URL: ${page.url()}`);

    // Find textareas for typing test
    console.log('🔍 Looking for textareas...');

    const textareas = await page.locator('textarea').all();
    console.log(`Found ${textareas.length} textareas`);

    if (textareas.length === 0) {
      console.log('❌ No textareas found, taking screenshot and listing elements...');
      await page.screenshot({ path: '.playwright-mcp/test-04-no-textareas.png' });

      // List all input elements
      const inputs = await page.locator('input, textarea, [contenteditable]').all();
      console.log(`Found ${inputs.length} input elements:`);
      for (let i = 0; i < Math.min(inputs.length, 10); i++) {
        const placeholder = await inputs[i].getAttribute('placeholder');
        const tagName = await inputs[i].evaluate(el => el.tagName);
        console.log(`  ${i + 1}. ${tagName} - placeholder: "${placeholder}"`);
      }

      console.log('⏸️ Browser will remain open for manual inspection...');
      await new Promise(() => {});
      return;
    }

    // Clear console messages and start typing test
    console.log('🧪 Starting typing test...');
    consoleMessages.length = 0;

    const firstTextarea = textareas[0];
    await firstTextarea.click();
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Delete');

    const testText = 'Testing save behavior during typing';

    console.log('⌨️ Typing test text character by character...');

    // Track save messages during typing
    let savesDuringTyping = 0;

    for (let i = 0; i < testText.length; i++) {
      const beforeTypingCount = consoleMessages.filter(msg =>
        msg.text.toLowerCase().includes('save')).length;

      await page.keyboard.type(testText[i]);
      await page.waitForTimeout(100);

      const afterTypingCount = consoleMessages.filter(msg =>
        msg.text.toLowerCase().includes('save')).length;

      if (afterTypingCount > beforeTypingCount) {
        savesDuringTyping++;
        console.log(`⚠️ Save detected at character ${i + 1}: "${testText[i]}"`);
      }
    }

    console.log('✅ Typing completed');
    await page.screenshot({ path: '.playwright-mcp/test-05-typing-done.png' });

    // Wait and check for delayed saves
    await page.waitForTimeout(2000);

    const typingSaveMessages = consoleMessages.filter(msg =>
      msg.text.toLowerCase().includes('save')
    );

    console.log('\n📊 TYPING TEST RESULTS:');
    console.log(`- Characters typed: ${testText.length}`);
    console.log(`- Save events during typing: ${savesDuringTyping}`);
    console.log(`- Total save messages: ${typingSaveMessages.length}`);

    // Test save-on-exit
    console.log('\n🔄 Testing save-on-exit...');
    const beforeExitSaves = consoleMessages.filter(msg =>
      msg.text.toLowerCase().includes('save')).length;

    await page.click('body'); // Click outside textarea
    await page.waitForTimeout(2000);

    const afterExitSaves = consoleMessages.filter(msg =>
      msg.text.toLowerCase().includes('save')).length;

    const saveOnExit = afterExitSaves - beforeExitSaves;

    console.log(`- Save events on exit: ${saveOnExit}`);

    // Final assessment
    console.log('\n🎯 TEST VERDICT:');
    if (savesDuringTyping === 0 && saveOnExit > 0) {
      console.log('✅ PERFECT: No saves during typing, saves on exit');
    } else if (savesDuringTyping === 0 && saveOnExit === 0) {
      console.log('⚠️ PARTIAL: No saves during typing, but no saves on exit either');
    } else if (savesDuringTyping > 0) {
      console.log('❌ ISSUE: Unwanted saves detected during typing');
      console.log(`   Number of unwanted saves: ${savesDuringTyping}`);
    }

    // Show recent save messages
    console.log('\n📝 Recent save messages:');
    typingSaveMessages.slice(-5).forEach((msg, i) => {
      console.log(`  ${i + 1}. [${msg.type}] ${msg.text}`);
    });

    await page.screenshot({ path: '.playwright-mcp/test-06-final.png' });

    console.log('\n🔍 Browser will remain open for manual inspection...');
    console.log('Press Ctrl+C to close when done.');

    // Keep browser open
    await new Promise(() => {});

  } catch (error) {
    console.error('❌ Test error:', error);
    await page.screenshot({ path: '.playwright-mcp/test-error.png' });
  }
}

runSimpleBMCTest().catch(console.error);