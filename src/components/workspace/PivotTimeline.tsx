import React from 'react';
import { format } from 'date-fns';
import type { Workspace } from '../../types/index';

interface PivotTimelineProps {
  workspace: Workspace;
}

const FIELD_LABELS: Record<string, string> = {
  keyPartners: 'Key Partners',
  keyActivities: 'Key Activities',
  valuePropositions: 'Value Propositions',
  customerRelationships: 'Customer Relationships',
  customerSegments: 'Customer Segments',
  keyResources: 'Key Resources',
  channels: 'Channels',
  costStructure: 'Cost Structure',
  revenueStreams: 'Revenue Streams',
  projectDescription: 'Project Description',
};

export const PivotTimeline: React.FC<PivotTimelineProps> = ({ workspace }) => {
  const getMagnitudeColor = (magnitude: string) => {
    switch (magnitude) {
      case 'minor':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'major':
        return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'complete':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getMagnitudeIcon = (magnitude: string) => {
    switch (magnitude) {
      case 'minor':
        return '🔄';
      case 'major':
        return '🔀';
      case 'complete':
        return '🎯';
      default:
        return '📍';
    }
  };

  if (workspace.pivots.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-6">Pivot History</h2>
        
        <div className="text-center py-12 text-gray-500">
          <div className="text-4xl mb-4">🧭</div>
          <p className="mb-2">No pivots detected yet</p>
          <p className="text-sm">As you make significant changes to your business model, they'll appear here</p>
        </div>

        <div className="mt-8 p-4 bg-blue-50 rounded-lg border border-blue-200">
          <h3 className="font-semibold text-blue-800 mb-2">What triggers a pivot?</h3>
          <ul className="text-sm text-blue-700 space-y-1">
            <li>• <span className="font-medium">Minor:</span> 1-2 canvas sections change</li>
            <li>• <span className="font-medium">Major:</span> 3+ sections or value proposition changes</li>
            <li>• <span className="font-medium">Complete:</span> 5+ sections change significantly</li>
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">
        Pivot History
        <span className="ml-3 text-sm font-normal text-gray-500">
          {workspace.pivots.length} pivot{workspace.pivots.length !== 1 ? 's' : ''} detected
        </span>
      </h2>

      {/* Timeline */}
      <div className="relative">
        {/* Vertical line */}
        <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-gray-300"></div>

        {/* Pivot events */}
        <div className="space-y-8">
          {workspace.pivots
            .slice()
            .reverse()
            .map((pivot, index) => {
              const fromVersion = workspace.versions.find(v => v.id === pivot.fromVersion);
              const toVersion = workspace.versions.find(v => v.id === pivot.toVersion);

              return (
                <div key={pivot.id} className="relative flex items-start">
                  {/* Timeline dot */}
                  <div className="absolute left-6 w-4 h-4 bg-white border-2 border-gray-400 rounded-full"></div>
                  
                  {/* Content */}
                  <div className="ml-16 flex-1">
                    <div className={`inline-block px-3 py-1 rounded-full text-xs font-medium mb-2 border ${getMagnitudeColor(pivot.magnitude)}`}>
                      {getMagnitudeIcon(pivot.magnitude)} {pivot.magnitude.toUpperCase()} PIVOT
                    </div>
                    
                    <div className="text-sm text-gray-500 mb-2">
                      {format(new Date(pivot.date), 'MMM d, yyyy • h:mm a')}
                    </div>

                    <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                      <h4 className="font-semibold text-gray-800 mb-2">What changed:</h4>
                      <ul className="text-sm text-gray-700 space-y-1">
                        {pivot.fields.map(field => (
                          <li key={field} className="flex items-center">
                            <span className="text-blue-500 mr-2">•</span>
                            {FIELD_LABELS[field] || field}
                          </li>
                        ))}
                      </ul>

                      {pivot.userNotes && (
                        <div className="mt-3 pt-3 border-t border-gray-200">
                          <p className="text-sm text-gray-600 italic">"{pivot.userNotes}"</p>
                        </div>
                      )}

                      {fromVersion?.snapshot && toVersion?.snapshot && (
                        <div className="mt-3 pt-3 border-t border-gray-200">
                          <p className="text-xs text-gray-500">
                            From: "{fromVersion.snapshot}" → To: "{toVersion.snapshot}"
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

          {/* Start marker */}
          <div className="relative flex items-start">
            <div className="absolute left-6 w-4 h-4 bg-green-500 rounded-full"></div>
            <div className="ml-16">
              <div className="text-sm text-gray-500">
                {format(new Date(workspace.createdAt), 'MMM d, yyyy')}
              </div>
              <div className="text-sm font-medium text-gray-700">
                Project started
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Insights */}
      {workspace.pivots.length > 2 && (
        <div className="mt-8 p-4 bg-green-50 rounded-lg border border-green-200">
          <h3 className="font-semibold text-green-800 mb-2">🎯 Pivot Insights</h3>
          <p className="text-sm text-green-700">
            You've pivoted {workspace.pivots.length} times. This shows healthy iteration and learning!
            {workspace.pivots.filter(p => p.magnitude === 'major' || p.magnitude === 'complete').length > 0 &&
              ` You've made ${workspace.pivots.filter(p => p.magnitude === 'major' || p.magnitude === 'complete').length} significant strategic changes.`}
          </p>
        </div>
      )}
    </div>
  );
};