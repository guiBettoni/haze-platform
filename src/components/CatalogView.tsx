import { ArrowLeft, ArrowRight, Search, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type RefObject } from 'react';
import {
  DEPARTMENT_LABELS,
  SUBCATEGORY_LABELS,
  UNIVERSE_LABELS,
  SIZE_GROUP_LABELS,
  SIZE_GROUP_ORDER,
  type Department,
  type Product,
  type SizeGroup,
  type SizeSelection,
  type Subcategory,
  type Universe,
} from '../types';
import { ProductCard } from './ProductCard';
import { getSelectedSizesForProduct } from '../lib/taxonomy';

export type SortMode = 'relevance' | 'price-asc' | 'price-desc' | 'discount-desc';

interface CatalogViewProps {
  query: string;
  activeDepartment: Department | null;
  activeSubcategories: Subcategory[];
  activeBrands: string[];
  activeSizes: SizeSelection;
  activeUniverse: Universe | null;
  sortMode: SortMode;
  totalCatalogCount: number;
  filteredCount: number;
  pageProducts: Product[];
  currentPage: number;
  totalPages: number;
  pageSize: number;
  loading: boolean;
  searchInputRef: RefObject<HTMLInputElement | null>;
  catalogTopRef: RefObject<HTMLElement | null>;
  onQueryChange: (value: string) => void;
  onClearAll: () => void;
  onPageChange: (page: number) => void;
  onBackHome: () => void;
  onSelectProduct: (product: Product) => void;
}

