# Business Model Canvas Save Behavior Test Instructions

## Test Overview
Testing the BMC save-on-exit implementation to verify there are no unwanted immediate saves during typing.

## Expected Behavior (Based on Code Analysis)

### During Typing:
1. **No immediate saves** - typing should only trigger `setHasUnsavedChanges(true)`
2. **Console message**: `logger.debug('BMC: Auto-saving on navigation', { projectCode })` should NOT appear during typing
3. **Save button state**: Should show "Save Changes" when hasUnsavedChanges is true
4. **No network calls** to save workspace data

### On Exit/Navigation:
1. **Save-on-exit trigger**: useEffect cleanup function should run when component unmounts
2. **Console message**: `logger.debug('BMC: Auto-saving on navigation', { projectCode })` should appear
3. **Save button**: Should return to "Saved" state after save completes

## Manual Test Steps

### 1. Setup
- Navigate to http://localhost:5177/
- Access workspace BUF-NSIW or create a new project
- Open Developer Tools (F12)
- Go to Console tab
- Load the test script: copy-paste the contents of `bmc-typing-test.js`

### 2. Navigate to BMC Tool
- Click on "Business Model Canvas" from the tool selection
- Wait for the canvas to load

### 3. Test Typing Behavior
- Open browser console
- Run: `runFullBMCTest()`
- OR manually:
  - Click on any BMC section (e.g., Key Partners)
  - Start typing text
  - **Watch console for any save-related messages**
  - **Watch save button state changes**

### 4. Test Save-on-Exit
- After typing some text, click outside the textarea or navigate to another tool
- **Watch for console message**: "BMC: Auto-saving on navigation"
- Verify the save occurs only when leaving the component

## Key Code Points to Understand

### Save Trigger Locations:
1. **updateSection()** (lines 133-139): Sets hasUnsavedChanges but does NOT save
2. **useEffect cleanup** (lines 142-149): Saves on component unmount only
3. **handleSave()** (lines 151-163): Manual save button handler

### Console Messages to Monitor:
- `BMC: Auto-saving on navigation` - Should only appear on navigation/exit
- `BMC: Manual save triggered` - Should only appear when save button clicked

### Expected Flow:
```
User types → updateSection() → setHasUnsavedChanges(true) → NO SAVE
User navigates away → useEffect cleanup → onStateChange(canvasData) → SAVE
```

## What to Look For

### ✅ Good Behavior:
- No console messages during typing
- Save button shows "Save Changes" after typing
- Save occurs only when leaving the section/component
- Single save message on navigation

### ❌ Problematic Behavior:
- Console messages appearing while typing
- Multiple save calls during typing
- Network requests triggered by each keystroke
- Save button flickering between states

## Test Results Template

```
Test Date: [DATE]
Browser: [BROWSER_VERSION]
Workspace: [WORKSPACE_CODE]

Typing Test Results:
- Console messages during typing: [COUNT]
- Unwanted save triggers: [YES/NO]
- Save button behavior: [DESCRIPTION]

Save-on-Exit Test Results:
- Navigation save triggered: [YES/NO]
- Console message appeared: [YES/NO]
- Save completed successfully: [YES/NO]

Issues Found:
- [LIST ANY ISSUES]

Overall Assessment: [PASS/FAIL]
```