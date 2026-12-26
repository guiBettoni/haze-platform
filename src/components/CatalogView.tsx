import { ArrowLeft, ArrowRight, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import type { FormEvent, RefObject } from 'react';
import {
  DEPARTMENT_LABELS,
  SUBCATEGORY_LABELS,
  UNIVERSE_LABELS,
  type Department,
  type Product,
  type Subcategory,
  type Universe,
} from '../types';
import { ProductCard } from './ProductCard';
import { TaxonomyFilterBar, type DepartmentCount } from './TaxonomyFilterBar';

export type SortMode = 'relevance' | 'price-asc' | 'price-desc' | 'stores';

interface CatalogViewProps {
  query: string;
  departments: DepartmentCount[];
  activeDepartment: Department | null;
  activeSubcategory: Subcategory | null;
  availableSizes: string[];
  activeSize: string;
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
  onSelectSubcategory: (subcategory: Subcategory | null) => void;
  onSizeChange: (size: string) => void;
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
  activeSubcategory,
  availableSizes,
  activeSize,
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
  onSelectSubcategory,
  onSizeChange,
  onClearUniverse,
  onSortChange,
  onClearAll,
  onPageChange,
  onBackHome,
  onSelectProduct,
}: CatalogViewProps) {
  const hasActiveCriteria =
    query.trim() !== '' ||
    activeDepartment !== null ||
    activeSubcategory !== null ||
    activeSize !== '' ||
    activeUniverse !== null;

  const rangeStart = filteredCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const rangeEnd = Math.min(currentPage * pageSize, filteredCount);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    catalogTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const headingLabel = activeSubcategory
    ? SUBCATEGORY_LABELS[activeSubcategory]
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
                onClick={() => onSelectSubcategory(null)}
                className={`hover:underline underline-offset-4 cursor-pointer ${
                  activeSubcategory ? 'text-[#5C5B57]' : 'text-[#141413] font-medium'
                }`}
              >
                {DEPARTMENT_LABELS[activeDepartment]}
              </button>
            </>
          )}

          {activeSubcategory && (
            <>
              <span className="text-[#E4E2DA]" aria-hidden="true">
                /
              </span>
              <span className="text-[#141413] font-medium">
                {SUBCATEGORY_LABELS[activeSubcategory]}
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
          <p className="tabular-nums">
            {filteredCount === 0
              ? `0 de ${totalCatalogCount} peças`
              : `${rangeStart}–${rangeEnd} de ${filteredCount} ${filteredCount === 1 ? 'peça' : 'peças'}`}
          </p>
        )}
      </div>

      {/* Heading + Sort bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E4E2DA] mb-6">
        <div className="min-w-0">
          <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-[-0.03em] text-[#141413] break-words">
            {headingLabel}
          </h1>
          <p className="text-[14px] text-[#5C5B57] mt-1">
            {activeSize
              ? `Mostrando peças com estoque real no tamanho ${activeSize}.`
              : 'Peças reais consolidadas por marca, preço e disponibilidade nas lojas.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {hasActiveCriteria && (
            <button
              type="button"
              onClick={onClearAll}
              className="h-10 px-3.5 rounded-full bg-white border border-[#E4E2DA] text-[13px] font-medium text-[#141413] inline-flex items-center gap-1.5 hover:border-[#141413]/40 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#5C5B57]" aria-hidden="true" />
              Limpar filtros
            </button>
          )}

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
                <option value="stores">Mais lojas</option>
                <option value="price-asc">Menor preço</option>
                <option value="price-desc">Maior preço</option>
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
              placeholder="Buscar marca, boardshort, jaqueta, camiseta..."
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
          activeSubcategory={activeSubcategory}
          availableSizes={availableSizes}
          activeSize={activeSize}
          onSelectDepartment={onSelectDepartment}
          onSelectSubcategory={onSelectSubcategory}
          onSelectSize={onSizeChange}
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
            Nenhuma peça encontrada{activeSize ? ` no tamanho ${activeSize}` : ''}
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
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-10">
            {pageProducts.map((product) => (
              <ProductCard key={product.id} product={product} onSelect={onSelectProduct} />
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
