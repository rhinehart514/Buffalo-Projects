import { format } from 'date-fns';
import { TrendingUp, TrendingDown, Zap, Calendar } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import type { Pivot as PivotType } from '@/types';

const magnitudeConfig: Record<
  PivotType['magnitude'],
  { badgeClass: string; nodeClass: string; icon: typeof TrendingUp; label: string }
> = {
  minor: {
    badgeClass: 'border-primary/40 bg-primary/15 text-primary-foreground',
    nodeClass: 'border-primary/50 bg-primary/20',
    icon: TrendingDown,
    label: 'Minor pivot',
  },
  major: {
    badgeClass: 'border-orange-500/40 bg-orange-500/20 text-orange-100',
    nodeClass: 'border-orange-500/60 bg-orange-500/25',
    icon: TrendingUp,
    label: 'Major pivot',
  },
  complete: {
    badgeClass: 'border-purple-500/40 bg-purple-500/20 text-purple-100',
    nodeClass: 'border-purple-500/60 bg-purple-500/25',
    icon: Zap,
    label: 'Complete pivot',
  },
};

export function PivotTimeline() {
  const { currentWorkspace } = useWorkspaceStore();
  const pivots = currentWorkspace?.pivots || [];
  const versions = currentWorkspace?.versions || [];

  const getVersionSnapshot = (versionId: string) => versions.find((version) => version.id === versionId);

  const formatFieldName = (field: string): string =>
    field
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, (str) => str.toUpperCase())
      .trim();

  if (pivots.length === 0) {
    return (
      <Card variant="light" className="border-white/10 bg-white/5">
        <CardContent className="py-16 text-center text-muted-foreground">
          <Zap className="mx-auto mb-4 h-12 w-12 text-primary" />
          <p className="font-display text-xl text-foreground">No pivots detected yet</p>
          <p className="mt-2 text-sm">
            As you make significant changes across the canvas, we’ll log your pivots and surface a story here.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      <div className="grid gap-4 md:grid-cols-3">
        <Card variant="light" className="border-white/10 bg-white/5">
          <CardContent className="flex items-center justify-between pt-6">
            <div>
              <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">Total pivots</p>
              <p className="mt-2 font-display text-3xl text-foreground">{pivots.length}</p>
            </div>
            <Zap className="h-8 w-8 text-primary" />
          </CardContent>
        </Card>

        <Card variant="light" className="border-white/10 bg-white/5">
          <CardContent className="flex items-center justify-between pt-6">
            <div>
              <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">Major pivots</p>
              <p className="mt-2 font-display text-3xl text-foreground">
                {pivots.filter((pivot) => pivot.magnitude === 'major' || pivot.magnitude === 'complete').length}
              </p>
            </div>
            <TrendingUp className="h-8 w-8 text-orange-400" />
          </CardContent>
        </Card>

        <Card variant="light" className="border-white/10 bg-white/5">
          <CardContent className="flex items-center justify-between pt-6">
            <div>
              <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">Latest pivot</p>
              <p className="mt-2 text-sm text-foreground">
                {pivots.length > 0 ? format(new Date(pivots[pivots.length - 1]?.date as string), 'MMM d, yyyy') : '—'}
              </p>
            </div>
              <Calendar className="h-8 w-8 text-primary" />
          </CardContent>
        </Card>
      </div>

      <section className="space-y-6">
        <h3 className="text-lg font-semibold text-foreground">Pivot history</h3>
        <div className="relative border-l border-white/15 pl-10">
          <div className="space-y-6">
            {pivots.map((pivot) => {
              const config = magnitudeConfig[pivot.magnitude];
              const Icon = config.icon;
              const fromVersion = getVersionSnapshot(pivot.fromVersion);
              const toVersion = getVersionSnapshot(pivot.toVersion);

              return (
                <div key={pivot.id} className="relative">
                  <span className={`absolute -left-2 top-4 h-4 w-4 rounded-full ${config.nodeClass}`} />

                  <Card variant="light" className="border-white/10 bg-white/5 transition hover:border-white/20">
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <Icon className="h-5 w-5 text-primary" />
                            <CardTitle className="text-base text-foreground">{config.label}</CardTitle>
                          </div>
                          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
                            {format(new Date(pivot.date), 'MMMM d, yyyy h:mm a')}
                          </p>
                        </div>
                        <Badge variant="outline" className={config.badgeClass}>
                          {pivot.fields.length} {pivot.fields.length === 1 ? 'field' : 'fields'}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-5 text-sm text-muted-foreground">
                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-1">
                          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">From</p>
                          <p className="font-medium text-foreground">{fromVersion?.snapshot || 'Unknown version'}</p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">To</p>
                          <p className="font-medium text-foreground">{toVersion?.snapshot || 'Unknown version'}</p>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Fields changed</p>
                        <div className="flex flex-wrap gap-2">
                          {pivot.fields.map((field) => (
                            <Badge key={field} variant="secondary" className="rounded-full bg-white/10 text-xs text-muted-foreground">
                              {formatFieldName(field)}
                            </Badge>
                          ))}
                        </div>
                      </div>

                      {pivot.userNotes && (
                        <div className="space-y-2 border-t border-white/10 pt-2">
                          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Notes</p>
                          <p className="text-sm text-foreground">{pivot.userNotes}</p>
                        </div>
                      )}

                      {pivot.aiAnalysis && (
                        <div className="space-y-2 border-t border-white/10 pt-2">
                          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">AI analysis</p>
                          <p className="text-sm text-foreground">{pivot.aiAnalysis}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              );
            })}
          </div>

          <div className="relative mt-10">
            <span className="absolute -left-2 top-1 h-4 w-4 rounded-full border border-emerald-400 bg-emerald-500/20" />
            <div className="pl-6 text-xs uppercase tracking-[0.24em] text-muted-foreground">
              <p className="font-medium text-foreground">Project started</p>
              <p className="mt-1 normal-case">
                {currentWorkspace?.createdAt && format(new Date(currentWorkspace.createdAt), 'MMMM d, yyyy')}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
