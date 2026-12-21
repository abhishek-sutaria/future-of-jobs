import { Component, type ErrorInfo, type ReactNode } from 'react';
import { IconAlertTriangle } from './ui/Icons';
import { Z } from '../config/layers';
import { NotFoundStacked } from './kit/NotFound';

interface Props {
    children: ReactNode;
    fallback?: ReactNode;
}

interface State {
    hasError: boolean;
    error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
    public state: State = {
        hasError: false,
        error: null
    };

    public static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error('Uncaught error:', error, errorInfo);
    }

    public render() {
        if (this.state.hasError) {
            if (this.props.fallback) {
                return this.props.fallback;
            }

            // The kit's beUI Not Found block (revamp Step 5): same heading, line and button as before.
            return (
                <div className="fixed inset-0 bg-gray-950 flex items-center justify-center overflow-y-auto [--pad:1rem] safe-pad" style={{ zIndex: Z.errorBoundary }}>
                    <NotFoundStacked
                        className="max-w-md"
                        visual={<IconAlertTriangle size={48} className="text-exposure-high" />}
                        title="Something went wrong"
                        description="The application encountered an unexpected error. This has been logged automatically."
                        primary={{ label: 'Reload application', onClick: () => window.location.reload() }}
                    >
                        {import.meta.env.DEV && this.state.error && (
                            <div className="w-full bg-white/[0.03] border border-white/[0.06] rounded-lg p-4 mt-4 text-left overflow-auto max-h-32">
                                <code className="text-red-400 text-xs font-mono">
                                    {this.state.error.toString()}
                                </code>
                            </div>
                        )}
                    </NotFoundStacked>
                </div>
            );
        }

        return this.props.children;
    }
}
