import { Search, X, Zap } from 'lucide-react';
import type { FormEvent } from 'react';
import { DEPARTMENT_LABELS, type Department } from '../types';
import hazePsychedelicArt from '../assets/images/haze_psychedelic_art_1798302445397.jpg';
import type { DepartmentCount } from './TaxonomyFilterBar';

const QUICK_SEARCHES = [
  { label: '[ LOST ]', query: 'lost' },
  { label: '[ HURLEY ]', query: 'hurley' },
  { label: '[ MCD ]', query: 'mcd' },
  { label: '[ VANS ]', query: 'vans' },
  { label: '[ OFERTAS ]', query: 'promo' },
] as const;

interface HeroSearchProps {
  query: string;
  departments: DepartmentCount[];
  activeDepartment: Department | null;
  totalCount: number;
  filteredCount: number;
  onQueryChange: (value: string) => void;
  onSelectDepartment: (department: Department | null) => void;
  onSubmitSearch: () => void;
}

export function HeroSearch({
  query,
  departments,
  activeDepartment,
  totalCount,
  filteredCount,
  onQueryChange,
  onSelectDepartment,
  onSubmitSearch,
}: HeroSearchProps) {
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmitSearch();
  };

  return (
    <>
      <section className="bg-[#F7F5EE] text-[#181A18]">
        <div className="mx-auto grid max-w-[1320px] grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-2 lg:px-10 lg:py-20">
          <div className="min-w-0">
            <span className="mb-4 inline-block -rotate-1 rounded-full border-2 border-[#181A18] bg-[#FFE600] px-3.5 py-1 font-mono text-xs font-bold uppercase text-[#181A18] shadow-[2px_2px_0px_#181A18]">
              {'SKATE & SURF UNDERGROUND \u2022 BRASIL'}
            </span>
            <h1 className="font-display text-5xl font-black uppercase leading-[0.95] tracking-tight text-[#181A18] md:text-6xl">
              <span className="block">SEM VITRINE</span>
              <span className="mt-2 inline-block -rotate-1 rounded-md border-2 border-[#181A18] bg-[#B8E600] px-3 py-1 shadow-[4px_4px_0px_#181A18]">
                DE SHOPPING.
              </span>
            </h1>
            <p className="mt-5 max-w-lg text-base font-medium leading-relaxed text-[#181A18]/85 md:text-lg">
              {'O buscador real de surfwear e skate. Estoque vivo das lojas, filtro por tamanho e pre\u00e7o sem enrola\u00e7\u00e3o.'}
            </p>

            <form onSubmit={handleSubmit} className="mt-6 flex max-w-lg flex-col gap-2.5 sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#181A18]" aria-hidden="true" />
                <label htmlFor="hero-search-input" className="sr-only">{'Buscar marca, pe\u00e7a ou categoria'}</label>
                <input
                  id="hero-search-input"
                  type="search"
                  value={query}
                  onChange={(event) => onQueryChange(event.target.value)}
                  placeholder={'Ex: Boardshort Lost, T\u00eanis DC, Camiseta MCD...'}
                  className="h-12 w-full rounded-lg border-2 border-[#181A18] bg-white px-4 pl-11 font-sans text-sm font-medium text-[#181A18] shadow-[4px_4px_0px_#181A18] placeholder:text-[#181A18]/55 focus:outline-none focus:ring-2 focus:ring-[#00C2CB]"
                />
                {query && (
                  <button type="button" onClick={() => onQueryChange('')} aria-label="Limpar busca" className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#181A18]">
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <button type="submit" className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border-2 border-[#181A18] bg-[#FF5E1A] px-6 font-display text-sm font-black uppercase text-white shadow-[4px_4px_0px_#181A18] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_#181A18]">
                Garimpar <Zap className="h-4 w-4 fill-current" aria-hidden="true" />
              </button>
            </form>

            <div className="mt-5 flex flex-wrap gap-2" aria-label="Atalhos de busca">
              {QUICK_SEARCHES.map((item) => (
                <button key={item.label} type="button" onClick={() => { onQueryChange(item.query); onSubmitSearch(); }} className="rounded-full border-2 border-[#181A18] bg-white px-3.5 py-1 font-mono text-xs font-bold uppercase text-[#181A18] shadow-[2px_2px_0px_#181A18] transition-colors hover:bg-[#00C2CB] cursor-pointer">
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <figure className="relative mx-auto w-[min(86vw,480px)] lg:w-full lg:max-w-[520px]">
            <div className="absolute inset-3 -rotate-3 rounded-[40%_60%_70%_30%/40%_50%_60%_50%] border-2 border-[#181A18] haze-surf-blob bg-gradient-to-tr from-[#00C2CB] via-[#00C2CB] to-[#B8E600] p-4 shadow-[8px_8px_0px_#181A18]" aria-hidden="true" />
            <div className="relative mx-4 my-5 rotate-2 rounded-xl border-2 border-[#181A18] bg-white p-3 shadow-[4px_4px_0px_#181A18]">
              <span className="absolute -left-4 -top-3 z-10 h-7 w-24 -rotate-12 border border-[#181A18]/30 bg-[#FFE600]/85" aria-hidden="true" />
              <span className="absolute -bottom-3 -right-3 z-10 h-7 w-20 rotate-12 border border-[#181A18]/30 bg-[#FFE600]/85" aria-hidden="true" />
              <img src={hazePsychedelicArt} alt={'Ilustra\u00e7\u00e3o de uma onda gigante e um sol sorridente em estilo surf art'} className="aspect-[1.08/1] w-full rounded-lg border-2 border-[#181A18] object-cover" fetchPriority="high" />
              <figcaption className="flex items-center justify-between gap-2 px-1 pb-1 pt-3 font-mono text-[10px] font-bold uppercase tracking-wide text-[#181A18]">
                <span>HAZE / ACERVO DE RUA</span><span className="rounded bg-[#00C2CB] px-2 py-1">SURF ART</span>
              </figcaption>
            </div>
            <span className="absolute -bottom-3 -left-2 z-20 -rotate-3 rounded-md border-2 border-[#181A18] bg-[#FF1E8A] px-3 py-1 font-display text-xs uppercase text-white shadow-[3px_3px_0px_#181A18]">SEM FRESCURA</span>
            <span className="absolute -bottom-3 -right-2 z-20 rotate-3 rounded-full border-2 border-[#181A18] bg-[#FFE600] px-3.5 py-1.5 font-mono text-xs font-bold text-[#181A18] shadow-[3px_3px_0px_#181A18]">
              {'+'}{totalCount.toLocaleString('pt-BR')}{' PE\u00c7AS'}
            </span>
          </figure>
        </div>
      </section>

      <div className="-mb-px block w-full overflow-hidden bg-[#F7F5EE] leading-none">
        <svg viewBox="0 0 1440 90" fill="none" xmlns="http://www.w3.org/2000/svg" className="block h-12 w-full md:h-16" aria-hidden="true" preserveAspectRatio="none">
          <path d="M0 45C240 95 480 -5 720 45C960 95 1200 -5 1440 45V90H0V45Z" fill="#00C2CB" stroke="#181A18" strokeWidth="4" />
        </svg>
      </div>

      <section className="border-b-2 border-[#181A18] bg-[#00C2CB] py-8">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="font-display text-xl font-black uppercase tracking-tight text-[#181A18] sm:text-2xl">Departamentos</h2>
            <p className="font-mono text-[10px] font-bold uppercase text-[#181A18]/75">{'ESTOQUE VIVO \u2022'} {filteredCount} {'PE\u00c7AS NO ACERVO'}</p>
          </div>
          <div className="no-scrollbar flex gap-2 overflow-x-auto py-2" aria-label="Filtros por departamento">
            {departments.map(({ key, count }) => {
              const selected = activeDepartment === key;
              return (
                <button key={key} type="button" aria-pressed={selected} onClick={() => onSelectDepartment(selected ? null : key)} className={`inline-flex min-h-12 shrink-0 items-center gap-3 rounded-xl border-2 border-[#181A18] px-4 py-2.5 font-mono text-xs font-bold uppercase shadow-[3px_3px_0px_#181A18] transition-colors hover:bg-[#FFE600] active:bg-[#B8E600] cursor-pointer ${selected ? 'bg-[#B8E600] text-[#181A18]' : 'bg-white text-[#181A18]'}`}>
                  <span>{DEPARTMENT_LABELS[key]}</span>
                  <span className="rounded-lg border border-[#181A18] bg-[#F7F5EE] px-1.5 py-0.5 font-mono text-[10px]">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
