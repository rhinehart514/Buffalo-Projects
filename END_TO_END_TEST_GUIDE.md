# 🧪 End-to-End User Flow Testing Guide

## 🎯 Complete Firebase Integration Test

**Test URL**: `http://localhost:5174/test`

Follow this systematic testing approach to validate all Firebase features:

---

## **Phase 1: Authentication Flow Test** ✅

### **Step 1: User Registration**

1. **Navigate** to `http://localhost:5174/test`
2. **Fill in** registration form:
   - Email: `test@buffalo.edu` (or your email)
   - Password: `testpassword123`
3. **Click** "Sign Up"
4. **Expected Result**:
   - ✅ Green success message with user email and UID
   - ✅ Firebase Console shows new user in Authentication section

### **Step 2: User Sign Out/In**

1. **Click** "Sign Out"
2. **Expected Result**: Form returns to sign-in state
3. **Fill in** same credentials and click "Sign In"
4. **Expected Result**:
   - ✅ Successfully authenticated
   - ✅ Same user UID displayed

### **Step 3: Authentication Persistence**

1. **Refresh** the page
2. **Expected Result**:
   - ✅ User remains authenticated
   - ✅ No need to sign in again

---

## **Phase 2: Workspace Creation & Persistence** 📝

### **Step 4: Create Test Workspace**

1. **Ensure** you're authenticated from Phase 1
2. **Enter** project name: `My Test Project`
3. **Click** "Create Test Workspace"
4. **Expected Result**:
   - ✅ Green success message with workspace code (BUF-XXXX)
   - ✅ Workspace details displayed (name, code, creation time)

### **Step 5: Verify Firebase Storage**

1. **Open** [Firebase Console - Firestore](https://console.firebase.google.com/project/buffalo-projects-4ca32/firestore/data)
2. **Navigate** to `workspaces` collection
3. **Find** your workspace document
4. **Expected Result**:
   - ✅ Document exists with your workspace code
   - ✅ Contains projectName, ownerId (your UID), timestamps
   - ✅ bmcData initialized with empty canvas structure

---

## **Phase 3: Real-time Synchronization** ⚡

### **Step 6: Test Live Updates**

1. **Keep** test page open in browser
2. **Open** Firebase Console Firestore in another tab
3. **Edit** your workspace document directly in Firebase Console:
   - Change `projectName` to `Updated Project Name`
   - Click "Update"
4. **Switch back** to test page
5. **Expected Result**:
   - ✅ Workspace name updates automatically on page
   - ✅ No page refresh needed

### **Step 7: Test Client-side Updates**

1. **Refresh** test page to reset
2. **Create** another workspace with different name
3. **Expected Result**:
   - ✅ New workspace appears immediately
   - ✅ Previous workspace still accessible

---

## **Phase 4: Data Integrity & Security** 🔒

### **Step 8: Test User Isolation**

1. **Sign out** from current account
2. **Register** new user: `test2@buffalo.edu` / `testpassword123`
3. **Try** to create workspace
4. **Expected Result**:
   - ✅ New user can create workspaces
   - ✅ Cannot see workspaces from other users
   - ✅ Each user has isolated data

### **Step 9: Verify Security Rules**

1. **Open** browser developer tools (F12)
2. **Go** to Console tab
3. **Try** to access another user's data (should fail)
4. **Expected Result**:

- ✅ Security rules prevent unauthorized access
- ✅ No cross-user data leakage

---

## **Phase 5: Main Application Integration** 🌐

### **Step 10: Test Production Routes**

1. **Navigate** to `http://localhost:5174/` (main landing page)
2. **Click** "Start Project" or navigate to workspace creation
3. **Test** the main application flow with Firebase
4. **Expected Result**:
   - ✅ All main application features work with Firebase
   - ✅ No localStorage dependencies

### **Step 11: Test Migration Flow**

1. **Add** some fake localStorage data:
   ```javascript
   // In browser console:
   localStorage.setItem(
     "buffalo_workspaces",
     JSON.stringify([
       {
         code: "BUF-TEST",
         projectName: "Old Project",
         description: "Test migration",
         createdAt: new Date().toISOString(),
         lastModified: new Date().toISOString(),
         bmcData: { keyPartners: "Test data" },
       },
     ]),
   );
   ```
2. **Sign in** to Firebase account
3. **Check** if migration prompt appears
4. **Expected Result**:
   - ✅ Migration flow detects localStorage data
   - ✅ Offers to migrate to Firebase

---

## **Phase 6: Performance & Error Handling** ⚡

### **Step 12: Test Offline Behavior**

1. **Disconnect** internet/WiFi
2. **Try** to create workspace
3. **Reconnect** internet
4. **Expected Result**:
   - ✅ Graceful error handling when offline
   - ✅ Data syncs when connection restored

### **Step 13: Test Error Recovery**

1. **Enter** invalid data (empty forms, etc.)
2. **Try** rapid-fire workspace creation
3. **Expected Result**:
   - ✅ Proper error messages displayed
   - ✅ No crashes or data corruption

---

## **🎯 Success Criteria Summary**

**Authentication** ✅

- [x] User registration works
- [x] Sign in/out functions properly
- [x] Session persistence across page reloads

**Data Persistence** ✅

- [x] Workspaces save to Firestore
- [x] Data persists across sessions
- [x] Real-time updates function

**Security** ✅

- [x] Users can only access their own data
- [x] Firebase security rules enforced
- [x] No unauthorized data access

**Integration** ✅

- [x] Main application works with Firebase
- [x] Migration system functional
- [x] Error handling robust

---

## **🚨 Troubleshooting Common Issues**

**Issue**: "Permission denied" errors
**Solution**: Copy security rules from `FIREBASE_DEPLOYMENT_INSTRUCTIONS.md` to Firebase Console

**Issue**: Authentication not working
**Solution**: Verify Firebase config in `src/services/firebase.ts`

**Issue**: Data not saving
**Solution**: Check browser console for errors, verify Firestore rules

**Issue**: Real-time updates not working
**Solution**: Refresh page, check network connection

---

## **✅ Test Completion Checklist**

- [ ] User registration successful
- [ ] Sign in/out working
- [ ] Workspace creation saves to Firebase
- [ ] Real-time updates functional
- [ ] Security rules enforced
- [ ] Main application integrated

---

## ⚙️ Emulator-backed E2E (Optional)

Some end-to-end tests require Firebase emulators (Auth, Firestore, Storage).

1. Configure environment

```
cp .env.example .env.local
echo "NEXT_PUBLIC_FIREBASE_EMULATOR=1" >> .env.local
```

2. Start emulators (terminal A)

```
npm run emulators
```

3. Seed demo data (terminal B)

```
npm run seed:emulator
```

4. Run Playwright E2E

```
NEXT_PUBLIC_FIREBASE_EMULATOR=1 npm run test:e2e -- --project=chromium
```

This enables emulator-gated specs like `notifications-e2e.next.spec.ts` and `public-project.next.spec.ts`.

- [ ] Error handling robust
- [ ] Performance acceptable

**When all tests pass**: Your Firebase integration is production-ready! 🚀

---

**Next Step**: Deploy security rules to Firebase Console and launch to production users.
