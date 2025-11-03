/**
 * BuffaloHero - Hero section component for landing pages
 */
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { bodyStyles, headingStyles } from '@/styles/typography';

interface BuffaloHeroProps {
  title: string;
  subtitle?: string;
  description: string;
  primaryCTA?: {
    text: string;
    onClick: () => void;
  };
  secondaryCTA?: {
    text: string;
    onClick: () => void;
  };
  badge?: {
    icon?: ReactNode;
    text: string;
  };
  className?: string;
}

export const BuffaloHero = ({
  title,
  subtitle,
  description,
  primaryCTA,
  secondaryCTA,
  badge,
  className,
}: BuffaloHeroProps) => {
  return (
    <section
      className={cn(
        'relative pt-32 md:pt-40 pb-32 md:pb-40 px-6 overflow-hidden min-h-[85vh] flex items-center',
        className
      )}
    >
      {/* Background Elements */}
      <div className="absolute inset-0">
        <div className="absolute top-32 left-20 w-64 h-64 bg-gradient-to-br from-blue-500/20 to-cyan-500/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-32 right-20 w-80 h-80 bg-gradient-to-br from-orange-500/20 to-red-500/20 rounded-full blur-3xl animate-pulse" />
      </div>

      <div className="max-w-7xl mx-auto relative z-10">
        <div className="text-center max-w-5xl mx-auto">
          {/* Badge */}
          {badge && (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-orange-500/20 to-red-500/20 rounded-full border border-orange-500/50 mb-8 backdrop-blur-sm">
              {badge.icon}
              <span className="text-sm font-semibold text-orange-200 tracking-wide">
                {badge.text}
              </span>
            </div>
          )}

          {/* Headline */}
          <h1
            className={cn(
              headingStyles({ level: 'display', weight: 'bold', align: 'center' }),
              'mb-8'
            )}
          >
            {title}
            {subtitle && (
              <>
                <br />
                <span className="bg-gradient-to-r from-orange-400 via-red-500 to-purple-500 bg-clip-text text-transparent inline-block">
                  {subtitle}
                </span>
              </>
            )}
          </h1>

          {/* Description */}
          <p
            className={cn(
              bodyStyles({ variant: 'lead', align: 'center' }),
              'max-w-4xl mx-auto mb-12'
            )}
          >
            {description}
          </p>

          {/* CTAs */}
          {(primaryCTA || secondaryCTA) && (
            <div className="flex flex-col sm:flex-row justify-center items-center gap-4 max-w-lg mx-auto">
              {primaryCTA && (
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => { void primaryCTA.onClick(); }}
                  className="w-full sm:w-auto"
                >
                  {primaryCTA.text} →
                </Button>
              )}
              {secondaryCTA && (
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={() => { void secondaryCTA.onClick(); }}
                  className="w-full sm:w-auto"
                >
                  {secondaryCTA.text}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
