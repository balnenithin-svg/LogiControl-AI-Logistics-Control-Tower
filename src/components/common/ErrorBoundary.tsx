import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
  moduleName?: string;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error(`[ErrorBoundary] Caught error in ${this.props.moduleName || 'component'}:`, error, errorInfo);
    this.setState({ error, errorInfo });
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="p-6 bg-rose-50/80 border border-rose-200 rounded-xl shadow-xs my-4 max-w-2xl mx-auto text-slate-800">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-rose-100 text-rose-600 rounded-lg shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-2 flex-1">
              <h3 className="text-sm font-bold text-rose-900">
                An error occurred in the &lt;{this.props.moduleName || 'Module'}&gt; component.
              </h3>
              <p className="text-xs text-rose-700 leading-relaxed">
                The application intercepted a runtime exception to prevent a complete app freeze or white screen.
              </p>
              {this.state.error && (
                <div className="bg-white/80 p-2.5 rounded border border-rose-200/80 font-mono text-[11px] text-rose-800 overflow-x-auto">
                  {this.state.error.message || this.state.error.toString()}
                </div>
              )}
              <div className="pt-2 flex items-center gap-3">
                <button
                  onClick={this.handleReset}
                  className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium rounded-lg shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reload Component</span>
                </button>
                <button
                  onClick={() => window.location.reload()}
                  className="px-3 py-1.5 bg-white hover:bg-rose-100/50 text-rose-700 border border-rose-200 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                >
                  Reload Page
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
