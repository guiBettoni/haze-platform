import { Bell, Check, ChevronRight, Trash2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { formatBRLValue } from '../lib/catalogAdapter';
import {
  formatBrandDisplay,
  formatProductDisplayTitle,
  getProductTaxonomy,
  isMeaningfulDescription,
  sortSizes,
} from '../lib/taxonomy';
import {
  DEPARTMENT_LABELS,
  SUBCATEGORY_LABELS,
  type Department,
  type Product,
  type Subcategory,
} from '../types';
import { PriceHistoryChart } from './PriceHistoryChart';

interface CompareDrawerProps {
  product: Product | null;
  selectedSizes?: string[];
  onClose: () => void;
  onNavigateCategory?: (department: Department, subcategory?: Subcategory | null) => void;
}

const ALERTS_STORAGE_KEY = 'haze_price_alerts';

function readAlerts(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(ALERTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function saveAlerts(alerts: Record<string, number>) {
  try {
    window.localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(alerts));
  } catch {
    // ignore storage errors
  }
}

export function CompareDrawer({
  product,
  selectedSizes = [],
  onClose,
  onNavigateCategory,
}: CompareDrawerProps) {
  const [targetInput, setTargetInput] = useState('');
  const [savedTarget, setSavedTarget] = useState<number | null>(null);
  const [alertError, setAlertError] = useState<string | null>(null);

  useEffect(() => {
    if (!product) return;
    const alerts = readAlerts();
    const existing = alerts[product.id];
    setSavedTarget(typeof existing === 'number' ? existing : null);
    setTargetInput(typeof existing === 'number' ? String(existing) : '');
    setAlertError(null);
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKey);
    };
  }, [product, onClose]);

  if (!product) return null;

  const taxonomy = getProductTaxonomy(product);
  const displayBrand = formatBrandDisplay(product.brand);
  const displayTitle = formatProductDisplayTitle(product.name);
  const showDescription = isMeaningfulDescription(product.name, product.description);

  const sortedOffers = [...product.offers].sort((a, b) => a.price - b.price);
  const normalizedSelectedSizes = selectedSizes.map((size) => size.trim().toUpperCase());
  const priceOffers = normalizedSelectedSizes.length > 0
    ? sortedOffers.filter(
        (offer) =>
          offer.inStock &&
          offer.sizesAvailable.some((size) => normalizedSelectedSizes.includes(size.trim().toUpperCase())),
      )
    : sortedOffers;
  const availablePriceOffers = priceOffers.filter((offer) => offer.inStock);
  const pricePool = availablePriceOffers.length > 0 ? availablePriceOffers : priceOffers;
  const minPrice = pricePool.length > 0 ? Math.min(...pricePool.map((offer) => offer.price)) : null;
  const allSizes = sortSizes(
    new Set(sortedOffers.filter((o) => o.inStock).flatMap((o) => o.sizesAvailable)),
  );
  const hasPriceHistory = product.priceHistory.length >= 2;

  const handleBreadcrumbClick = (department: Department, subcategory?: Subcategory | null) => {
    onClose();
    onNavigateCategory?.(department, subcategory ?? null);
  };

  const handleSaveAlert = (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(targetInput.replace(',', '.').trim());
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setAlertError('Informe um valor válido em reais (ex: 180).');
      return;
    }
    setAlertError(null);
    const alerts = readAlerts();
    alerts[product.id] = numeric;
    saveAlerts(alerts);
    setSavedTarget(numeric);
  };

  const handleRemoveAlert = () => {
    const alerts = readAlerts();
    delete alerts[product.id];
    saveAlerts(alerts);
    setSavedTarget(null);
    setTargetInput('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Onde encontrar ${displayBrand} ${displayTitle}`}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Fechar painel"
        className="absolute inset-0 bg-[#141413]/45 backdrop-blur-[2px] cursor-pointer"
      />

      <div className="relative z-10 w-full max-w-2xl h-full bg-[#F7F6F2] border-l border-[#E4E2DA] flex flex-col overflow-hidden shadow-2xl">
        {/* Sticky top header with clickable hierarchical breadcrumb */}
        <div className="shrink-0 bg-white border-b border-[#E4E2DA] px-5 sm:px-6 py-4 flex items-center justify-between gap-4">
          <nav aria-label="Categoria do produto" className="min-w-0 flex items-center gap-1.5 text-[13px]">
            <button
              type="button"
              onClick={() => handleBreadcrumbClick(taxonomy.department, null)}
              className="text-[#5C5B57] hover:text-[#141413] hover:underline underline-offset-4 transition-colors cursor-pointer truncate"
            >
              {DEPARTMENT_LABELS[taxonomy.department]}
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-[#5C5B57]/60 shrink-0" aria-hidden="true" />
            <button
              type="button"
              onClick={() => handleBreadcrumbClick(taxonomy.department, taxonomy.subcategory)}
              className="text-[#141413] font-medium hover:underline underline-offset-4 transition-colors cursor-pointer truncate"
            >
              {SUBCATEGORY_LABELS[taxonomy.subcategory]}
            </button>
          </nav>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="h-9 w-9 rounded-full border border-[#E4E2DA] flex items-center justify-center text-[#141413] hover:bg-[#EFECE6] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-8">
          {/* Product summary */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
            <div className="sm:col-span-5 aspect-[4/5] bg-white border border-[#E4E2DA] rounded-2xl overflow-hidden">
              {product.imageUrl && product.imageUrl !== '#' ? (
                <img
                  src={product.imageUrl}
                  alt={`${displayBrand} ${displayTitle}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain p-3"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#EFECE6] text-sm font-medium text-[#5C5B57]">
                  {displayBrand}
                </div>
              )}
            </div>

            <div className="sm:col-span-7 flex flex-col">
              <p className="text-[13px] font-medium text-[#5C5B57] mb-1">
                {displayBrand}
              </p>

              <h2 className="font-display font-bold text-2xl sm:text-[28px] tracking-[-0.025em] leading-[1.15] text-[#141413]">
                {displayTitle}
              </h2>

              {showDescription && (
                <p className="text-sm text-[#5C5B57] leading-relaxed mt-3">
                  {product.description}
                </p>
              )}

              <div className="mt-5 pt-4 border-t border-[#E4E2DA] flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs text-[#5C5B57] mb-0.5">
                    {sortedOffers.length > 1 ? 'A partir de' : 'Menor preço'}
                  </p>
                  <p className="text-2xl sm:text-3xl font-bold text-[#141413] tracking-[-0.02em] tabular-nums">
                    {minPrice !== null ? formatBRLValue(minPrice) : '—'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-[#5C5B57]">
                    {sortedOffers.length === 1 ? '1 loja listada' : `${sortedOffers.length} lojas listadas`}
                  </p>
                </div>
              </div>

              {allSizes.length > 0 && (
                <div className="mt-5">
                  <p className="text-xs text-[#5C5B57] mb-2">Tamanhos em estoque</p>
                  <div className="flex flex-wrap gap-1.5">
                    {allSizes.map((sz) => (
                      <span
                        key={sz}
                        className="min-w-[36px] h-8 px-2.5 bg-white border border-[#E4E2DA] rounded-lg text-xs font-medium text-[#141413] inline-flex items-center justify-center tabular-nums"
                      >
                        {sz}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Clean store comparison list */}
          <section>
            <div className="flex items-baseline justify-between gap-2 pb-3 mb-4 border-b border-[#E4E2DA]">
              <h3 className="text-[16px] font-semibold text-[#141413]">
                Onde encontrar
              </h3>
              <span className="text-xs text-[#5C5B57]">
                Comparativo por loja
              </span>
            </div>

            {sortedOffers.length === 0 ? (
              <div className="bg-white border border-[#E4E2DA] rounded-xl p-5 text-sm text-[#5C5B57]">
                Nenhuma loja registrada para esta peça ainda.
              </div>
            ) : (
              <div className="space-y-3">
                {sortedOffers.map((offer) => {
                  const matchingSelectedSizes = offer.inStock
                    ? normalizedSelectedSizes.filter((size) =>
                        offer.sizesAvailable.some((available) => available.trim().toUpperCase() === size),
                      )
                    : [];
                  const hasValidPix =
                    typeof offer.pixPrice === 'number' &&
                    offer.pixPrice > 0 &&
                    offer.pixPrice < offer.price;
                  const hasOriginal =
                    typeof offer.originalPrice === 'number' &&
                    offer.originalPrice > offer.price;

                  return (
                    <div
                      key={offer.id}
                      className="bg-white border border-[#E4E2DA] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[15px] font-semibold text-[#141413]">
                            {offer.storeName}
                          </span>
                          {offer.inStock ? (
                            <span className="text-[11px] font-medium text-[#3E5C00] bg-[#B8E600]/25 px-2 py-0.5 rounded-full">
                              Em estoque
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-[#5C5B57] bg-[#EFECE6] px-2 py-0.5 rounded-full">
                              Indisponível
                            </span>
                          )}
                          {normalizedSelectedSizes.length > 0 && (
                            <span
                              className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                                matchingSelectedSizes.length > 0
                                  ? 'text-[#1D221C] bg-[#B8E600]/45'
                                  : 'text-[#5C5B57] bg-[#F7F6F2]'
                              }`}
                            >
                              {matchingSelectedSizes.length > 0
                                ? `${matchingSelectedSizes.join(', ')} em estoque`
                                : 'Tamanhos escolhidos sem estoque'}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1.5 text-[12px] text-[#5C5B57]">
                          {offer.sizesAvailable.length > 0 && (
                            <span className="tabular-nums">
                              Tam: {sortSizes(offer.sizesAvailable).join(', ')}
                            </span>
                          )}
                          {offer.updatedAt && (
                            <>
                              <span className="text-[#E4E2DA]" aria-hidden="true">
                                ·
                              </span>
                              <span className="tabular-nums">{offer.updatedAt}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                        <div className="text-left sm:text-right tabular-nums">
                          <div className="flex items-baseline sm:justify-end gap-1.5">
                            <p className="text-lg font-semibold text-[#141413]">
                              {formatBRLValue(offer.price)}
                            </p>
                            {hasOriginal && offer.originalPrice && (
                              <span className="text-xs text-[#5C5B57] line-through">
                                {formatBRLValue(offer.originalPrice)}
                              </span>
                            )}
                          </div>
                          {hasValidPix && offer.pixPrice && (
                            <p className="text-xs font-medium text-[#3E5C00]">
                              {formatBRLValue(offer.pixPrice)} no Pix
                            </p>
                          )}
                        </div>

                        {offer.storeUrl !== '#' ? (
                          <a
                            href={offer.storeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`h-10 px-4 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                              offer.inStock
                                ? 'bg-[#B8E600] text-[#141413] hover:bg-[#A5CF00]'
                                : 'bg-[#EFECE6] text-[#141413] hover:bg-[#E4E2DA]'
                            }`}
                          >
                            Ir para a loja ↗
                          </a>
                        ) : (
                          <span className="h-10 px-3 rounded-xl bg-[#EFECE6] inline-flex items-center text-xs text-[#5C5B57]">
                            Sem link
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Price history — strictly hidden when < 2 real data points */}
          {hasPriceHistory && (
            <section>
              <h3 className="text-[16px] font-semibold text-[#141413] pb-3 mb-4 border-b border-[#E4E2DA]">
                Histórico de preço
              </h3>
              <PriceHistoryChart points={product.priceHistory} />
            </section>
          )}

          {/* Local price alert */}
          <section className="bg-white border border-[#E4E2DA] rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-1.5">
              <Bell className="w-4 h-4 text-[#5C5B57]" aria-hidden="true" />
              <h3 className="text-[15px] font-semibold text-[#141413]">
                Acompanhar valor neste navegador
              </h3>
            </div>

            {savedTarget !== null ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                <div className="flex items-start gap-2 text-sm text-[#141413]">
                  <Check className="w-4 h-4 text-[#3E5C00] shrink-0 mt-0.5" />
                  <div>
                    <p>
                      Referência salva:{' '}
                      <span className="font-semibold tabular-nums">
                        {formatBRLValue(savedTarget)}
                      </span>
                    </p>
                    <p className="text-xs text-[#5C5B57] mt-0.5">
                      Guardado localmente neste dispositivo.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRemoveAlert}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#E4E2DA] text-xs font-medium text-[#141413] hover:bg-[#EFECE6] transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5 text-[#5C5B57]" />
                  Remover
                </button>
              </div>
            ) : (
              <form onSubmit={handleSaveAlert} className="space-y-2.5 mt-2" noValidate>
                <p className="text-xs text-[#5C5B57]">
                  Salve um preço de referência para consultar depois.
                </p>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <span className="text-xs font-medium text-[#5C5B57] absolute left-3.5 top-1/2 -translate-y-1/2">
                      R$
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={targetInput}
                      onChange={(e) => {
                        setTargetInput(e.target.value);
                        if (alertError) setAlertError(null);
                      }}
                      placeholder="180"
                      aria-label="Valor de referência em reais"
                      className="w-full h-10 pl-9 pr-3 bg-[#F7F6F2] border border-[#E4E2DA] rounded-xl text-sm font-medium text-[#141413] focus:outline-none focus:bg-white focus:border-[#141413] tabular-nums"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-10 px-5 bg-[#141413] text-[#F7F6F2] text-xs font-semibold rounded-xl hover:bg-[#2a2a28] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Salvar
                  </button>
                </div>
                {alertError && (
                  <p className="text-xs font-medium text-[#B84A2A]">{alertError}</p>
                )}
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
