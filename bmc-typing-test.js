// BMC Typing Test Script - Playwright Version
const { chromium } = require('playwright');

async function runBMCTypingTest() {
  console.log('🧪 Starting BMC Typing Test with Playwright...');

  const browser = await chromium.launch({
    headless: false,
    slowMo: 50 // Slower actions for better observation
  });

  const context = await browser.newContext();
  const page = await context.newPage();

// Function to monitor console for save-related messages
let consoleMessages = [];
const originalLog = console.log;
const originalDebug = console.debug;
const originalInfo = console.info;

console.log = function(...args) {
  const message = args.join(' ');
  if (message.includes('save') || message.includes('BMC') || message.includes('canvas')) {
    consoleMessages.push({ type: 'log', message, timestamp: new Date().toISOString() });
  }
  originalLog.apply(console, args);
};

console.debug = function(...args) {
  const message = args.join(' ');
  if (message.includes('save') || message.includes('BMC') || message.includes('canvas')) {
    consoleMessages.push({ type: 'debug', message, timestamp: new Date().toISOString() });
  }
  originalDebug.apply(console, args);
};

console.info = function(...args) {
  const message = args.join(' ');
  if (message.includes('save') || message.includes('BMC') || message.includes('canvas')) {
    consoleMessages.push({ type: 'info', message, timestamp: new Date().toISOString() });
  }
  originalInfo.apply(console, args);
};

// Test function
async function testBMCTypingBehavior() {
  console.log('🔍 Looking for BMC textareas...');

  // Find all textareas on the page
  const textareas = document.querySelectorAll('textarea');
  console.log(`Found ${textareas.length} textareas`);

  if (textareas.length === 0) {
    console.error('❌ No textareas found. Make sure you are on the BMC page.');
    return;
  }

  // Clear previous messages
  consoleMessages = [];

  // Test typing in the first textarea (Key Partners)
  const firstTextarea = textareas[0];
  console.log('📝 Starting typing test in first textarea...');

  // Focus the textarea
  firstTextarea.focus();

  // Test text to type
  const testText = 'This is a test to check save behavior during typing.';

  console.log('⏱️ Monitoring for immediate save triggers...');

  // Simulate typing character by character
  await simulateTyping(firstTextarea, testText, 150);

  console.log('✅ Typing simulation complete');

  // Wait a moment to see if any delayed saves trigger
  await new Promise(resolve => setTimeout(resolve, 2000));

  console.log('📊 Captured console messages during typing:');
  consoleMessages.forEach((msg, index) => {
    console.log(`${index + 1}. [${msg.type}] ${msg.timestamp}: ${msg.message}`);
  });

  // Test blur event (save-on-exit)
  console.log('🔄 Testing save-on-exit behavior (blur event)...');
  const blurStartTime = Date.now();

  firstTextarea.blur();

  // Wait for any save operations
  await new Promise(resolve => setTimeout(resolve, 1000));

  console.log('📊 Messages after blur event:');
  const blurMessages = consoleMessages.filter(msg =>
    new Date(msg.timestamp).getTime() > blurStartTime
  );

  blurMessages.forEach((msg, index) => {
    console.log(`${index + 1}. [${msg.type}] ${msg.timestamp}: ${msg.message}`);
  });

  // Check for save button state
  const saveButton = document.querySelector('button:contains("Save"), button[class*="save"]');
  if (saveButton) {
    console.log('💾 Save button found:', saveButton.textContent, saveButton.disabled ? '(disabled)' : '(enabled)');
  }

  // Summary
  console.log('📈 Test Summary:');
  console.log(`- Total console messages captured: ${consoleMessages.length}`);
  console.log(`- Messages during typing: ${consoleMessages.length - blurMessages.length}`);
  console.log(`- Messages after blur: ${blurMessages.length}`);

  return {
    totalMessages: consoleMessages.length,
    typingMessages: consoleMessages.length - blurMessages.length,
    blurMessages: blurMessages.length,
    allMessages: consoleMessages
  };
}

// Enhanced function to test multiple scenarios
async function runFullBMCTest() {
  console.log('🚀 Running comprehensive BMC save behavior test...');

  const results = await testBMCTypingBehavior();

  console.log('🔍 Additional checks:');

  // Check if hasUnsavedChanges state is visible
  const workspaceElement = document.querySelector('[data-testid="workspace"], .workspace, main');
  if (workspaceElement) {
    console.log('✅ Workspace element found');
  }

  // Check for React DevTools to inspect state
  if (window.__REACT_DEVTOOLS_GLOBAL_HOOK__) {
    console.log('⚛️ React DevTools detected - you can inspect component state');
  }

  return results;
}

// Export functions for manual execution
window.testBMCTyping = testBMCTypingBehavior;
window.runFullBMCTest = runFullBMCTest;

console.log('✅ Test script loaded. Run testBMCTyping() or runFullBMCTest() to start testing.');