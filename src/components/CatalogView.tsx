import { ArrowLeft, ArrowRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useRef, type FormEvent, type RefObject } from 'react';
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
import {
  TaxonomyFilterBar,
  type BrandCount,
  type DepartmentCount,
  type SizeCount,
} from './TaxonomyFilterBar';

export type SortMode = 'relevance' | 'price-asc' | 'price-desc' | 'discount-desc';

interface CatalogViewProps {
  query: string;
  departments: DepartmentCount[];
  activeDepartment: Department | null;
  activeSubcategories: Subcategory[];
  brands: BrandCount[];
  activeBrands: string[];
  availableSizes: Record<SizeGroup, SizeCount[]>;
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
  onSelectDepartment: (department: Department | null) => void;
  onToggleSubcategory: (subcategory: Subcategory) => void;
  onClearSubcategories: () => void;
  onToggleBrand: (brand: string) => void;
  onToggleSize: (group: SizeGroup, size: string) => void;
  onClearSizes: (group?: SizeGroup) => void;
  onClearUniverse: () => void;
  onSortChange: (mode: SortMode) => void;
  onClearAll: () => void;
  onPageChange: (page: number) => void;
  onBackHome: () => void;
  onSelectProduct: (product: Product) => void;
}

export function CatalogView({
  query,
  departments,
  activeDepartment,
  activeSubcategories,
  brands,
  activeBrands,
  availableSizes,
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
  onSelectDepartment,
  onToggleSubcategory,
  onClearSubcategories,
  onToggleBrand,
  onToggleSize,
  onClearSizes,
  onClearUniverse,
  onSortChange,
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
  const hasActiveCriteria =
    query.trim() !== '' ||
    activeDepartment !== null ||
    activeSubcategories.length > 0 ||
    activeBrands.length > 0 ||
    selectedSizeEntries.length > 0 ||
    activeUniverse !== null;

  const rangeStart = filteredCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const rangeEnd = Math.min(currentPage * pageSize, filteredCount);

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
            className="inline-flex items-center gap-1.5 text-[#141413] font-medium hover:underline underline-offset-4 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Início
          </button>

          {activeDepartment && (
            <>
              <span className="text-[#E4E2DA]" aria-hidden="true">
                /
              </span>
              <button
                type="button"
                onClick={onClearSubcategories}
                className={`hover:underline underline-offset-4 cursor-pointer ${
                  activeSubcategories.length > 0 ? 'text-[#5C5B57]' : 'text-[#141413] font-medium'
                }`}
              >
                {DEPARTMENT_LABELS[activeDepartment]}
              </button>
            </>
          )}

          {activeSubcategories.length > 0 && (
            <>
              <span className="text-[#E4E2DA]" aria-hidden="true">
                /
              </span>
              <span className="text-[#141413] font-medium">
                {activeSubcategories.length === 1
                  ? SUBCATEGORY_LABELS[activeSubcategories[0]]
                  : `${activeSubcategories.length} subcategorias`}
              </span>
            </>
          )}

          {!activeDepartment && activeUniverse && (
            <>
              <span className="text-[#E4E2DA]" aria-hidden="true">
                /
              </span>
              <span className="text-[#141413] font-medium">{UNIVERSE_LABELS[activeUniverse]}</span>
            </>
          )}
        </div>

        {totalCatalogCount > 0 && (
          <p className="tabular-nums font-medium text-[#1D221C]">
            Exibindo {filteredCount} de {totalCatalogCount} peças
          </p>
        )}
      </div>

      {hasActiveCriteria && (
        <div className="mb-6 flex flex-wrap items-center gap-2 border-b border-[#1D221C]/10 pb-4">
          {query.trim() && (
            <button type="button" onClick={() => onQueryChange('')} className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#1D221C]/15 bg-[#F7F6F2] px-3 text-xs text-[#1D221C]">
              Busca: {query.trim()} <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          {activeDepartment && (
            <button type="button" onClick={() => onSelectDepartment(null)} className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#1D221C]/15 bg-[#F7F6F2] px-3 text-xs text-[#1D221C]">
              {DEPARTMENT_LABELS[activeDepartment]} <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          {activeSubcategories.map((subcategory) => (
            <button key={subcategory} type="button" onClick={() => onToggleSubcategory(subcategory)} className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#1D221C]/15 bg-[#F7F6F2] px-3 text-xs text-[#1D221C]">
              {SUBCATEGORY_LABELS[subcategory]} <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ))}
          {activeBrands.map((brand) => (
            <button key={brand} type="button" onClick={() => onToggleBrand(brand)} className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#1D221C]/15 bg-[#F7F6F2] px-3 text-xs text-[#1D221C]">
              {brand} <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ))}
          {selectedSizeEntries.map(({ group, size }) => (
            <button key={`${group}-${size}`} type="button" onClick={() => onToggleSize(group, size)} className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#1D221C]/15 bg-[#F7F6F2] px-3 text-xs text-[#1D221C]">
              {SIZE_GROUP_LABELS[group]} {size} <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ))}
          {activeUniverse && (
            <button type="button" onClick={onClearUniverse} className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#1D221C]/15 bg-[#F7F6F2] px-3 text-xs text-[#1D221C]">
              {UNIVERSE_LABELS[activeUniverse]} <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onClearAll}
            className="ml-1 text-xs font-semibold text-[#1D221C] underline underline-offset-4 cursor-pointer"
          >
            Limpar tudo
          </button>
        </div>
      )}

      {/* Heading + Sort bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E4E2DA] mb-6">
        <div className="min-w-0">
          <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-[-0.03em] text-[#141413] break-words">
            {headingLabel}
          </h1>
          <p className="text-[14px] text-[#5C5B57] mt-1">
            {selectedSizeEntries.length > 0
              ? `Mostrando peças com estoque real: ${selectedSizeSummary}.`
              : 'Peças reais consolidadas por marca, preço e disponibilidade nas lojas.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {totalCatalogCount > 0 && (
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E4E2DA] bg-white px-3.5 h-10">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#5C5B57]" aria-hidden="true" />
              <label htmlFor="catalog-sort-mode" className="sr-only">
                Ordenar resultados
              </label>
              <select
                id="catalog-sort-mode"
                value={sortMode}
                onChange={(e) => onSortChange(e.target.value as SortMode)}
                className="bg-transparent text-[13px] font-medium text-[#141413] focus:outline-none cursor-pointer"
              >
                <option value="relevance">Relevância</option>
                <option value="price-asc">Menor preço</option>
                <option value="price-desc">Maior preço</option>
                <option value="discount-desc">Maior desconto</option>
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Persistent clean search + 2-level hierarchy + orthogonal size */}
      <div className="bg-white border border-[#E4E2DA] rounded-2xl p-4 sm:p-5 mb-8 space-y-5">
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
              className="w-full h-11 pl-10 pr-9 bg-[#F7F6F2] text-[#141413] placeholder:text-[#5C5B57]/75 text-sm rounded-xl border border-[#E4E2DA] focus:outline-none focus:bg-white focus:border-[#141413] transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => onQueryChange('')}
                aria-label="Limpar busca"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5C5B57] hover:text-[#141413] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="h-11 px-5 bg-[#141413] text-[#F7F6F2] text-sm font-medium rounded-xl hover:bg-[#2a2a28] transition-colors whitespace-nowrap cursor-pointer"
          >
            Filtrar
          </button>
        </form>

        {activeUniverse && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#5C5B57]">Seleção:</span>
            <button
              type="button"
              onClick={onClearUniverse}
              className="h-7 px-3 rounded-full bg-[#141413] text-[#F7F6F2] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {UNIVERSE_LABELS[activeUniverse]}
              <X className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        )}

        <TaxonomyFilterBar
          departments={departments}
          totalCount={totalCatalogCount}
          activeDepartment={activeDepartment}
          activeSubcategories={activeSubcategories}
          brands={brands}
          activeBrands={activeBrands}
          availableSizes={availableSizes}
          activeSizes={activeSizes}
          onSelectDepartment={onSelectDepartment}
          onToggleSubcategory={onToggleSubcategory}
          onClearSubcategories={onClearSubcategories}
          onToggleBrand={onToggleBrand}
          onToggleSize={onToggleSize}
          onClearSizes={onClearSizes}
        />
      </div>

      {/* Results body */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={n} className="space-y-3">
              <div className="aspect-[4/5] w-full bg-[#EFECE6] rounded-xl animate-pulse" />
              <div className="h-3 w-1/3 bg-[#EFECE6] rounded animate-pulse" />
              <div className="h-4 w-5/6 bg-[#EFECE6] rounded animate-pulse" />
            </div>
          ))}
        </div>
      ) : totalCatalogCount === 0 ? (
        <div className="bg-white border border-[#E4E2DA] rounded-2xl p-10 sm:p-14 text-center">
          <h2 className="font-display font-bold text-2xl text-[#141413] mb-2">
            Catálogo em preparação
          </h2>
          <p className="text-sm text-[#5C5B57] max-w-md mx-auto mb-6">
            As peças e grades reais das lojas estão entrando aos poucos. Volte em instantes para
            filtrar pelo seu tamanho.
          </p>
          <button
            type="button"
            onClick={onBackHome}
            className="h-11 px-6 bg-[#141413] text-[#F7F6F2] text-sm font-medium rounded-xl hover:bg-[#2a2a28] transition-colors cursor-pointer"
          >
            Voltar para início
          </button>
        </div>
      ) : filteredCount === 0 ? (
        <div className="bg-white border border-[#E4E2DA] rounded-2xl p-10 sm:p-14 text-center">
          <p className="font-display font-bold text-2xl text-[#141413] mb-2">
            Nenhuma peça encontrada{selectedSizeEntries.length > 0 ? `: ${selectedSizeSummary}` : ''}
          </p>
          <p className="text-sm text-[#5C5B57] max-w-md mx-auto mb-6">
            Experimente ajustar a busca, trocar a categoria ou limpar os filtros ativos.
          </p>
          <button
            type="button"
            onClick={onClearAll}
            className="h-11 px-6 bg-[#B8E600] text-[#141413] text-sm font-semibold rounded-xl hover:bg-[#A5CF00] transition-colors cursor-pointer"
          >
            Limpar filtros
          </button>
        </div>
      ) : (
        <>
          <div ref={productGridRef} className="grid scroll-mt-24 grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-10">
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
            className="mt-12 pt-6 border-t border-[#E4E2DA] flex flex-col sm:flex-row items-center justify-between gap-4"
          >
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => onPageChange(currentPage - 1)}
              className={`w-full sm:w-auto h-11 px-5 rounded-full border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors ${
                currentPage <= 1
                  ? 'bg-[#EFECE6]/50 text-[#5C5B57]/50 border-[#E4E2DA] cursor-not-allowed'
                  : 'bg-white text-[#141413] border-[#E4E2DA] hover:border-[#141413] cursor-pointer'
              }`}
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Anterior
            </button>

            <div className="text-center tabular-nums">
              <p className="text-sm font-medium text-[#141413]">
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
              className={`w-full sm:w-auto h-11 px-5 rounded-full border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors ${
                currentPage >= totalPages
                  ? 'bg-[#EFECE6]/50 text-[#5C5B57]/50 border-[#E4E2DA] cursor-not-allowed'
                  : 'bg-[#141413] text-[#F7F6F2] border-[#141413] hover:bg-[#2a2a28] cursor-pointer'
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
