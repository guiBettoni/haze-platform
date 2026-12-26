import { Search, X } from 'lucide-react';
import type { FormEvent } from 'react';
import { SIZE_GROUP_LABELS, SIZE_GROUP_ORDER, type Department, type SizeGroup, type SizeSelection, type Subcategory } from '../types';
import hazePsychedelicArt from '../assets/images/haze_psychedelic_art_1798302445397.jpg';
import {
  TaxonomyFilterBar,
  type BrandCount,
  type DepartmentCount,
  type SizeCount,
} from './TaxonomyFilterBar';

interface HeroSearchProps {
  query: string;
  departments: DepartmentCount[];
  activeDepartment: Department | null;
  activeSubcategories: Subcategory[];
  brands: BrandCount[];
  activeBrands: string[];
  availableSizes: Record<SizeGroup, SizeCount[]>;
  activeSizes: SizeSelection;
  totalCount: number;
  filteredCount: number;
  onQueryChange: (value: string) => void;
  onSelectDepartment: (department: Department | null) => void;
  onToggleSubcategory: (subcategory: Subcategory) => void;
  onClearSubcategories: () => void;
  onToggleBrand: (brand: string) => void;
  onToggleSize: (group: SizeGroup, size: string) => void;
  onClearSizes: (group?: SizeGroup) => void;
  onSubmitSearch: () => void;
}

