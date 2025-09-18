import { Workspace } from '../../types';
import { Card } from '../ui/Card';

interface ProgressMetricsProps {
  workspace: Workspace;
}

const ProgressMetrics = ({ workspace }: ProgressMetricsProps) => {
  // Calculate metrics
  const canvasFields = Object.values(workspace.bmcData || {});
  const filledFields = canvasFields.filter(field => field && field.trim().length > 0).length;
  const totalFields = Object.keys(workspace.bmcData || {}).length;
  const canvasCompletion = totalFields > 0 ? Math.round((filledFields / totalFields) * 100) : 0;

  const documentCount = (workspace.documents?.length || 0) + (workspace.contextNotes?.length || 0);
  const pivotCount = workspace.pivots?.length || 0;
  const journalCount = workspace.journal?.length || 0;
  const versionCount = workspace.versions?.length || 0;

  // Calculate overall progress (weighted average)
  const hasCanvas = canvasCompletion > 30;
  const hasDocs = documentCount > 0;
  const hasJournal = journalCount > 2;
  const hasPivots = pivotCount > 0;

  const progressPoints = [
    hasCanvas ? 25 : canvasCompletion * 0.25,
    hasDocs ? 25 : 0,
    hasJournal ? 25 : (journalCount / 3) * 25,
    hasPivots ? 25 : 0
  ];

  const overallProgress = Math.round(progressPoints.reduce((a, b) => a + b, 0));

  const metrics = [
    {
      label: 'Canvas Completion',
      value: `${canvasCompletion}%`,
      icon: '📊',
      color: canvasCompletion >= 70 ? 'text-green-400' : canvasCompletion >= 40 ? 'text-yellow-400' : 'text-gray-400',
      progress: canvasCompletion
    },
    {
      label: 'Documents',
      value: documentCount.toString(),
      icon: '📄',
      color: documentCount > 5 ? 'text-green-400' : documentCount > 0 ? 'text-yellow-400' : 'text-gray-400'
    },
    {
      label: 'Pivots',
      value: pivotCount.toString(),
      icon: '🔄',
      color: pivotCount > 0 ? 'text-blue-400' : 'text-gray-400'
    },
    {
      label: 'Journal Entries',
      value: journalCount.toString(),
      icon: '📖',
      color: journalCount > 5 ? 'text-green-400' : journalCount > 0 ? 'text-yellow-400' : 'text-gray-400'
    },
    {
      label: 'Versions',
      value: versionCount.toString(),
      icon: '📌',
      color: versionCount > 3 ? 'text-green-400' : versionCount > 0 ? 'text-yellow-400' : 'text-gray-400'
    },
    {
      label: 'Overall Progress',
      value: `${overallProgress}%`,
      icon: '🎯',
      color: overallProgress >= 75 ? 'text-green-400' : overallProgress >= 50 ? 'text-yellow-400' : 'text-gray-400',
      progress: overallProgress
    }
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
      {metrics.map((metric, index) => (
        <Card key={index} className="p-4 text-center">
          <div className="text-2xl mb-2">{metric.icon}</div>
          <div className={`text-2xl font-bold ${metric.color} mb-1`}>
            {metric.value}
          </div>
          <div className="text-xs text-gray-500">{metric.label}</div>
          {metric.progress !== undefined && (
            <div className="mt-2">
              <div className="w-full bg-zinc-800 rounded-full h-1">
                <div
                  className={`h-1 rounded-full transition-all ${
                    metric.progress >= 75 ? 'bg-green-400' :
                    metric.progress >= 50 ? 'bg-yellow-400' :
                    'bg-gray-400'
                  }`}
                  style={{ width: `${metric.progress}%` }}
                />
              </div>
            </div>
          )}
        </Card>
      ))}
    </div>
  );
};

export default ProgressMetrics;