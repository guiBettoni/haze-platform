import { Bell, Check, ChevronRight, Trash2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { formatBRLValue } from '../lib/catalogAdapter';
import { decodeHtmlEntities } from '../lib/htmlEntities';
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
  const decodedName = decodeHtmlEntities(product.name);
  const decodedDescription = decodeHtmlEntities(product.description);
  const displayTitle = formatProductDisplayTitle(decodedName);
  const showDescription = isMeaningfulDescription(decodedName, decodedDescription);

  const offerTotalPrice = (offer: Product['offers'][number]) =>
    typeof offer.pixPrice === 'number' && offer.pixPrice > 0 && offer.pixPrice < offer.price
      ? offer.pixPrice
      : offer.price;
  const sortedOffers = [...product.offers].sort((a, b) => offerTotalPrice(a) - offerTotalPrice(b));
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
  const bestPriceOffer = pricePool.reduce<(typeof pricePool)[number] | null>((best, offer) => {
    const offerPrice = offerTotalPrice(offer);
    const bestPrice = best ? offerTotalPrice(best) : Number.POSITIVE_INFINITY;
    return offerPrice < bestPrice ? offer : best;
  }, null);
  const bestPriceIsPix = Boolean(bestPriceOffer?.pixPrice && bestPriceOffer.pixPrice > 0 && bestPriceOffer.pixPrice < bestPriceOffer.price);
  const minPrice = bestPriceOffer
    ? (bestPriceIsPix ? bestPriceOffer.pixPrice as number : bestPriceOffer.price)
    : null;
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
      className="fixed inset-0 z-50 flex justify-end bg-[#181A18]/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Onde encontrar ${displayBrand} ${displayTitle}`}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Fechar painel"
        className="absolute inset-0 cursor-pointer"
      />

      <div className="fixed right-0 top-0 z-50 flex h-full w-full max-w-lg flex-col overflow-y-auto border-l-4 border-[#181A18] bg-[#F7F5EE] shadow-[-8px_0px_0px_#181A18]">
        {/* Sticky top header with clickable hierarchical breadcrumb */}
        <div className="sticky top-0 z-20 flex shrink-0 items-center justify-between gap-4 border-b-2 border-[#181A18] bg-[#00C2CB] px-5 py-3.5">
          <nav aria-label="Categoria do produto" className="flex min-w-0 items-center gap-1.5 font-mono text-xs font-bold uppercase text-[#181A18]">
            <button
              type="button"
              onClick={() => handleBreadcrumbClick(taxonomy.department, null)}
              className="truncate hover:underline underline-offset-4 transition-colors cursor-pointer"
            >
              {DEPARTMENT_LABELS[taxonomy.department]}
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-[#5C5B57]/60 shrink-0" aria-hidden="true" />
            <button
              type="button"
              onClick={() => handleBreadcrumbClick(taxonomy.department, taxonomy.subcategory)}
              className="truncate hover:underline underline-offset-4 transition-colors cursor-pointer"
            >
              {SUBCATEGORY_LABELS[taxonomy.subcategory]}
            </button>
          </nav>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border-2 border-[#181A18] bg-[#FFE600] text-base font-black text-[#181A18] shadow-[2px_2px_0px_#181A18] transition-colors hover:bg-[#FF5E1A] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-4 p-5">
          {/* Product summary */}
          <div className="mb-4 flex items-start gap-4 rounded-xl border-2 border-[#181A18] bg-white p-4 shadow-[4px_4px_0px_#181A18]">
            <div className="flex h-28 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 border-[#181A18] bg-white p-1.5">
              {product.imageUrl && product.imageUrl !== '#' ? (
                <img
                  src={product.imageUrl}
                  alt={`${displayBrand} ${displayTitle}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#F7F5EE] text-sm font-medium text-[#5C5B57]">
                  {displayBrand}
                </div>
              )}
            </div>

            <div className="flex min-w-0 flex-1 flex-col">
              <p className="mb-1 font-mono text-[10px] font-bold uppercase text-[#181A18]/60">
                {displayBrand}
              </p>

              <h2 className="font-display text-base font-bold uppercase leading-tight text-[#181A18] sm:text-lg">
                {displayTitle}
              </h2>

              {showDescription && (
                <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-[#181A18]/75">
                  {decodedDescription}
                </p>
              )}

            </div>
          </div>

          <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-[#181A18] bg-[#FAF8F5] p-4 shadow-[4px_4px_0px_#181A18]">
            <div>
              <p className="mb-0.5 font-mono text-[10px] font-bold uppercase text-[#181A18]/60">Menor valor</p>
              <p className="font-mono text-2xl font-black text-[#181A18] tabular-nums sm:text-3xl">
                {minPrice !== null ? formatBRLValue(minPrice) : '—'}
                {bestPriceIsPix && <span className="ml-2 inline-block -rotate-1 rounded border-[1.5px] border-[#181A18] bg-[#B8E600] px-2 py-0.5 align-middle font-mono text-xs font-bold uppercase">Pix</span>}
              </p>
              {bestPriceOffer && bestPriceIsPix && <p className="mt-1 font-mono text-xs text-[#181A18]/70">ou {formatBRLValue(bestPriceOffer.price)} no cart?o</p>}
            </div>
            <div>
              <p className="mb-2 font-mono text-[10px] font-bold uppercase text-[#181A18]/60">Tamanhos em estoque</p>
              {allSizes.length > 0 ? <div className="flex flex-wrap gap-1.5">{allSizes.map((sz) => <span key={sz} className="flex h-8 min-w-[34px] items-center justify-center rounded-md border-2 border-[#181A18] bg-white px-2 font-mono text-xs font-bold text-[#181A18] shadow-[2px_2px_0px_#181A18] tabular-nums">{sz}</span>)}</div> : <span className="font-mono text-xs text-[#181A18]/60">Sem tamanhos listados</span>}
            </div>
            <p className="ml-auto font-mono text-[10px] uppercase text-[#181A18]/60">{sortedOffers.length === 1 ? '1 loja listada' : `${sortedOffers.length} lojas listadas`}</p>
          </div>

          {/* Clean store comparison list */}
          <section>
            <div className="mx-0 mb-2.5 flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold uppercase text-[#181A18]">
                Onde encontrar
              </h3>
              <span className="rounded border border-[#181A18] bg-[#FFE600] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#181A18]">
                Comparativo por loja
              </span>
            </div>

            {sortedOffers.length === 0 ? (
              <div className="bg-[#FFFFFF] border border-[#181A18] rounded-xl p-5 text-sm text-[#5C5B57]">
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
                      className="mb-3 flex flex-col items-center justify-between gap-3 rounded-xl border-2 border-[#181A18] bg-white p-3.5 shadow-[4px_4px_0px_#181A18] transition-all hover:shadow-[6px_6px_0px_#00C2CB] sm:flex-row"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-extrabold uppercase text-[#181A18]">
                            {offer.storeName}
                          </span>
                          {offer.inStock ? (
                            <span className="rounded border border-[#181A18] bg-[#B8E600] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#181A18]">
                              Em estoque
                            </span>
                          ) : (
                            <span className="rounded border border-[#181A18]/40 bg-[#F7F5EE] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#5C5B57]">
                              Indisponível
                            </span>
                          )}
                          {normalizedSelectedSizes.length > 0 && (
                            <span
                              className={`rounded border border-[#181A18]/30 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                                matchingSelectedSizes.length > 0
                                  ? 'text-[#181A18] bg-[#B8E600]/45'
                                  : 'text-[#5C5B57] bg-[#F7F5EE]'
                              }`}
                            >
                              {matchingSelectedSizes.length > 0
                                ? `${matchingSelectedSizes.join(', ')} em estoque`
                                : 'Tamanhos escolhidos sem estoque'}
                            </span>
                          )}
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] text-[#181A18]/70">
                          {offer.sizesAvailable.length > 0 && (
                            <span className="tabular-nums">
                              Tam: {sortSizes(offer.sizesAvailable).join(', ')}
                            </span>
                          )}
                          {offer.updatedAt && (
                            <>
                              <span className="text-[#181A18]" aria-hidden="true">
                                ·
                              </span>
                              <span className="tabular-nums">{offer.updatedAt}</span>
                            </>
                          )}
                        </div>
                      </div>

                        <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
                        <div className="text-left tabular-nums sm:text-right">
                          <div className="flex items-baseline gap-1.5 sm:justify-end">
                            <p className="font-mono text-base font-black text-[#181A18]">
                              {formatBRLValue(hasValidPix && offer.pixPrice ? offer.pixPrice : offer.price)}
                            </p>
                            {hasOriginal && offer.originalPrice && (
                              <span className="text-xs text-[#181A18]/45 line-through">
                                {formatBRLValue(offer.originalPrice)}
                              </span>
                            )}
                          </div>
                          {hasValidPix && offer.pixPrice && (
                            <p className="font-mono text-[11px] font-bold text-[#3E5C00]">
                              no Pix · ou {formatBRLValue(offer.price)} no cartão
                            </p>
                          )}
                        </div>

                        {offer.storeUrl !== '#' ? (
                          <a
                            href={offer.storeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg border-2 border-[#181A18] px-3.5 py-2 font-mono text-xs font-black uppercase shadow-[3px_3px_0px_#181A18] transition-all active:translate-x-[1px] active:translate-y-[1px] ${
                              offer.inStock
                                ? 'bg-[#B8E600] text-[#181A18] hover:bg-[#FF5E1A] hover:text-white'
                                : 'bg-[#F7F5EE] text-[#181A18] hover:bg-[#181A18] hover:text-white'
                            }`}
                          >
                            Ir para a loja ↗
                          </a>
                        ) : (
                          <span className="h-10 px-3 rounded-xl bg-[#F7F5EE] inline-flex items-center text-xs text-[#5C5B57]">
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
              <h3 className="text-[16px] font-semibold text-[#181A18] pb-3 mb-4 border-b border-[#181A18]">
                Histórico de preço
              </h3>
              <PriceHistoryChart points={product.priceHistory} />
            </section>
          )}

          {/* Local price alert */}
          <section className="m-0 mt-2 rounded-xl border-2 border-dashed border-[#181A18] bg-[#FFE600]/30 p-4">
            <div className="flex items-center gap-2 mb-1.5">
              <Bell className="w-4 h-4 text-[#5C5B57]" aria-hidden="true" />
              <h3 className="font-mono text-xs font-bold uppercase text-[#181A18]">
                Acompanhar valor neste navegador
              </h3>
            </div>

            {savedTarget !== null ? (
              <div className="flex flex-col justify-between gap-3 pt-2 sm:flex-row sm:items-center">
                <div className="flex items-start gap-2 text-sm text-[#181A18]">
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
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border-2 border-[#181A18] bg-white px-3 font-mono text-xs font-bold uppercase text-[#181A18] shadow-[2px_2px_0px_#181A18] hover:bg-[#F7F5EE] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-[#5C5B57]" />
                  Remover
                </button>
              </div>
            ) : (
              <form onSubmit={handleSaveAlert} className="mt-2 space-y-2.5" noValidate>
                <p className="font-mono text-[11px] uppercase text-[#181A18]/70">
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
                      className="h-10 w-full rounded-lg border-2 border-[#181A18] bg-white px-3 pl-9 font-mono text-sm font-bold text-[#181A18] shadow-[2px_2px_0px_#181A18] focus:outline-none tabular-nums"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-10 whitespace-nowrap rounded-lg border-2 border-[#181A18] bg-[#FF5E1A] px-4 font-mono text-xs font-bold uppercase text-white shadow-[3px_3px_0px_#181A18] transition-colors hover:bg-[#181A18] cursor-pointer"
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
