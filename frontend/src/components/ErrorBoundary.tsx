import { Component, type ErrorInfo, type ReactNode } from 'react';
import { reportClientError } from '../api/client';

export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[render]', error, info.componentStack);
    void reportClientError({ kind: 'render', message: error.message, stack: `${error.stack || ''}\n${info.componentStack || ''}` });
  }

  render() {
    if (this.state.failed) {
      return (
        <main className="min-h-screen flex items-center justify-center bg-stone-50 p-6" role="alert">
          <div className="max-w-md rounded border border-red-200 bg-white p-6 text-center">
            <h1 className="text-lg font-medium text-stone-900 mb-2">页面出现异常</h1>
            <p className="text-sm text-stone-600 mb-4">错误已记录，请刷新页面后重试。</p>
            <button className="rounded bg-stone-800 px-4 py-2 text-sm text-white" onClick={() => window.location.reload()}>
              刷新页面
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
