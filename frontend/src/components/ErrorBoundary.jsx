import React, { Component } from 'react';
import { ShieldAlert, RefreshCw } from 'lucide-react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("🚨 React Crash intercepted by ErrorBoundary:", error, errorInfo);
  }

  handleReset = () => {
    // Clear potentially corrupted local state / session variables
    localStorage.removeItem('chatind_user');
    localStorage.removeItem('chatind_session_id');
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full flex items-center justify-center bg-radial from-slate-900 via-slate-950 to-black px-4 relative overflow-hidden font-sans text-slate-100">
          {/* Background neon glows */}
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-650/10 rounded-full blur-3xl -z-10 animate-pulse"></div>
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-indigo-650/10 rounded-full blur-3xl -z-10 animate-pulse delay-700"></div>

          <div className="w-full max-w-md bg-slate-900/60 backdrop-blur-xl border border-red-900/30 rounded-2xl p-8 shadow-2xl text-center z-10">
            <div className="w-16 h-16 bg-red-950/40 border border-red-500/30 rounded-2xl flex items-center justify-center shadow-lg shadow-red-500/5 mb-6 mx-auto">
              <ShieldAlert className="w-8 h-8 text-red-500" />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight bg-gradient-to-r from-red-400 to-pink-400 bg-clip-text text-transparent mb-3">
              App Encountered an Issue
            </h1>
            <p className="text-xs text-slate-400 leading-relaxed font-semibold mb-6">
              A runtime component error occurred. Don't worry, your connection was protected! Click below to reset your session and reload safely.
            </p>
            
            {this.state.error && (
              <pre className="text-[10px] bg-black/60 border border-slate-800 rounded-lg p-3 text-left overflow-x-auto text-red-300/80 mb-6 font-mono max-h-32">
                {this.state.error.toString()}
              </pre>
            )}

            <button
              onClick={this.handleReset}
              className="w-full bg-gradient-to-r from-red-600 to-pink-600 hover:from-red-500 hover:to-pink-500 text-white font-bold py-3 px-4 rounded-lg shadow-lg hover:shadow-red-500/25 active:translate-y-[1px] transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer text-sm"
            >
              <RefreshCw className="w-4 h-4" /> Reset Application Session
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
