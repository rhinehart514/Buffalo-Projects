import { chromium } from 'playwright';

async function testDataTransfer() {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 }
  });
  const page = await context.newPage();

  try {
    console.log('=== DATA TRANSFER & PERSISTENCE TEST ===\n');

    // Step 1: Navigate to landing page
    await page.goto('http://localhost:5174/');
    await page.waitForLoadState('networkidle');

    // Step 2: Find and test the interactive demo
    const demoSection = page.locator('text=Try the Business Model Canvas').first();
    await demoSection.scrollIntoViewIfNeeded();

    // Step 3: Fill out multiple sections manually
    console.log('Step 1: Filling demo sections manually...');
    const testData = {
      'Value Propositions': 'Revolutionary AI-powered productivity platform for remote teams',
      'Customer Segments': 'Remote workers, distributed teams, digital nomads',
      'Channels': 'Product Hunt launch, social media marketing, developer conferences',
      'Revenue Streams': 'SaaS subscriptions, premium features, enterprise licensing'
    };

    const textareas = page.locator('textarea');
    let filledSections = 0;

    for (const [title, content] of Object.entries(testData)) {
      // Find textarea with title containing the section name
      const sectionTextarea = page.locator(`textarea`).nth(filledSections);
      if (await sectionTextarea.count() > 0) {
        await sectionTextarea.click();
        await sectionTextarea.fill(content);
        await page.waitForTimeout(300);
        filledSections++;
        console.log(`✓ Filled: ${title}`);
      }
    }

    await page.screenshot({
      path: '.playwright-mcp/data-transfer-01-demo-filled.png',
      fullPage: true
    });

    // Step 4: Check progress indicator
    const progressElement = page.locator('text=Progress:');
    if (await progressElement.count() > 0) {
      const progressText = await progressElement.textContent();
      console.log(`Progress indicator: ${progressText}`);
    }

    // Step 5: Test sample idea loading (to see if it overwrites manual data)
    console.log('\nStep 2: Testing sample idea loading...');
    const sampleButton = page.locator('button:has-text("Local Food Delivery")').first();
    if (await sampleButton.count() > 0) {
      await sampleButton.click();
      await page.waitForTimeout(3000); // Wait for typing animation

      await page.screenshot({
        path: '.playwright-mcp/data-transfer-02-sample-loaded.png',
        fullPage: true
      });
      console.log('✓ Sample idea loaded with typing animation');
    }

    // Step 6: Test workspace creation with data transfer
    console.log('\nStep 3: Testing workspace creation and data transfer...');

    // Check localStorage before upgrade
    const demoDataBefore = await page.evaluate(() => {
      return localStorage.getItem('buffalo-demo-data');
    });
    console.log('Demo data in localStorage before upgrade:', demoDataBefore ? 'EXISTS' : 'NONE');

    const createWorkspaceButton = page.locator('button:has-text("Create My Workspace")').first();
    await createWorkspaceButton.scrollIntoViewIfNeeded();
    await createWorkspaceButton.click();

    // Wait for navigation
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    await page.screenshot({
      path: '.playwright-mcp/data-transfer-03-workspace-form.png',
      fullPage: true
    });

    // Step 7: Check if demo data is reflected in the context field
    const contextField = page.locator('textarea[placeholder*="Tell us about your idea"]').first();
    if (await contextField.count() > 0) {
      const contextValue = await contextField.inputValue();
      console.log(`Context field content: "${contextValue}"`);

      // Check if it contains some indication of coming from demo
      const hasDemo = contextValue.includes('demo') || contextValue.includes('Continuing');
      console.log(`Has demo reference: ${hasDemo ? 'YES' : 'NO'}`);
    }

    // Step 8: Complete workspace creation to see final result
    const createFinalButton = page.locator('button:has-text("Create My Workspace")').last();
    if (await createFinalButton.count() > 0) {
      await createFinalButton.click();
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(3000);

      await page.screenshot({
        path: '.playwright-mcp/data-transfer-04-final-workspace.png',
        fullPage: true
      });

      // Check if we're in the workspace and if any data transferred
      const workspaceTextareas = page.locator('textarea');
      const workspaceTextareaCount = await workspaceTextareas.count();
      console.log(`\nFinal workspace has ${workspaceTextareaCount} textareas`);

      if (workspaceTextareaCount > 0) {
        // Check first few textareas for any content that came from demo
        for (let i = 0; i < Math.min(5, workspaceTextareaCount); i++) {
          const value = await workspaceTextareas.nth(i).inputValue();
          if (value.trim().length > 0) {
            console.log(`Textarea ${i + 1}: "${value.substring(0, 50)}..."`);
          }
        }
      }

      // Check localStorage in final workspace
      const finalDemoData = await page.evaluate(() => {
        return localStorage.getItem('buffalo-demo-data');
      });
      console.log('Demo data in final workspace localStorage:', finalDemoData ? 'EXISTS' : 'NONE');
    }

    // Step 9: Test the old flow for comparison
    console.log('\n=== TESTING OLD FLOW FOR COMPARISON ===');

    // Go back to landing page
    await page.goto('http://localhost:5174/');
    await page.waitForLoadState('networkidle');

    // Click the main "Start Building Your Idea" button (old flow)
    const oldFlowButton = page.locator('button:has-text("Start Building Your Idea")').first();
    await oldFlowButton.click();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    await page.screenshot({
      path: '.playwright-mcp/data-transfer-05-old-flow-direct.png',
      fullPage: true
    });

    console.log('✓ Tested old flow (direct to workspace creation)');

  } catch (error) {
    console.error('Test failed:', error);
    await page.screenshot({
      path: '.playwright-mcp/data-transfer-error.png',
      fullPage: true
    });
  } finally {
    await browser.close();
  }
}

testDataTransfer().catch(console.error);