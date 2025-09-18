import { Workspace } from '../../types';
// import { Pivot, Version, JournalEntry } from '../../types';
import { Card } from '../ui/Card';
import { motion } from 'framer-motion';

interface JourneyTimelineProps {
  workspace: Workspace;
}

interface TimelineEvent {
  id: string;
  type: 'pivot' | 'version' | 'journal' | 'created';
  date: string;
  title: string;
  description: string;
  icon: string;
  color: string;
}

const JourneyTimeline = ({ workspace }: JourneyTimelineProps) => {
  // Combine all timeline events
  const events: TimelineEvent[] = [];

  // Add creation event
  events.push({
    id: 'created',
    type: 'created',
    date: workspace.createdAt,
    title: 'Project Started',
    description: `Created "${workspace.projectName}"`,
    icon: '🚀',
    color: 'bg-green-500'
  });

  // Add pivots
  workspace.pivots?.forEach(pivot => {
    const magnitude = pivot.magnitude === 'complete' ? 'Complete Pivot' :
                     pivot.magnitude === 'major' ? 'Major Pivot' :
                     'Minor Adjustment';
    events.push({
      id: pivot.id,
      type: 'pivot',
      date: pivot.date,
      title: magnitude,
      description: pivot.userNotes || `Changed ${pivot.fields.length} canvas field(s)`,
      icon: '🔄',
      color: pivot.magnitude === 'complete' ? 'bg-red-500' :
             pivot.magnitude === 'major' ? 'bg-orange-500' :
             'bg-yellow-500'
    });
  });

  // Add versions
  workspace.versions?.forEach(version => {
    events.push({
      id: version.id,
      type: 'version',
      date: version.timestamp,
      title: 'Version Saved',
      description: version.snapshot || 'Canvas snapshot created',
      icon: '📌',
      color: 'bg-blue-500'
    });
  });

  // Add recent journal entries (last 5)
  workspace.journal?.slice(-5).forEach(entry => {
    events.push({
      id: entry.id,
      type: 'journal',
      date: entry.timestamp,
      title: 'Journal Entry',
      description: entry.content.substring(0, 100) + (entry.content.length > 100 ? '...' : ''),
      icon: '📖',
      color: 'bg-purple-500'
    });
  });

  // Sort events by date (newest first)
  events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Group events by month
  const groupedEvents: { [key: string]: TimelineEvent[] } = {};
  events.forEach(event => {
    const date = new Date(event.date);
    const monthName = date.toLocaleString('default', { month: 'long', year: 'numeric' });

    if (!groupedEvents[monthName]) {
      groupedEvents[monthName] = [];
    }
    groupedEvents[monthName].push(event);
  });

  if (events.length === 0) {
    return (
      <Card className="p-8 text-center">
        <div className="text-4xl mb-4">📅</div>
        <h3 className="text-lg font-semibold text-white mb-2">No Journey Yet</h3>
        <p className="text-gray-400">
          Start working on your project to build your journey timeline
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      {Object.entries(groupedEvents).map(([month, monthEvents], monthIndex) => (
        <motion.div
          key={month}
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: monthIndex * 0.1 }}
        >
          <h3 className="text-lg font-semibold text-gray-300 mb-4">{month}</h3>
          <div className="space-y-4 relative">
            {/* Timeline line */}
            <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-zinc-800" />

            {monthEvents.map((event, index) => (
              <motion.div
                key={event.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="flex gap-4 relative"
              >
                {/* Timeline dot */}
                <div className={`absolute left-7 w-3 h-3 rounded-full ${event.color} ring-4 ring-black z-10`} />

                {/* Icon */}
                <div className="w-14 text-center">
                  <span className="text-2xl">{event.icon}</span>
                </div>

                {/* Content */}
                <Card className="flex-1 p-4">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-medium text-white">{event.title}</h4>
                    <span className="text-xs text-gray-500">
                      {new Date(event.date).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-sm text-gray-400">{event.description}</p>

                  {/* Special badges */}
                  {event.type === 'pivot' && (
                    <div className="mt-2">
                      <span className={`inline-block px-2 py-1 text-xs rounded-full ${
                        event.title.includes('Complete') ? 'bg-red-500/20 text-red-400' :
                        event.title.includes('Major') ? 'bg-orange-500/20 text-orange-400' :
                        'bg-yellow-500/20 text-yellow-400'
                      }`}>
                        Strategic Change
                      </span>
                    </div>
                  )}
                </Card>
              </motion.div>
            ))}
          </div>
        </motion.div>
      ))}

      {/* Summary Stats */}
      <Card className="p-6 mt-8">
        <h3 className="text-lg font-semibold text-white mb-4">Journey Summary</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
          <div>
            <div className="text-2xl font-bold text-blue-400">
              {Math.floor((new Date().getTime() - new Date(workspace.createdAt).getTime()) / (1000 * 60 * 60 * 24))}
            </div>
            <div className="text-xs text-gray-500">Days Active</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-yellow-400">
              {workspace.pivots?.length || 0}
            </div>
            <div className="text-xs text-gray-500">Pivots</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-purple-400">
              {workspace.versions?.length || 0}
            </div>
            <div className="text-xs text-gray-500">Versions</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-green-400">
              {workspace.journal?.length || 0}
            </div>
            <div className="text-xs text-gray-500">Journal Entries</div>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default JourneyTimeline;