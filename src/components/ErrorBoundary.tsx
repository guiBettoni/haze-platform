import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Ocorreu um erro inesperado na aplicação.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('UI ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#EBE6D8] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#DFD8C5] border border-[#B8AB90] p-8">
            <p className="text-xs text-[#9E2A2B] font-medium mb-2">Erro de execução</p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#181A18] mb-3">
              Não foi possível carregar esta visão
            </h1>
            <p className="text-sm text-[#4A443C] mb-6 leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#181A18] text-[#EBE6D8] text-sm font-medium hover:bg-[#2C3A2B] transition-colors cursor-pointer"
            >
              Recarregar página
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
