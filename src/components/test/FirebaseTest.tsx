import { useState } from 'react';
import { useAuthStore } from '../../stores/authStore';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import QuickTest from './QuickTest';

const FirebaseTest = () => {
  const { user, isAuthenticated, signIn, signUp, signOut, error: authError } = useAuthStore();
  const { createWorkspace, workspace, error: workspaceError } = useWorkspaceStore();

  const [email, setEmail] = useState('test@buffalo.edu');
  const [password, setPassword] = useState('testpassword');
  const [projectName, setProjectName] = useState('Test Project');

  const handleSignUp = async () => {
    try {
      await signUp(email, password, {
        firstName: 'Test',
        lastName: 'User',
        buffaloConnection: 'University at Buffalo',
        entrepreneurshipExperience: 'student'
      });
    } catch (error) {
      console.error('Sign up failed:', error);
    }
  };

  const handleSignIn = async () => {
    try {
      await signIn(email, password);
    } catch (error) {
      console.error('Sign in failed:', error);
    }
  };

  const handleCreateWorkspace = async () => {
    try {
      await createWorkspace({
        projectName,
        description: 'Test workspace for Firebase integration',
        category: 'tech'
      });
    } catch (error) {
      console.error('Workspace creation failed:', error);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-bold mb-6">Firebase Integration Test</h1>

      {/* Quick Test */}
      <QuickTest />

      {/* Authentication Test */}
      <Card className="p-6">
        <h2 className="text-lg font-semibold mb-4">Authentication Test</h2>

        {!isAuthenticated ? (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleSignIn}>Sign In</Button>
              <Button onClick={handleSignUp} variant="outline">Sign Up</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-green-50 p-4 rounded-md">
              <p className="text-green-800">
                ✅ Authenticated as: {user?.email}
              </p>
              <p className="text-sm text-green-600">
                User ID: {user?.uid}
              </p>
            </div>
            <Button onClick={signOut} variant="outline">Sign Out</Button>
          </div>
        )}

        {authError && (
          <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-md">
            <p className="text-red-800">Error: {authError}</p>
          </div>
        )}
      </Card>

      {/* Workspace Test */}
      <Card className="p-6">
        <h2 className="text-lg font-semibold mb-4">Workspace Test</h2>

        {isAuthenticated ? (
          <div className="space-y-4">
            {!workspace ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Project Name</label>
                  <input
                    type="text"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  />
                </div>
                <Button onClick={handleCreateWorkspace}>Create Test Workspace</Button>
              </div>
            ) : (
              <div className="bg-green-50 p-4 rounded-md">
                <p className="text-green-800">
                  ✅ Workspace created: {workspace.projectName}
                </p>
                <p className="text-sm text-green-600">
                  Code: {workspace.code}
                </p>
                <p className="text-sm text-green-600">
                  Created: {new Date(workspace.createdAt).toLocaleString()}
                </p>
              </div>
            )}

            {workspaceError && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-md">
                <p className="text-red-800">Error: {workspaceError}</p>
              </div>
            )}
          </div>
        ) : (
          <p className="text-gray-500">Please authenticate first to test workspace creation.</p>
        )}
      </Card>

      {/* Connection Status */}
      <Card className="p-6">
        <h2 className="text-lg font-semibold mb-4">Firebase Connection Status</h2>
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 bg-green-500 rounded-full"></span>
            <span>Firebase SDK Loaded</span>
          </div>
          <div className="flex items-center gap-2">
            <span className={`w-3 h-3 rounded-full ${isAuthenticated ? 'bg-green-500' : 'bg-gray-300'}`}></span>
            <span>Authentication: {isAuthenticated ? 'Connected' : 'Disconnected'}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className={`w-3 h-3 rounded-full ${workspace ? 'bg-green-500' : 'bg-gray-300'}`}></span>
            <span>Firestore: {workspace ? 'Working' : 'Not tested'}</span>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default FirebaseTest;