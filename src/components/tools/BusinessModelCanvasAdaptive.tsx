import React from 'react';
import { CanvasState, Workspace } from '../../types';
import BusinessModelCanvas from './BusinessModelCanvas';
import BusinessModelCanvasMobile from './BusinessModelCanvasMobile';
import useMobileDetect from '../../hooks/useMobileDetect';

interface AdaptiveCanvasProps {
  projectCode: string;
  initialData?: CanvasState;
  onStateChange: (newState: CanvasState) => void;
  workspaceContext?: Workspace;
  className?: string;
}

/**
 * Adaptive Business Model Canvas that automatically switches between
 * desktop and mobile versions based on device detection.
 *
 * This component ensures students get the best experience regardless
 * of whether they're on their phone, tablet, or laptop.
 */
const BusinessModelCanvasAdaptive: React.FC<AdaptiveCanvasProps> = (props) => {
  const { isMobile, isTablet } = useMobileDetect();

  // Use mobile version for phones and tablets
  if (isMobile || isTablet) {
    return <BusinessModelCanvasMobile {...props} />;
  }

  // Use desktop version for larger screens
  return <BusinessModelCanvas {...props} />;
};

export default BusinessModelCanvasAdaptive;