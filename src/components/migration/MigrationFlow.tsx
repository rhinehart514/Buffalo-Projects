import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuthStore } from '../../stores/authStore';
import { migrationService, MigrationResult } from '../../services/migrationService';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface MigrationFlowProps {
  onComplete: () => void;
  onSkip: () => void;
}

const MigrationFlow: React.FC<MigrationFlowProps> = ({ onComplete, onSkip }) => {
  const { migrationStatus, startMigration, completeMigration, migrationError } = useAuthStore();
  const [_migrationResult] = useState<MigrationResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [localData, setLocalData] = useState<any>(null);

  useEffect(() => {
    // Get localStorage data for preview
    const data = migrationService.getLocalStorageData();
    setLocalData(data);
  }, []);

  const handleStartMigration = async () => {
    setIsProcessing(true);
    try {
      await startMigration();
      // Migration result will be reflected in migrationStatus
    } catch (error) {
      console.error('Migration failed:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleComplete = () => {
    completeMigration();
    onComplete();
  };

  const handleSkip = () => {
    completeMigration();
    onSkip();
  };

  if (!localData || localData.workspaces.length === 0) {
    return (
      <Card className="max-w-md mx-auto p-6">
        <div className="text-center">
          <h3 className="text-lg font-medium mb-2">Welcome to Buffalo Projects!</h3>
          <p className="text-gray-600 mb-4">
            No existing projects found. You're all set to start building!
          </p>
          <Button onClick={onComplete}>
            Continue
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <AnimatePresence mode="wait">
        {migrationStatus === 'pending' && (
          <motion.div
            key="preview"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <Card className="p-6">
              <div className="text-center mb-6">
                <h2 className="text-2xl font-semibold mb-2">
                  Migrate Your Projects
                </h2>
                <p className="text-gray-600">
                  We found {localData.workspaces.length} project{localData.workspaces.length === 1 ? '' : 's'} stored locally.
                  Let's move them to your account for better security and sync.
                </p>
              </div>

              <div className="bg-gray-50 rounded-lg p-4 mb-6">
                <h3 className="font-medium mb-3">Projects to migrate:</h3>
                <div className="space-y-2">
                  {localData.workspaces.slice(0, 5).map((workspace: any) => (
                    <div key={workspace.code} className="flex items-center justify-between py-2 px-3 bg-white rounded border">
                      <div>
                        <span className="font-mono text-sm text-blue-600">{workspace.code}</span>
                        <span className="ml-2 text-gray-700">{workspace.projectName}</span>
                      </div>
                      <span className="text-xs text-gray-500">
                        {new Date(workspace.lastModified).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                  {localData.workspaces.length > 5 && (
                    <div className="text-sm text-gray-500 text-center py-2">
                      ...and {localData.workspaces.length - 5} more
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-3 justify-center">
                <Button
                  variant="outline"
                  onClick={handleSkip}
                  disabled={isProcessing}
                >
                  Skip for now
                </Button>
                <Button
                  onClick={handleStartMigration}
                  disabled={isProcessing}
                  className="min-w-[120px]"
                >
                  {isProcessing ? 'Migrating...' : 'Migrate Projects'}
                </Button>
              </div>

              <p className="text-xs text-gray-500 text-center mt-4">
                Your local data will be safely backed up during this process
              </p>
            </Card>
          </motion.div>
        )}

        {migrationStatus === 'in_progress' && (
          <motion.div
            key="processing"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <Card className="p-8">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
                <h3 className="text-lg font-medium mb-2">Migrating your projects...</h3>
                <p className="text-gray-600">
                  This may take a moment. Please don&apos;t close this window.
                </p>
              </div>
            </Card>
          </motion.div>
        )}

        {migrationStatus === 'completed' && _migrationResult && (
          <motion.div
            key="success"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Card className="p-6">
              <div className="text-center">
                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h3 className="text-lg font-medium mb-2">Migration Complete!</h3>
                <p className="text-gray-600 mb-4">
                  Successfully migrated {_migrationResult.migratedWorkspaces} project{_migrationResult.migratedWorkspaces === 1 ? '' : 's'} to your account.
                </p>

                {_migrationResult.errors.length > 0 && (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
                    <p className="text-sm text-yellow-800 font-medium mb-1">Some issues occurred:</p>
                    <ul className="text-xs text-yellow-700 space-y-1">
                      {_migrationResult.errors.slice(0, 3).map((error: any, index: any) => (
                        <li key={index}>• {error}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <Button onClick={handleComplete} className="w-full">
                  Continue to Dashboard
                </Button>
              </div>
            </Card>
          </motion.div>
        )}

        {migrationStatus === 'error' && (
          <motion.div
            key="error"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Card className="p-6">
              <div className="text-center">
                <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </div>
                <h3 className="text-lg font-medium mb-2">Migration Failed</h3>
                <p className="text-gray-600 mb-4">
                  {migrationError || 'Something went wrong during migration.'}
                </p>

                <div className="flex gap-3 justify-center">
                  <Button
                    variant="outline"
                    onClick={handleSkip}
                  >
                    Continue without migrating
                  </Button>
                  <Button
                    onClick={handleStartMigration}
                    disabled={isProcessing}
                  >
                    Try again
                  </Button>
                </div>

                <p className="text-xs text-gray-500 text-center mt-4">
                  Your local data is safe and hasn&apos;t been modified
                </p>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default MigrationFlow;