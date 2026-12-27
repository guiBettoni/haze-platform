import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import {
  DEPARTMENT_LABELS,
  SIZE_GROUP_LABELS,
  SIZE_GROUP_ORDER,
  SUBCATEGORY_LABELS,
  type Department,
  type SizeGroup,
  type SizeSelection,
  type Subcategory,
} from '../types';
import type { BrandCount, DepartmentCount, SizeCount } from './TaxonomyFilterBar';

interface QuickFilterBarProps {
  sizes: Record<SizeGroup, SizeCount[]>;
  activeSizes: SizeSelection;
  onToggleSize: (group: SizeGroup, size: string) => void;
  departments: DepartmentCount[];
  brands: BrandCount[];
  activeDepartment: Department | null;
  activeSubcategories: Subcategory[];
  activeBrands: string[];
  onSelectDepartment: (department: Department | null) => void;
  onToggleSubcategory: (subcategory: Subcategory) => void;
  onToggleBrand: (brand: string) => void;
  onOpenMenuChange?: (isOpen: boolean) => void;
}

type FilterMenu = 'department' | 'category' | 'size' | 'brand' | null;

export function QuickFilterBar({
  sizes,
  activeSizes,
  onToggleSize,
  departments,
  brands,
  activeDepartment,
  activeSubcategories,
  activeBrands,
  onSelectDepartment,
  onToggleSubcategory,
  onToggleBrand,
  onOpenMenuChange,
}: QuickFilterBarProps) {
  const [openMenu, setOpenMenu] = useState<FilterMenu>(null);
  const [brandSearch, setBrandSearch] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const brandSearchRef = useRef<HTMLInputElement>(null);

  const categoryOptions = departments
    .filter(({ key }) => activeDepartment === null || key === activeDepartment)
    .flatMap(({ subcategories }) => subcategories);
  const filteredBrandOptions = useMemo(() => {
    const needle = brandSearch.trim().toLocaleLowerCase('pt-BR');
    const brandOptions = [
      ...brands,
      ...activeBrands.filter((brand) => !brands.some((option) => option.key === brand)).map((key) => ({ key, count: 0 })),
    ].sort((a, b) => Number(b.count > 0) - Number(a.count > 0) || b.count - a.count || a.key.localeCompare(b.key, 'pt-BR'));
    const matchedBrands = needle ? brandOptions.filter(({ key }) => key.toLocaleLowerCase('pt-BR').includes(needle)) : brandOptions;
    return matchedBrands;
  }, [brands, activeBrands, brandSearch]);

  useEffect(() => {
    onOpenMenuChange?.(openMenu !== null);
    if (openMenu !== 'brand') return;
    brandSearchRef.current?.focus();
  }, [openMenu, onOpenMenuChange]);

  useEffect(() => {
    if (!openMenu) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenMenu(null);
    };
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpenMenu(null);
    };
    document.addEventListener('keydown', closeOnEscape);
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => {
      document.removeEventListener('keydown', closeOnEscape);
      document.removeEventListener('mousedown', closeOnOutsideClick);
    };
  }, [openMenu]);

  const activeDepartmentLabel = activeDepartment ? DEPARTMENT_LABELS[activeDepartment] : '';
  const activeCategoryLabels = activeSubcategories.map((key) => SUBCATEGORY_LABELS[key]);
  const activeBrandLabels = activeBrands;
  const categorySummary = activeCategoryLabels.length ? `${activeCategoryLabels[0]}${activeCategoryLabels.length > 1 ? ` +${activeCategoryLabels.length - 1}` : ''}` : '';
  const brandSummary = activeBrandLabels.length ? `${activeBrandLabels[0]}${activeBrandLabels.length > 1 ? ` +${activeBrandLabels.length - 1}` : ''}` : '';
  const selectedSizesList = SIZE_GROUP_ORDER.flatMap((group) =>
    activeSizes[group].map((size) => ({ group, size })),
  );
  const sizeSummary = selectedSizesList.length
    ? `${selectedSizesList[0].size}${selectedSizesList.length > 1 ? ` +${selectedSizesList.length - 1}` : ''}`
    : '';
  const triggerClass = (active: boolean) =>
    `inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded border px-2.5 py-1 font-mono text-[11px] uppercase ${
      active
        ? 'border-2 border-[#181A18] bg-[#B8E600] font-black text-[#181A18] shadow-[2px_2px_0px_#181A18] cursor-pointer'
        : 'border-[1.5px] border-[#181A18] bg-white font-bold text-[#181A18] shadow-[2px_2px_0px_#181A18] hover:bg-[#00C2CB]/20 cursor-pointer'
    }`;

  const optionClass = (active: boolean, disabled: boolean) =>
    `flex w-full items-center justify-between gap-3 rounded border px-2 py-1.5 text-left font-mono text-[11px] uppercase transition-colors ${
      disabled
        ? 'min-h-[38px] cursor-not-allowed border-transparent text-[#181A18]/35 sm:min-h-0'
        : active
          ? 'min-h-[38px] border-[#181A18] bg-[#B8E600] font-black text-[#181A18] sm:min-h-0'
          : 'min-h-[38px] border-transparent bg-white text-[#181A18] hover:border-[#181A18]/30 hover:bg-[#00C2CB]/15 cursor-pointer sm:min-h-0'
    }`;

  const countBadge = (count: number, active: boolean) => (
    <span className={`shrink-0 rounded border px-1 text-[10px] ${active ? 'border-[#181A18] bg-white text-[#181A18]' : 'border-[#181A18]/20 bg-[#F7F5EE] text-[#181A18]/60'}`}>{count}</span>
  );

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!openMenu) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const options = Array.from(rootRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]:not([disabled])') ?? []);
      if (options.length === 0) return;
      event.preventDefault();
      const currentIndex = options.indexOf(document.activeElement as HTMLButtonElement);
      const nextIndex = currentIndex < 0
        ? (event.key === 'ArrowDown' ? 0 : options.length - 1)
        : (currentIndex + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
      options[nextIndex].focus();
      return;
    }
    if (event.key === 'Enter' && document.activeElement === brandSearchRef.current) {
      const firstOption = rootRef.current?.querySelector<HTMLButtonElement>('[role="option"]:not([disabled])');
      if (firstOption) {
        event.preventDefault();
        firstOption.click();
      }
    }
  };

  return (
    <div ref={rootRef} role="region" onKeyDown={handleMenuKeyDown} className="relative flex min-w-0 items-center gap-2" aria-label="Filtros rápidos do catálogo">
      <div className="relative shrink-0">
        <button type="button" aria-expanded={openMenu === 'department'} aria-haspopup="listbox" onClick={() => setOpenMenu(openMenu === 'department' ? null : 'department')} className={`${triggerClass(Boolean(activeDepartment))} min-h-[38px] sm:min-h-0`}>
          Depto{activeDepartmentLabel ? `: ${activeDepartmentLabel}` : ''}
          {activeDepartment && <span onClick={(event) => { event.stopPropagation(); onSelectDepartment(null); setOpenMenu(null); }} className="ml-0.5 font-black" aria-label="Limpar departamento">×</span>}
          {!activeDepartment && <ChevronDown className="h-3 w-3" aria-hidden="true" />}
        </button>
        {openMenu === 'department' && <div role="listbox" aria-label="Selecionar departamento" className="absolute left-0 top-full z-40 mt-1.5 max-h-72 min-w-[240px] max-w-[340px] overflow-y-auto rounded-lg border-2 border-[#181A18] bg-[#FAF8F5] p-2.5 shadow-[5px_5px_0px_#181A18]">
          <button type="button" role="option" aria-selected={activeDepartment === null} onClick={() => { onSelectDepartment(null); setOpenMenu(null); }} className={optionClass(activeDepartment === null, false)}>Todos os departamentos{countBadge(departments.reduce((total, item) => total + item.count, 0), activeDepartment === null)}</button>
          {departments.map(({ key, count }) => <button key={key} type="button" role="option" aria-selected={activeDepartment === key} disabled={count === 0 && activeDepartment !== key} onClick={() => { onSelectDepartment(activeDepartment === key ? null : key); setOpenMenu(null); }} className={optionClass(activeDepartment === key, count === 0 && activeDepartment !== key)}>{DEPARTMENT_LABELS[key]}{countBadge(count, activeDepartment === key)}</button>)}
        </div>}
      </div>

      <div className="relative shrink-0">
        <button type="button" aria-expanded={openMenu === 'category'} aria-haspopup="listbox" onClick={() => setOpenMenu(openMenu === 'category' ? null : 'category')} className={`${triggerClass(activeSubcategories.length > 0)} min-h-[38px] sm:min-h-0`}>
          Categoria{categorySummary ? `: ${categorySummary}` : ''}
          {activeSubcategories.length > 0 ? <span onClick={(event) => { event.stopPropagation(); activeSubcategories.forEach(onToggleSubcategory); setOpenMenu(null); }} className="ml-0.5 font-black" aria-label="Limpar categorias">×</span> : <ChevronDown className="h-3 w-3" aria-hidden="true" />}
        </button>
        {openMenu === 'category' && <div role="listbox" aria-label="Selecionar categorias" aria-multiselectable="true" className="absolute left-0 top-full z-40 mt-1.5 max-h-72 min-w-[240px] max-w-[340px] overflow-y-auto rounded-lg border-2 border-[#181A18] bg-[#FAF8F5] p-2.5 shadow-[5px_5px_0px_#181A18]">
          {categoryOptions.map(({ key, count }) => { const active = activeSubcategories.includes(key); const disabled = count === 0 && !active; return <button key={key} type="button" role="option" aria-selected={active} disabled={disabled} onClick={() => onToggleSubcategory(key)} className={optionClass(active, disabled)}>{SUBCATEGORY_LABELS[key]}{countBadge(count, active)}</button>; })}
          {categoryOptions.length === 0 && <p className="px-2 py-3 font-mono text-[11px] uppercase text-[#181A18]/60">Sem categorias disponíveis</p>}
        </div>}
      </div>
            <div className="relative shrink-0">
        <button
          type="button"
          aria-expanded={openMenu === 'size'}
          aria-haspopup="listbox"
          onClick={() => setOpenMenu(openMenu === 'size' ? null : 'size')}
          className={`${triggerClass(selectedSizesList.length > 0)} min-h-[38px] sm:min-h-0`}
        >
          Tamanho{sizeSummary ? `: ${sizeSummary}` : ''}
          {selectedSizesList.length > 0 ? (
            <span
              onClick={(event) => {
                event.stopPropagation();
                selectedSizesList.forEach(({ group, size }) => onToggleSize(group, size));
                setOpenMenu(null);
              }}
              className="ml-0.5 font-black"
              aria-label="Limpar tamanhos"
            >
              ×
            </span>
          ) : (
            <ChevronDown className="h-3 w-3" aria-hidden="true" />
          )}
        </button>
        {openMenu === 'size' && (
          <div role="listbox" aria-label="Selecionar tamanhos" aria-multiselectable="true" className="absolute left-0 top-full z-40 mt-1.5 max-h-80 min-w-[260px] max-w-[340px] overflow-y-auto rounded-lg border-2 border-[#181A18] bg-[#FAF8F5] p-2.5 shadow-[5px_5px_0px_#181A18]">
            {SIZE_GROUP_ORDER.map((group) => {
              const groupOptions = sizes[group] ?? [];
              if (groupOptions.length === 0) return null;
              return (
                <div key={group} className="mb-2.5 last:mb-0">
                  <p className="mb-1.5 font-mono text-[10px] font-black uppercase tracking-wider text-[#181A18]/60">
                    {SIZE_GROUP_LABELS[group]}
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {groupOptions.map(({ size, count }) => {
                      const active = activeSizes[group].includes(size);
                      const disabled = count === 0 && !active;
                      return (
                        <button
                          key={`${group}-${size}`}
                          type="button"
                          role="option"
                          aria-selected={active}
                          disabled={disabled}
                          onClick={() => onToggleSize(group, size)}
                          className={`flex flex-col items-center justify-center rounded border py-1 font-mono text-[11px] uppercase transition-colors ${
                            disabled
                              ? 'cursor-not-allowed border-transparent text-[#181A18]/30'
                              : active
                                ? 'border-[#181A18] bg-[#B8E600] font-black text-[#181A18] shadow-[1px_1px_0px_#181A18]'
                                : 'border-[#181A18]/30 bg-white font-bold text-[#181A18] hover:border-[#181A18] hover:bg-[#00C2CB]/20 cursor-pointer'
                          }`}
                        >
                          <span>{size}</span>
                          <span className="text-[9px] opacity-60">{count}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      
      

      <div className="relative shrink-0">
        <button type="button" aria-expanded={openMenu === 'brand'} aria-haspopup="listbox" onClick={() => { const opening = openMenu !== 'brand'; setBrandSearch(''); setOpenMenu(opening ? 'brand' : null); }} className={`${triggerClass(activeBrands.length > 0)} min-h-[38px] sm:min-h-0`}>
          Marca{brandSummary ? `: ${brandSummary}` : ''}
          {activeBrands.length > 0 ? <span onClick={(event) => { event.stopPropagation(); activeBrands.forEach(onToggleBrand); setOpenMenu(null); }} className="ml-0.5 font-black" aria-label="Limpar marcas">×</span> : <ChevronDown className="h-3 w-3" aria-hidden="true" />}
        </button>
        {openMenu === 'brand' && <div role="listbox" aria-label="Selecionar marcas" aria-multiselectable="true" className="absolute left-0 top-full z-40 mt-1.5 max-h-80 min-w-[240px] max-w-[340px] overflow-y-auto rounded-lg border-2 border-[#181A18] bg-[#FAF8F5] p-2.5 shadow-[5px_5px_0px_#181A18]">
          <label className="mb-2 flex min-h-[38px] items-center gap-2 rounded border-[1.5px] border-[#181A18] bg-white px-2 py-1.5"><Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><input ref={brandSearchRef} value={brandSearch} onChange={(event) => setBrandSearch(event.target.value)} placeholder="Buscar marca" aria-label="Buscar marca" className="min-w-0 flex-1 bg-transparent font-mono text-[11px] uppercase outline-none placeholder:text-[#181A18]/45" /></label>
          {filteredBrandOptions.map(({ key, count }) => { const active = activeBrands.includes(key); const disabled = count === 0 && !active; return <button key={key} type="button" role="option" aria-selected={active} disabled={disabled} onClick={() => onToggleBrand(key)} className={optionClass(active, disabled)}>{key}{countBadge(count, active)}</button>; })}
          {filteredBrandOptions.length === 0 && <p className="px-2 py-3 font-mono text-[11px] uppercase text-[#181A18]/60">Nenhuma marca encontrada</p>}
        </div>}
      </div>
    </div>
  );
}