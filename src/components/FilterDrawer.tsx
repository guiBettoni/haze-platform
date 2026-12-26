import { SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import {
  DEPARTMENT_LABELS,
  SIZE_GROUP_LABELS,
  SIZE_GROUP_ORDER,
  SUBCATEGORY_LABELS,
  type Department,
  type ProductGender,
  type SizeGroup,
  type SizeSelection,
  type Subcategory,
} from '../types';
import type { BrandCount, DepartmentCount, SizeCount } from './TaxonomyFilterBar';

interface FilterDrawerProps {
  open: boolean;
  onClose: () => void;
  count: number;
  departments: DepartmentCount[];
  brands: BrandCount[];
  availableSizes: Record<SizeGroup, SizeCount[]>;
  genderCounts: Record<ProductGender, number>;
  activeDepartment: Department | null;
  activeSubcategories: Subcategory[];
  activeBrands: string[];
  activeSizes: SizeSelection;
  activeGenders: ProductGender[];
  minPrice: number | null;
  maxPrice: number | null;
  priceBounds: { min: number; max: number };
  profileEditing: boolean;
  profileSizes: SizeSelection;
  profileGenders: ProductGender[];
  profileSizeOptions: Record<SizeGroup, SizeCount[]>;
  onSelectDepartment: (value: Department | null) => void;
  onToggleSubcategory: (value: Subcategory) => void;
  onToggleBrand: (value: string) => void;
  onToggleSize: (group: SizeGroup, value: string) => void;
  onToggleGender: (value: ProductGender) => void;
  onSetMinPrice: (value: number | null) => void;
  onSetMaxPrice: (value: number | null) => void;
  onClear: () => void;
  onToggleProfileSize: (group: SizeGroup, value: string) => void;
  onToggleProfileGender: (value: ProductGender) => void;
  onSaveProfile: () => void;
}

const GENDERS: ProductGender[] = ['feminino', 'masculino', 'unissex'];
const genderLabels: Record<ProductGender, string> = { feminino: 'Feminino', masculino: 'Masculino', unissex: 'Unissex' };

export function FilterDrawer(props: FilterDrawerProps) {
  const { open, onClose } = props;
  const panelRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const scrollY = window.scrollY;
    const previous = { position: document.body.style.position, top: document.body.style.top, width: document.body.style.width };
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = '100%';
    closeButtonRef.current?.focus();
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), summary, [tabindex="0"]',
      )).filter((element) => element.getClientRects().length > 0);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.position = previous.position;
      document.body.style.top = previous.top;
      document.body.style.width = previous.width;
      window.scrollTo({ top: scrollY, behavior: 'instant' });
    };
  }, [open, onClose]);

  if (!open) return null;

  const toggleButton = (selected: boolean, disabled: boolean, label: string, onClick: () => void, key: string) => (
    <button key={key} type="button" aria-pressed={selected} disabled={disabled} onClick={onClick}
      className={`min-h-12 rounded-lg border px-3 text-left text-sm font-medium transition-colors ${selected ? 'border-[#1D221C] bg-[#B8E600] text-[#1D221C]' : disabled ? 'cursor-not-allowed border-[#1D221C]/10 bg-[#F7F6F2] text-[#1D221C]/35' : 'border-[#1D221C]/15 bg-white text-[#1D221C] hover:border-[#1D221C]/50'}`}>
      {label}
    </button>
  );

  const subcategories = props.departments.flatMap((department) => department.subcategories);

  return (
    <div className="fixed inset-0 z-[60]" role="presentation">
      <button type="button" aria-label="Fechar filtros" onClick={onClose} className="absolute inset-0 bg-[#1D221C]/45 backdrop-blur-[2px]" />
      <section ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="filter-drawer-title"
        className="absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col overflow-hidden rounded-t-2xl border-2 border-b-0 border-[#1D221C] bg-[#F7F6F2] shadow-[0_-8px_32px_rgba(29,34,28,0.22)] lg:inset-y-0 lg:left-auto lg:right-0 lg:max-h-none lg:w-[min(520px,92vw)] lg:rounded-none lg:border-b-0 lg:border-r-0">
        <header className="flex shrink-0 items-center justify-between border-b-2 border-[#1D221C] bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
            <h2 id="filter-drawer-title" className="font-display text-xl font-black uppercase">{props.profileEditing ? 'Meu tamanho' : 'Filtrar peças'}</h2>
            <span className="-rotate-2 border border-[#1D221C] bg-[#F4E900] px-2 py-0.5 font-mono text-[10px] font-bold">HAZE / GARIMPO</span>
          </div>
          <button ref={closeButtonRef} type="button" onClick={onClose} aria-label="Fechar filtros" className="inline-flex h-12 w-12 items-center justify-center border-2 border-[#1D221C] bg-[#F7F6F2] hover:bg-[#B8E600]"><X className="h-5 w-5" /></button>
        </header>

        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
          {props.profileEditing && <section className="mb-3 border-2 border-[#1D221C] bg-white p-3 shadow-[3px_3px_0_#B8E600]">
            <div className="mb-2 flex items-center justify-between gap-2"><h3 className="font-display font-bold uppercase">Seu tamanho e gênero (opcional)</h3><button type="button" onClick={props.onSaveProfile} className="min-h-11 border-2 border-[#1D221C] bg-[#B8E600] px-3 text-xs font-bold uppercase">Salvar</button></div>
            {SIZE_GROUP_ORDER.map((group) => { const options = [...props.profileSizeOptions[group], ...props.profileSizes[group].filter((size) => !props.profileSizeOptions[group].some((option) => option.size === size)).map((size) => ({ size, count: 0 }))]; return <div key={group} className="mb-3"><p className="mb-1 text-xs font-semibold">{SIZE_GROUP_LABELS[group]}</p><div className="flex flex-wrap gap-2">{options.map(({ size, count }) => toggleButton(props.profileSizes[group].includes(size), count === 0 && !props.profileSizes[group].includes(size), `${size} (${count})`, () => props.onToggleProfileSize(group, size), `profile-${group}-${size}`))}</div></div>; })}
            <p className="mb-1 text-xs font-semibold">Gênero</p><div className="flex flex-wrap gap-2">{GENDERS.map((gender) => toggleButton(props.profileGenders.includes(gender), false, genderLabels[gender], () => props.onToggleProfileGender(gender), `profile-gender-${gender}`))}</div>
            <p className="mt-2 text-xs text-[#5C5B57]">O perfil só filtra quando “Meu tamanho” estiver ligado.</p>
          </section>}

          <details open className="group border-b border-[#1D221C]/15 py-2"><summary className="min-h-12 cursor-pointer py-3 font-display text-lg font-bold uppercase">Departamento</summary><div className="grid grid-cols-2 gap-2 pb-3">
            {toggleButton(props.activeDepartment === null, false, `Todos (${props.count})`, () => props.onSelectDepartment(null), 'all-depts')}
            {props.departments.map(({ key, count }) => toggleButton(props.activeDepartment === key, count === 0 && props.activeDepartment !== key, `${DEPARTMENT_LABELS[key]} (${count})`, () => props.onSelectDepartment(props.activeDepartment === key ? null : key), `dept-${key}`))}
          </div></details>
          <details className="group border-b border-[#1D221C]/15 py-2"><summary className="min-h-12 cursor-pointer py-3 font-display text-lg font-bold uppercase">Categoria</summary><div className="grid grid-cols-2 gap-2 pb-3">
            {subcategories.map(({ key, count }) => toggleButton(props.activeSubcategories.includes(key), count === 0 && !props.activeSubcategories.includes(key), `${SUBCATEGORY_LABELS[key]} (${count})`, () => props.onToggleSubcategory(key), `sub-${key}`))}
          </div></details>
          <details className="group border-b border-[#1D221C]/15 py-2"><summary className="min-h-12 cursor-pointer py-3 font-display text-lg font-bold uppercase">Marca</summary><div className="grid grid-cols-2 gap-2 pb-3">
            {[...props.brands, ...props.activeBrands.filter((brand) => !props.brands.some((option) => option.key === brand)).map((key) => ({ key, count: 0 }))].map(({ key, count }) => toggleButton(props.activeBrands.includes(key), count === 0 && !props.activeBrands.includes(key), `${key} (${count})`, () => props.onToggleBrand(key), `brand-${key}`))}
          </div></details>
          <details className="group border-b border-[#1D221C]/15 py-2"><summary className="min-h-12 cursor-pointer py-3 font-display text-lg font-bold uppercase">Tamanho</summary><div className="space-y-3 pb-3">
            {SIZE_GROUP_ORDER.map((group) => { const options = [...props.availableSizes[group], ...props.activeSizes[group].filter((size) => !props.availableSizes[group].some((option) => option.size === size)).map((size) => ({ size, count: 0 }))]; return <div key={group}><p className="mb-1 text-xs font-semibold">{SIZE_GROUP_LABELS[group]}</p><div className="flex flex-wrap gap-2">{options.map(({ size, count }) => toggleButton(props.activeSizes[group].includes(size), count === 0 && !props.activeSizes[group].includes(size), `${size} (${count})`, () => props.onToggleSize(group, size), `size-${group}-${size}`))}</div></div>; })}
          </div></details>
          <details className="group border-b border-[#1D221C]/15 py-2"><summary className="min-h-12 cursor-pointer py-3 font-display text-lg font-bold uppercase">Gênero</summary><div className="flex flex-wrap gap-2 pb-3">
            {GENDERS.map((gender) => toggleButton(props.activeGenders.includes(gender), props.genderCounts[gender] === 0 && !props.activeGenders.includes(gender), `${genderLabels[gender]} (${props.genderCounts[gender]})`, () => props.onToggleGender(gender), `gender-${gender}`))}
          </div></details>
          <details className="group border-b border-[#1D221C]/15 py-2"><summary className="min-h-12 cursor-pointer py-3 font-display text-lg font-bold uppercase">Preço</summary><div className="grid grid-cols-2 gap-3 pb-3">
            <label className="text-xs font-semibold">Mínimo<input type="number" min={props.priceBounds.min} max={props.priceBounds.max} value={props.minPrice ?? ''} onChange={(event) => props.onSetMinPrice(event.target.value ? Number(event.target.value) : null)} className="mt-1 h-12 w-full border border-[#1D221C]/25 bg-white px-3 text-base" /></label>
            <label className="text-xs font-semibold">Máximo<input type="number" min={props.priceBounds.min} max={props.priceBounds.max} value={props.maxPrice ?? ''} onChange={(event) => props.onSetMaxPrice(event.target.value ? Number(event.target.value) : null)} className="mt-1 h-12 w-full border border-[#1D221C]/25 bg-white px-3 text-base" /></label>
          </div></details>
        </div>

        <footer className="grid shrink-0 grid-cols-2 gap-3 border-t-2 border-[#1D221C] bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          <button type="button" onClick={props.onClear} className="min-h-12 border-2 border-[#1D221C] bg-[#F7F6F2] px-4 font-bold uppercase">Limpar</button>
          <button type="button" onClick={onClose} className="min-h-12 border-2 border-[#1D221C] bg-[#B8E600] px-4 font-bold uppercase">Ver {props.count} peças</button>
        </footer>
      </section>
    </div>
  );
}
