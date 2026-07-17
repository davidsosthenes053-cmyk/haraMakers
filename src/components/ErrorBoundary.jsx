import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error("App error:", error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6" style={{ backgroundColor: "var(--page-bg)" }}>
          <div className="max-w-sm w-full text-center bg-white rounded-2xl border border-gray-100 shadow-sm p-8">
            <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-red-50 flex items-center justify-center text-red-500 text-2xl">!</div>
            <h1 className="text-lg font-semibold text-ink mb-2">Something went wrong</h1>
            <p className="text-sm text-ink-soft mb-6">An unexpected error occurred. Please try again — your data is safe.</p>
            <button onClick={this.handleReset} className="px-4 py-2 rounded-lg bg-brand text-white text-sm font-medium hover:opacity-90 transition">
              Reload the app
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}