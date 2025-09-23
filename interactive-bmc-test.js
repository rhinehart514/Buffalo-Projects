import { chromium } from 'playwright';

async function testInteractiveBMC() {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 }
  });
  const page = await context.newPage();

  try {
    // Navigate to the landing page
    console.log('Navigating to landing page...');
    await page.goto('http://localhost:5174/');
    await page.waitForLoadState('networkidle');

    // Capture initial landing page
    await page.screenshot({
      path: '.playwright-mcp/interactive-bmc-landing-initial.png',
      fullPage: true
    });
    console.log('✓ Captured initial landing page');

    // Look for the interactive BMC demo section
    const demoSection = await page.locator('text=Try the Business Model Canvas').first();
    if (await demoSection.count() > 0) {
      console.log('✓ Found interactive BMC demo section');

      // Scroll to demo section
      await demoSection.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: '.playwright-mcp/interactive-bmc-demo-section.png',
        fullPage: true
      });

      // Test sample ideas functionality
      const sampleButton = page.locator('button:has-text("Sample Ideas")').first();
      if (await sampleButton.count() > 0) {
        console.log('Testing sample ideas...');
        await sampleButton.click();
        await page.waitForTimeout(1000);
        await page.screenshot({
          path: '.playwright-mcp/interactive-bmc-sample-ideas.png',
          fullPage: true
        });
        console.log('✓ Tested sample ideas functionality');
      }

      // Test typing animation and interactivity
      const textareas = page.locator('textarea');
      const textareaCount = await textareas.count();
      console.log(`Found ${textareaCount} textareas in demo`);

      if (textareaCount > 0) {
        // Test typing in the first textarea
        const firstTextarea = textareas.first();
        await firstTextarea.click();
        await firstTextarea.fill('Testing interactive typing functionality');
        await page.waitForTimeout(500);

        await page.screenshot({
          path: '.playwright-mcp/interactive-bmc-typing-test.png',
          fullPage: true
        });
        console.log('✓ Tested typing functionality');

        // Test data persistence by filling multiple sections
        if (textareaCount >= 3) {
          await textareas.nth(1).fill('Test customer segment');
          await textareas.nth(2).fill('Test value proposition');
          await page.waitForTimeout(500);

          await page.screenshot({
            path: '.playwright-mcp/interactive-bmc-multiple-sections.png',
            fullPage: true
          });
          console.log('✓ Tested multiple section input');
        }
      }

      // Test "Create My Workspace" upgrade flow
      const createWorkspaceButton = page.locator('button:has-text("Create My Workspace")').first();
      if (await createWorkspaceButton.count() > 0) {
        console.log('Testing Create My Workspace flow...');
        await createWorkspaceButton.scrollIntoViewIfNeeded();
        await page.screenshot({
          path: '.playwright-mcp/interactive-bmc-before-workspace-creation.png',
          fullPage: true
        });

        await createWorkspaceButton.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(2000);

        await page.screenshot({
          path: '.playwright-mcp/interactive-bmc-after-workspace-creation.png',
          fullPage: true
        });
        console.log('✓ Tested workspace creation flow');

        // Check if data was transferred properly
        const workspaceTextareas = page.locator('textarea');
        const workspaceTextareaCount = await workspaceTextareas.count();
        console.log(`Found ${workspaceTextareaCount} textareas in workspace`);

        if (workspaceTextareaCount > 0) {
          // Check if any of our test data persisted
          const firstValue = await workspaceTextareas.first().inputValue();
          const hasTestData = firstValue.includes('Testing') || firstValue.includes('Test');
          console.log(`Data transfer check: ${hasTestData ? 'SUCCESS' : 'NO DATA'} - "${firstValue}"`);
        }
      }

    } else {
      console.log('❌ Interactive BMC demo section not found');

      // Let's check what's actually on the page
      const pageText = await page.textContent('body');
      console.log('Page content preview:', pageText.substring(0, 500));

      // Look for any canvas-related elements
      const canvasElements = await page.locator('[class*="canvas"], [class*="bmc"], [id*="canvas"], [id*="bmc"]').count();
      console.log(`Found ${canvasElements} canvas-related elements`);
    }

    // Test mobile responsiveness
    console.log('Testing mobile view...');
    await page.setViewportSize({ width: 375, height: 667 });
    await page.waitForTimeout(1000);
    await page.screenshot({
      path: '.playwright-mcp/interactive-bmc-mobile-view.png',
      fullPage: true
    });
    console.log('✓ Captured mobile view');

  } catch (error) {
    console.error('Test failed:', error);
    await page.screenshot({
      path: '.playwright-mcp/interactive-bmc-error.png',
      fullPage: true
    });
  } finally {
    await browser.close();
  }
}

testInteractiveBMC().catch(console.error);