export function HeroSearch({
  query,
  departments,
  activeDepartment,
  activeSubcategories,
  brands,
  activeBrands,
  availableSizes,
  activeSizes,
  totalCount,
  filteredCount,
  onQueryChange,
  onSelectDepartment,
  onToggleSubcategory,
  onClearSubcategories,
  onToggleBrand,
  onToggleSize,
  onClearSizes,
  onSubmitSearch,
}: HeroSearchProps) {
  const selectedSizeSummary = SIZE_GROUP_ORDER.flatMap((group) => activeSizes[group].map((size) => `${SIZE_GROUP_LABELS[group]} ${size}`)).join(', ');
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmitSearch();
  };

  return (
    <section className="relative overflow-hidden border-b-2 border-[#1D221C] bg-[#F7F6F2]">
      <div className="relative overflow-hidden bg-[#1D221C] text-[#F7F6F2]">
        <div className="haze-screenprint absolute inset-0 opacity-35" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-[1320px] items-center gap-10 px-4 pb-10 pt-8 sm:px-6 sm:pb-14 sm:pt-10 lg:grid-cols-12 lg:gap-8 lg:px-10 lg:py-14">
          <div className="relative z-10 lg:col-span-7">
            <div className="mb-5 inline-flex -rotate-2 items-center border-2 border-[#1D221C] bg-[#F4E900] px-3 py-1 text-[#1D221C] shadow-[3px_3px_0_#E94E9B]">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] sm:text-xs">
                Surf magazine · busca de rua
              </span>
            </div>
            <h1 className="font-display max-w-[11ch] text-[clamp(3.5rem,9vw,7.4rem)] font-black uppercase leading-[0.78] tracking-[-0.045em] text-[#F7F6F2]">
              <span className="block">O mar</span>
              <span className="block text-[#B8E600]">encontra</span>
              <span className="block">a rua<span className="text-[#00D7E8]">.</span></span>
            </h1>
            <p className="mt-6 max-w-xl text-sm leading-relaxed text-[#F7F6F2]/80 sm:text-base">
              Surfwear e streetwear de verdade. Encontre sua peça, confira preço e tamanho e vá
              direto à loja.
            </p>

            <form onSubmit={handleSubmit} className="mt-7 max-w-2xl">
              <label htmlFor="hero-search-input" className="sr-only">
                Buscar marca, peça ou categoria
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#1D221C]"
                    aria-hidden="true"
                  />
                  <input
                    id="hero-search-input"
                    type="search"
                    value={query}
                    onChange={(e) => onQueryChange(e.target.value)}
                    placeholder="Buscar marca, bermuda, tênis..."
                    className="h-12 w-full rounded-sm border-2 border-[#F7F6F2] bg-[#F7F6F2] pl-11 pr-10 text-[15px] text-[#1D221C] placeholder:text-[#5C5B57] focus:outline-none focus:ring-4 focus:ring-[#00D7E8]/50 sm:h-[54px]"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => onQueryChange('')}
                      aria-label="Limpar busca"
                      className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer p-1 text-[#1D221C]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  className="h-12 border-2 border-[#F7F6F2] bg-[#B8E600] px-6 font-display text-lg font-extrabold uppercase tracking-wide text-[#1D221C] transition-transform hover:-translate-y-0.5 hover:bg-[#F4E900] focus-visible:outline-[#F7F6F2] sm:h-[54px]"
                >
                  Buscar peças
                </button>
              </div>
            </form>

            <ol className="mt-5 flex flex-wrap gap-x-4 gap-y-2 font-mono text-[10px] font-medium uppercase tracking-wide text-[#F7F6F2]/75 sm:text-[11px]">
              <li><span className="mr-1.5 text-[#B8E600]">01</span> Busque</li>
              <li><span className="mr-1.5 text-[#F4E900]">02</span> Combine categoria e tamanho</li>
              <li><span className="mr-1.5 text-[#00D7E8]">03</span> Compare e vá à loja</li>
            </ol>
          </div>

          <div className="relative mx-auto w-full max-w-[520px] lg:col-span-5 lg:max-w-none">
            <div className="absolute -inset-2 rotate-3 border-2 border-[#1D221C] bg-[#E94E9B] sm:-inset-3" aria-hidden="true" />
            <figure className="relative -rotate-2 border-[3px] border-[#F7F6F2] bg-[#F7F6F2] p-1 shadow-[8px_8px_0_#00D7E8] sm:p-2">
              <img
                src={hazePsychedelicArt}
                alt="Ilustração psicodélica de uma onda gigante e um sol sorridente em estilo de pôster de surf vintage"
                className="aspect-[1.24/1] w-full object-cover"
                fetchPriority="high"
              />
              <figcaption className="flex items-center justify-between gap-3 px-2 pb-1 pt-3 font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#1D221C] sm:text-[10px]">
                <span>Da costa à contracultura</span>
                <span className="bg-[#B8E600] px-1.5 py-1">HAZE / BR</span>
              </figcaption>
            </figure>
            <span className="absolute -bottom-4 -left-2 z-10 -rotate-6 border-2 border-[#1D221C] bg-[#F4E900] px-3 py-1 font-display text-sm font-black uppercase text-[#1D221C] shadow-[3px_3px_0_#1D221C] sm:-left-5 sm:text-base">
              Surf · rua · garimpo
            </span>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        <div className="mb-3 flex items-center justify-between gap-4 border-b-2 border-[#1D221C] pb-2">
          <p className="font-display text-xl font-black uppercase tracking-tight text-[#1D221C] sm:text-2xl">
            Garimpo em tempo real
          </p>
          <p className="font-mono text-right text-[9px] font-bold uppercase tracking-wider text-[#1D221C]/65 sm:text-[10px]">
            Catálogo brasileiro <span className="text-[#E94E9B]">●</span> preço + grade
          </p>
        </div>
        <div className="border-2 border-[#1D221C] bg-white p-3 shadow-[4px_4px_0_#B8E600] sm:p-5">
          <TaxonomyFilterBar
            departments={departments}
            totalCount={totalCount}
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

        {totalCount > 0 && (
          <p className="mt-4 text-[13px] text-[#5C5B57] tabular-nums">
            {filteredCount} {filteredCount === 1 ? 'peça disponível' : 'peças disponíveis'} no
            catálogo
            {selectedSizeSummary ? ` nos tamanhos ${selectedSizeSummary}` : ''}
          </p>
        )}
      </div>
    </section>
  );
}
