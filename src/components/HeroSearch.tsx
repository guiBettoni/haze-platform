import { Search, X } from 'lucide-react';
import type { FormEvent } from 'react';
import type { Department, Subcategory } from '../types';
import { TaxonomyFilterBar, type DepartmentCount } from './TaxonomyFilterBar';

interface HeroSearchProps {
  query: string;
  departments: DepartmentCount[];
  activeDepartment: Department | null;
  activeSubcategory: Subcategory | null;
  availableSizes: string[];
  activeSize: string;
  totalCount: number;
  filteredCount: number;
  onQueryChange: (value: string) => void;
  onSelectDepartment: (department: Department | null) => void;
  onSelectSubcategory: (subcategory: Subcategory | null) => void;
  onSizeChange: (size: string) => void;
  onSubmitSearch: () => void;
}

export function HeroSearch({
  query,
  departments,
  activeDepartment,
  activeSubcategory,
  availableSizes,
  activeSize,
  totalCount,
  filteredCount,
  onQueryChange,
  onSelectDepartment,
  onSelectSubcategory,
  onSizeChange,
  onSubmitSearch,
}: HeroSearchProps) {
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmitSearch();
  };

  return (
    <section className="bg-[#F7F6F2] border-b border-[#E4E2DA]">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 pt-10 pb-10 sm:pt-14 sm:pb-12">
        <div className="max-w-3xl">
          <h1 className="font-display font-bold text-[32px] sm:text-[44px] lg:text-[52px] tracking-[-0.03em] leading-[1.08] text-[#141413] headline-balance">
            Compare preços e estoque real de surfwear e streetwear.
          </h1>
          <p className="mt-4 text-[15px] sm:text-[17px] text-[#5C5B57] leading-relaxed max-w-2xl">
            Busque por peça, marca ou filtre direto pelo seu tamanho nas lojas oficiais e surf
            shops.
          </p>
        </div>

        {/* Clean editorial search bar */}
        <form onSubmit={handleSubmit} className="mt-7 max-w-3xl">
          <label htmlFor="hero-search-input" className="sr-only">
            Buscar marca, peça ou categoria
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search
                className="w-[18px] h-[18px] text-[#5C5B57] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="hero-search-input"
                type="search"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder="Buscar Lost, MCD, Rip Curl, boardshort, jaqueta..."
                className="w-full h-12 sm:h-[52px] pl-11 pr-10 bg-white text-[#141413] placeholder:text-[#5C5B57]/75 text-[15px] rounded-xl border border-[#E4E2DA] focus:outline-none focus:border-[#141413] transition-colors"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => onQueryChange('')}
                  aria-label="Limpar busca"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#5C5B57] hover:text-[#141413] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="h-12 sm:h-[52px] px-7 bg-[#B8E600] text-[#141413] text-[15px] font-semibold rounded-xl hover:bg-[#A5CF00] transition-colors whitespace-nowrap cursor-pointer"
            >
              Ver catálogo
            </button>
          </div>
        </form>

        {/* Hierarchical Department -> Subcategory & Orthogonal Size Selector */}
        <div className="mt-7 bg-[#EFECE6]/70 border border-[#E4E2DA] rounded-2xl p-4 sm:p-5">
          <TaxonomyFilterBar
            departments={departments}
            totalCount={totalCount}
            activeDepartment={activeDepartment}
            activeSubcategory={activeSubcategory}
            availableSizes={availableSizes}
            activeSize={activeSize}
            onSelectDepartment={onSelectDepartment}
            onSelectSubcategory={onSelectSubcategory}
            onSelectSize={onSizeChange}
          />
        </div>

        {totalCount > 0 && (
          <p className="mt-4 text-[13px] text-[#5C5B57] tabular-nums">
            {filteredCount} {filteredCount === 1 ? 'peça disponível' : 'peças disponíveis'} no
            catálogo
            {activeSize ? ` no tamanho ${activeSize}` : ''}
          </p>
        )}
      </div>
    </section>
  );
}