export function CatalogView({
  query,
  activeDepartment,
  activeSubcategories,
  activeBrands,
  activeSizes,
  activeUniverse,
  sortMode,
  totalCatalogCount,
  filteredCount,
  pageProducts,
  currentPage,
  totalPages,
  pageSize,
  loading,
  searchInputRef,
  catalogTopRef,
  onQueryChange,
  onClearAll,
  onPageChange,
  onBackHome,
  onSelectProduct,
}: CatalogViewProps) {
  const selectedSizeEntries = SIZE_GROUP_ORDER.flatMap((group) => activeSizes[group].map((size) => ({ group, size })));
  const selectedSizeSummary = selectedSizeEntries.map(({ group, size }) => `${SIZE_GROUP_LABELS[group]} ${size}`).join(', ');
  const productGridRef = useRef<HTMLDivElement | null>(null);
  const previousGridStateRef = useRef({
    currentPage,
    query,
    activeDepartment,
    activeSubcategories,
    activeBrands,
    activeSizes,
    activeUniverse,
    sortMode,
  });
  const [productsVisible, setProductsVisible] = useState(true);
  const previousPageProductsRef = useRef(pageProducts);
  const rangeStart = filteredCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const rangeEnd = Math.min(currentPage * pageSize, filteredCount);

  useLayoutEffect(() => {
    if (previousPageProductsRef.current === pageProducts) return;
    previousPageProductsRef.current = pageProducts;
    setProductsVisible(false);
    const frame = requestAnimationFrame(() => setProductsVisible(true));
    return () => cancelAnimationFrame(frame);
  }, [pageProducts]);

  useEffect(() => {
    const previous = previousGridStateRef.current;
    const changed =
      previous.currentPage !== currentPage ||
      previous.query !== query ||
      previous.activeDepartment !== activeDepartment ||
      previous.activeSubcategories !== activeSubcategories ||
      previous.activeBrands !== activeBrands ||
      previous.activeSizes !== activeSizes ||
      previous.activeUniverse !== activeUniverse ||
      previous.sortMode !== sortMode;
    if (changed) {
      productGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    previousGridStateRef.current = {
      currentPage,
      query,
      activeDepartment,
      activeSubcategories,
      activeBrands,
      activeSizes,
      activeUniverse,
      sortMode,
    };
  }, [currentPage, query, activeDepartment, activeSubcategories, activeBrands, activeSizes, activeUniverse, sortMode]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    catalogTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const headingLabel = activeSubcategories.length === 1
    ? SUBCATEGORY_LABELS[activeSubcategories[0]]
    : activeSubcategories.length > 1
      ? `${activeSubcategories.length} subcategorias`
    : activeDepartment
      ? DEPARTMENT_LABELS[activeDepartment]
      : activeUniverse
        ? UNIVERSE_LABELS[activeUniverse]
        : query.trim()
          ? `Resultados para "${query.trim()}"`
          : 'Catálogo completo';

  return (
    <section
      ref={catalogTopRef}
      id="catalogo-resultados"
      className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-12 scroll-mt-20"
    >
      {/* Breadcrumb & result counter */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#5C5B57]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-[#181A18] font-medium hover:underline underline-offset-4 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Início
          </button>

          {activeDepartment && (
            <>
              <span className="text-[#181A18]" aria-hidden="true">
                /
              </span>
              <span className="text-[#181A18] font-medium">
                {DEPARTMENT_LABELS[activeDepartment]}
              </span>
            </>
          )}

          {activeSubcategories.length > 0 && (
            <>
              <span className="text-[#181A18]" aria-hidden="true">
                /
              </span>
              <span className="text-[#181A18] font-medium">
                {activeSubcategories.length === 1
                  ? SUBCATEGORY_LABELS[activeSubcategories[0]]
                  : `${activeSubcategories.length} subcategorias`}
              </span>
            </>
          )}

          {!activeDepartment && activeUniverse && (
            <>
              <span className="text-[#181A18]" aria-hidden="true">
                /
              </span>
              <span className="text-[#181A18] font-medium">{UNIVERSE_LABELS[activeUniverse]}</span>
            </>
          )}
        </div>

        {totalCatalogCount > 0 && (
          <p className="tabular-nums font-medium text-[#181A18]">
            Exibindo {filteredCount} de {totalCatalogCount} peças
          </p>
        )}
      </div>

      {/* Heading + Sort bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#181A18] mb-6">
        <div className="min-w-0">
          <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-[-0.03em] text-[#181A18] break-words">
            {headingLabel}
          </h1>
          <p className="text-[14px] text-[#5C5B57] mt-1">
            {selectedSizeEntries.length > 0
              ? `Mostrando peças com estoque real: ${selectedSizeSummary}.`
              : 'Peças reais consolidadas por marca, preço e disponibilidade nas lojas.'}
          </p>
        </div>

      </div>

      {/* Persistent clean search + 2-level hierarchy + orthogonal size */}
      <div className="bg-[#FFFFFF] border-[3px] border-[#181A18] shadow-[5px_5px_0_#B8E600] p-3 sm:p-4 mb-5 space-y-4">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#5C5B57] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="catalog-search-input" className="sr-only">
              Buscar marca, modelo ou categoria
            </label>
            <input
              ref={searchInputRef}
              id="catalog-search-input"
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Buscar marca, bermuda, tênis..."
              className="w-full h-11 pl-10 pr-9 bg-[#F7F5EE] text-[#181A18] placeholder:text-[#5C5B57]/75 text-sm rounded-xl border border-[#181A18] focus:outline-none focus:bg-[#FFFFFF] focus:border-[#181A18] transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => onQueryChange('')}
                aria-label="Limpar busca"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5C5B57] hover:text-[#181A18] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="h-11 border-2 border-[#181A18] px-5 bg-[#B8E600] text-[#181A18] text-sm font-black uppercase font-mono shadow-[3px_3px_0_#FF1E8A] hover:-translate-y-0.5 transition-transform whitespace-nowrap cursor-pointer"
          >
            Buscar
          </button>
        </form>

      </div>

      {/* Results body */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={n} className="space-y-3">
              <div className="aspect-[4/5] w-full bg-[#F7F5EE] rounded-xl animate-pulse" />
              <div className="h-3 w-1/3 bg-[#F7F5EE] rounded-xl animate-pulse" />
              <div className="h-4 w-5/6 bg-[#F7F5EE] rounded-xl animate-pulse" />
            </div>
          ))}
        </div>
      ) : totalCatalogCount === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#181A18] rounded-xl p-10 sm:p-14 text-center">
          <h2 className="font-display font-bold text-2xl text-[#181A18] mb-2">
            Catálogo em preparação
          </h2>
          <p className="text-sm text-[#5C5B57] max-w-md mx-auto mb-6">
            As peças e grades reais das lojas estão entrando aos poucos. Volte em instantes para
            filtrar pelo seu tamanho.
          </p>
          <button
            type="button"
            onClick={onBackHome}
            className="h-11 border-2 border-[#181A18] px-6 bg-[#B8E600] text-[#181A18] text-sm font-black uppercase font-mono shadow-[3px_3px_0_#FF1E8A] hover:-translate-y-0.5 transition-transform cursor-pointer"
          >
            Voltar para início
          </button>
        </div>
      ) : filteredCount === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#181A18] rounded-xl p-10 sm:p-14 text-center">
          <p className="font-display font-bold text-2xl text-[#181A18] mb-2">
            Nenhuma peça encontrada{selectedSizeEntries.length > 0 ? `: ${selectedSizeSummary}` : ''}
          </p>
          <p className="text-sm text-[#5C5B57] max-w-md mx-auto mb-6">
            Experimente ajustar a busca, trocar a categoria ou limpar os filtros ativos.
          </p>
          <button
            type="button"
            onClick={onClearAll}
            className="h-11 border-2 border-[#181A18] px-6 bg-[#B8E600] text-[#181A18] text-sm font-black uppercase font-mono shadow-[3px_3px_0_#FF1E8A] hover:-translate-y-0.5 transition-transform cursor-pointer"
          >
            Limpar filtros
          </button>
        </div>
      ) : (
        <>
          <div ref={productGridRef} className={`grid scroll-mt-24 grid-cols-2 gap-x-4 gap-y-8 transition-opacity duration-150 md:grid-cols-3 lg:grid-cols-4 sm:gap-x-6 sm:gap-y-10 ${productsVisible ? 'opacity-100' : 'opacity-0'}`}>
            {pageProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                selectedSizes={getSelectedSizesForProduct(product, activeSizes)}
                onSelect={onSelectProduct}
              />
            ))}
          </div>

          {/* Clean editorial pagination */}
          <nav
            aria-label="Paginação do catálogo"
            className="mt-12 pt-6 border-t border-[#181A18] flex flex-col sm:flex-row items-center justify-between gap-4"
          >
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => onPageChange(currentPage - 1)}
              className={`w-full sm:w-auto h-11 px-5 rounded-xl border-2 border-[#181A18] text-sm font-bold uppercase font-mono inline-flex items-center justify-center gap-2 transition-colors ${
                currentPage <= 1
                  ? 'bg-[#F7F5EE]/50 text-[#5C5B57]/50 border-[#181A18] cursor-not-allowed'
                  : 'bg-[#FFFFFF] text-[#181A18] border-[#181A18] hover:border-[#181A18] cursor-pointer'
              }`}
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Anterior
            </button>

            <div className="text-center tabular-nums">
              <p className="text-sm font-medium text-[#181A18]">
                Página {currentPage} de {totalPages}
              </p>
              <p className="text-xs text-[#5C5B57] mt-0.5">
                {rangeStart}–{rangeEnd} de {filteredCount} {filteredCount === 1 ? 'peça' : 'peças'}
              </p>
            </div>

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => onPageChange(currentPage + 1)}
              className={`w-full sm:w-auto h-11 px-5 rounded-xl border-2 border-[#181A18] text-sm font-bold uppercase font-mono inline-flex items-center justify-center gap-2 transition-colors ${
                currentPage >= totalPages
                  ? 'bg-[#F7F5EE]/50 text-[#5C5B57]/50 border-[#181A18] cursor-not-allowed'
                  : 'bg-[#181A18] text-[#F7F5EE] border-[#181A18] hover:bg-[#2a2a28] cursor-pointer'
              }`}
            >
              Próxima
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </nav>
        </>
      )}
    </section>
  );
}
