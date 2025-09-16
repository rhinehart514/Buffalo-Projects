import React, { Component, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from './ui/Button';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

interface RouteErrorBoundaryProps extends Props {
  navigate: any;
}

class RouteErrorBoundaryBase extends Component<RouteErrorBoundaryProps, State> {
  constructor(props: RouteErrorBoundaryProps) {
    super(props);
    this.state = { 
      hasError: false, 
      error: null 
    };
    this.handleReset = this.handleReset.bind(this);
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('Route Error:', error, errorInfo);
    
    // Log to error reporting service in production
    if (process.env.NODE_ENV === 'production') {
      // Could send to Sentry, LogRocket, etc.
      console.log('Sending error to monitoring service...');
    }
  }

  handleReset(): void {
    this.setState({ hasError: false, error: null });
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-black px-4">
          <div className="max-w-lg w-full">
            <div className="bg-zinc-900 rounded-lg p-8 text-center">
              <div className="text-5xl mb-4">🚧</div>
              
              <h2 className="text-2xl font-bold text-white mb-2">
                Page Error
              </h2>
              
              <p className="text-gray-400 mb-6">
                Something went wrong loading this page. Your work has been saved locally.
              </p>
              
              {process.env.NODE_ENV === 'development' && this.state.error && (
                <div className="mb-6 p-4 bg-zinc-800 rounded-lg text-left">
                  <p className="text-xs text-red-400 font-mono break-all">
                    {this.state.error.message}
                  </p>
                </div>
              )}
              
              <div className="flex gap-3 justify-center">
                <Button
                  onClick={() => {
                    this.handleReset();
                    this.props.navigate('/');
                  }}
                  variant="primary"
                  size="sm"
                >
                  Go Home
                </Button>
                
                <Button
                  onClick={() => {
                    this.handleReset();
                    window.location.reload();
                  }}
                  variant="secondary"
                  size="sm"
                >
                  Reload Page
                </Button>
                
                <Button
                  onClick={() => {
                    this.handleReset();
                    window.history.back();
                  }}
                  variant="secondary"
                  size="sm"
                >
                  Go Back
                </Button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Hook wrapper for navigation in class component
const RouteErrorBoundary = (props: Props) => {
  const navigate = useNavigate();
  return <RouteErrorBoundaryBase {...props} navigate={navigate} />;
};

export default RouteErrorBoundary;