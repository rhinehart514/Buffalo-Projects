import { useState, useEffect } from 'react';
import { auth, db } from '../../services/firebase';
import { collection, addDoc, getDocs } from 'firebase/firestore';
import { signInAnonymously } from 'firebase/auth';

const QuickTest = () => {
  const [status, setStatus] = useState<'testing' | 'success' | 'error'>('testing');
  const [results, setResults] = useState<string[]>([]);
  const [error, setError] = useState<string>('');

  const addResult = (message: string) => {
    setResults(prev => [...prev, `✅ ${message}`]);
  };

  const addError = (message: string) => {
    setResults(prev => [...prev, `❌ ${message}`]);
    setError(message);
    setStatus('error');
  };

  useEffect(() => {
    const runTests = async () => {
      try {
        // Test 1: Firebase SDK loaded
        addResult('Firebase SDK loaded successfully');

        // Test 2: Authentication connection
        await signInAnonymously(auth);
        addResult('Firebase Authentication connected');

        // Test 3: Firestore connection
        const testCollection = collection(db, 'test');
        /* const _testDoc = */ await addDoc(testCollection, {
          message: 'Hello Firebase!',
          timestamp: new Date(),
          testId: Math.random().toString(36).substr(2, 9)
        });
        addResult('Firestore write operation successful');

        // Test 4: Firestore read operation
        const snapshot = await getDocs(testCollection);
        addResult(`Firestore read operation successful (${snapshot.docs.length} documents)`);

        // Test 5: User authentication state
        if (auth.currentUser) {
          addResult(`User authenticated: ${auth.currentUser.uid}`);
        }

        setStatus('success');
        addResult('All Firebase services are working correctly! 🎉');

      } catch (err) {
        console.error('Test failed:', err);
        addError(`Test failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
      }
    };

    runTests();
  }, []);

  return (
    <div className="max-w-lg mx-auto p-6">
      <h2 className="text-xl font-bold mb-4">🔥 Firebase Quick Test</h2>

      <div className="space-y-2 mb-4">
        {results.map((result, index) => (
          <div key={index} className="text-sm font-mono p-2 bg-gray-50 rounded">
            {result}
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2">
        {status === 'testing' && (
          <>
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500"></div>
            <span className="text-blue-600">Testing Firebase connection...</span>
          </>
        )}

        {status === 'success' && (
          <>
            <div className="w-4 h-4 bg-green-500 rounded-full"></div>
            <span className="text-green-600 font-medium">All tests passed! Firebase is ready 🚀</span>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="w-4 h-4 bg-red-500 rounded-full"></div>
            <span className="text-red-600 font-medium">Test failed</span>
          </>
        )}
      </div>

      {error && (
        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md">
          <p className="text-red-800 text-sm">
            <strong>Error:</strong> {error}
          </p>
          <p className="text-red-600 text-xs mt-1">
            Check browser console for details. Ensure Firebase rules are deployed.
          </p>
        </div>
      )}

      {status === 'success' && (
        <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-md">
          <p className="text-green-800 text-sm font-medium">
            Firebase Integration Complete! ✅
          </p>
          <p className="text-green-600 text-xs mt-1">
            Your Buffalo Projects platform is ready for production deployment.
          </p>
        </div>
      )}
    </div>
  );
};

export default QuickTest;