import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected rendering error.' };
  }

  componentDidCatch(error: Error) {
    console.error('A-SHOP INDIA ERP ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#121314] text-[#F2F4F6] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#17191B] border border-[#E0181B]/45 p-7 text-center shadow-2xl">
            <div className="h-12 w-12 rounded-xl bg-[#E0181B]/16 border border-[#E0181B]/40 flex items-center justify-center text-[#FF5A5D] mx-auto mb-4">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="font-display text-lg font-bold">Something went wrong</h1>
            <p className="text-xs text-[#9AA4B0] mt-2 leading-relaxed">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center gap-2 px-4 h-10 rounded-lg bg-[#2FB463] text-white text-sm font-semibold hover:bg-[#38C971] transition-colors"
            >
              <RotateCcw className="h-4 w-4" />
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
