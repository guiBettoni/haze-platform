import { LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { initializeBaseFoundation } from '../services/catalogService';
import type { AdminTab, CatalogSnapshot } from '../types/domain';
import { BrandsPanel, CategoriesPanel, ProductsPanel, VariantsPanel } from './admin/AdminCatalogPanels';
import { DataSourcesPanel, EvidencesPanel, OffersPanel, StoresPanel } from './admin/AdminMarketPanels';

interface AdminPageProps {
  catalog: CatalogSnapshot;
  initialTab?: AdminTab;
  onRefresh: () => Promise<void>;
}

const TABS: Array<{ key: AdminTab; label: string }> = [
  { key: 'brands', label: 'Marcas' },
  { key: 'categories', label: 'Categorias' },
  { key: 'products', label: 'Produtos' },
  { key: 'variants', label: 'Variantes' },
  { key: 'stores', label: 'Lojas' },
  { key: 'sources', label: 'Fontes' },
  { key: 'offers', label: 'Ofertas' },
  { key: 'evidences', label: 'Evidências' },
];

export function AdminPage({ catalog, initialTab = 'brands', onRefresh }: AdminPageProps) {
  const { user, authReady, isAdmin, signInWithGoogle, signOut } = useAuth();
  const [tab, setTab] = useState<AdminTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const [feedback, setFeedback] = useState<{ msg: string; isError: boolean } | null>(null);
  const [initializing, setInitializing] = useState(false);

  const showFeedback = (msg: string, isError = false) => {
    setFeedback({ msg, isError });
  };

  const handleInitFoundation = async () => {
    setInitializing(true);
    try {
      await initializeBaseFoundation();
      await onRefresh();
      showFeedback('Estrutura inicial criada: marcas Lost e MCD, categorias base e conector manual auditado. Nenhum produto ou oferta fictícia foi adicionado.');
    } catch (err) {
      showFeedback(err instanceof Error ? err.message : 'Erro ao inicializar base.', true);
    } finally {
      setInitializing(false);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-20 text-sm text-[#4A443C]">
        Verificando sessão...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-lg bg-[#DFD8C5] border border-[#B8AB90] p-8">
          <p className="text-xs font-medium text-[#2C3A2B] mb-2">Área restrita</p>
          <h1 className="font-display text-4xl font-bold uppercase tracking-tight text-[#1D221C] mb-3">
            Administração do catálogo
          </h1>
          <p className="text-sm text-[#4A443C] leading-relaxed mb-6">
            O gerenciamento de marcas, categorias, produtos, variantes, lojas, ofertas, fontes de
            dados e evidências é protegido por autenticação verificada.
          </p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="h-11 px-6 bg-[#1D221C] text-[#EBE6D8] text-sm font-semibold hover:bg-[#2C3A2B] transition-colors cursor-pointer"
          >
            Entrar com Google
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-lg bg-[#DFD8C5] border border-[#B8AB90] p-8">
          <h1 className="font-display text-3xl font-bold uppercase text-[#1D221C] mb-2">
            Acesso administrativo necessário
          </h1>
          <p className="text-sm text-[#4A443C] leading-relaxed mb-6">
            Sua conta (<span className="font-mono text-[#1D221C]">{user.email}</span>) está
            autenticada, mas não possui permissão de administrador para editar o catálogo.
          </p>
          <button
            type="button"
            onClick={() => void signOut()}
            className="h-10 px-5 border border-[#1D221C] text-xs font-semibold text-[#1D221C] hover:bg-[#DFD8C5] cursor-pointer"
          >
            Sair da conta
          </button>
        </div>
      </div>
    );
  }

  const showSetupPrompt = catalog.brands.length === 0 || catalog.categories.length === 0 || catalog.dataSources.length === 0;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#B8AB90] mb-6">
        <div>
          <p className="text-xs text-[#2C3A2B] font-medium inline-flex items-center gap-1.5 mb-1">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Sessão administrativa verificada
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase tracking-tight text-[#1D221C]">
            Painel administrativo
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void onRefresh()}
            className="h-10 px-4 border border-[#B8AB90] bg-[#DFD8C5] hover:border-[#1D221C] text-xs font-semibold text-[#1D221C] inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Atualizar
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            className="h-10 px-4 border border-[#B8AB90] bg-[#DFD8C5] hover:border-[#1D221C] text-xs font-semibold text-[#1D221C] inline-flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair
          </button>
        </div>
      </div>

      {showSetupPrompt && (
        <div className="mb-6 bg-[#DFD8C5]/70 border border-[#B8AB90] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#1D221C]">
              Inicializar marcas base (Lost e MCD)
            </p>
            <p className="text-xs text-[#4A443C] mt-1 max-w-xl">
              Cadastra apenas as marcas iniciais Lost e MCD, categorias padrão de surfwear e a fonte
              “Cadastro Manual Auditado”. Nenhum produto, preço ou loja fictícia é criado.
            </p>
          </div>
          <button
            type="button"
            disabled={initializing}
            onClick={handleInitFoundation}
            className="h-10 px-5 bg-[#2C3A2B] text-white text-xs font-semibold hover:bg-[#626B43] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {initializing ? 'Inicializando...' : 'Inicializar base Lost e MCD'}
          </button>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`mb-6 px-4 py-3 border text-sm flex items-center justify-between gap-4 ${
            feedback.isError
              ? 'bg-[#9E2A2B]/[0.06] border-[#9E2A2B]/40 text-[#9E2A2B]'
              : 'bg-[#2C3A2B]/[0.06] border-[#2C3A2B]/40 text-[#2C3A2B]'
          }`}
        >
          <span>{feedback.msg}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold underline cursor-pointer shrink-0"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Single-line scrollable tab bar */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar border-b border-[#B8AB90] mb-8">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              setTab(t.key);
              setFeedback(null);
            }}
            className={`px-4 py-3 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
              tab === t.key
                ? 'border-[#1D221C] text-[#1D221C]'
                : 'border-transparent text-[#4A443C] hover:text-[#1D221C]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'brands' && <BrandsPanel catalog={catalog} onRefresh={onRefresh} onFeedback={showFeedback} />}
      {tab === 'categories' && <CategoriesPanel catalog={catalog} onRefresh={onRefresh} onFeedback={showFeedback} />}
      {tab === 'products' && <ProductsPanel catalog={catalog} onRefresh={onRefresh} onFeedback={showFeedback} />}
      {tab === 'variants' && <VariantsPanel catalog={catalog} onRefresh={onRefresh} onFeedback={showFeedback} />}
      {tab === 'stores' && <StoresPanel catalog={catalog} onRefresh={onRefresh} onFeedback={showFeedback} />}
      {tab === 'sources' && <DataSourcesPanel catalog={catalog} onRefresh={onRefresh} onFeedback={showFeedback} />}
      {tab === 'offers' && <OffersPanel catalog={catalog} onRefresh={onRefresh} onFeedback={showFeedback} />}
      {tab === 'evidences' && <EvidencesPanel catalog={catalog} onRefresh={onRefresh} onFeedback={showFeedback} />}
    </div>
  );
}
