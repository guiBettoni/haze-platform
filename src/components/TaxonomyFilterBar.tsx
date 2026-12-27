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

export interface SubcategoryCount {
  key: Subcategory;
  count: number;
}

export interface DepartmentCount {
  key: Department;
  count: number;
  subcategories: SubcategoryCount[];
}

export interface BrandCount {
  key: string;
  count: number;
}

export interface SizeCount {
  size: string;
  count: number;
}

interface TaxonomyFilterBarProps {
  departments: DepartmentCount[];
  totalCount: number;
  activeDepartment: Department | null;
  activeSubcategories: string[];
  brands: BrandCount[];
  activeBrands: string[];
  availableSizes: Record<SizeGroup, SizeCount[]>;
  activeSizes: SizeSelection;
  onSelectDepartment: (department: Department | null) => void;
  onToggleSubcategory: (subcategory: Subcategory) => void;
  onClearSubcategories: () => void;
  onToggleBrand: (brand: string) => void;
  onToggleSize: (group: SizeGroup, size: string) => void;
  onClearSizes: (group?: SizeGroup) => void;
}

export function TaxonomyFilterBar({
  departments,
  totalCount,
  activeDepartment,
  activeSubcategories,
  brands,
  activeBrands,
  availableSizes,
  activeSizes,
  onSelectDepartment,
  onToggleSubcategory,
  onClearSubcategories,
  onToggleBrand,
  onToggleSize,
  onClearSizes,
}: TaxonomyFilterBarProps) {
  const allSubcategories = departments.flatMap((department) => department.subcategories);
  const visibleSubcategories = activeDepartment
    ? allSubcategories.filter(
        (subcategory) =>
          departments.find((department) => department.key === activeDepartment)?.subcategories.some(
            (entry) => entry.key === subcategory.key,
          ) || activeSubcategories.includes(subcategory.key),
      )
    : allSubcategories;
  const brandOptions = [
    ...brands,
    ...activeBrands
      .filter((brand) => !brands.some((option) => option.key === brand))
      .map((key) => ({ key, count: 0 })),
  ];

  return (
    <div className="space-y-4 text-[#181A18]">
      {departments.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <span className="text-xs font-medium shrink-0 sm:w-28">Departamento</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-pressed={activeDepartment === null}
              onClick={() => onSelectDepartment(null)}
              className={`h-9 px-3.5 text-[13px] font-medium rounded-xl border transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                activeDepartment === null
                  ? 'bg-[#B8E600] text-[#181A18] border-2 border-[#181A18] shadow-[3px_3px_0px_#181A18]'
                  : 'bg-[#FFFFFF] text-[#181A18] border-2 border-[#181A18] hover:bg-[#B8E600] hover:shadow-[3px_3px_0_#181A18]'
              }`}
            >
              Tudo <span className="ml-1.5 text-xs opacity-70">{totalCount}</span>
            </button>
            {departments.map((department) => {
              const selected = activeDepartment === department.key;
              return (
                <button
                  key={department.key}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelectDepartment(selected ? null : department.key)}
                  className={`h-9 px-3.5 text-[13px] font-medium rounded-xl border transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    selected
                      ? 'bg-[#B8E600] text-[#181A18] border-2 border-[#181A18] shadow-[3px_3px_0px_#181A18]'
                      : 'bg-[#FFFFFF] text-[#181A18] border-2 border-[#181A18] hover:bg-[#B8E600] hover:shadow-[3px_3px_0_#181A18]'
                  }`}
                >
                  {DEPARTMENT_LABELS[department.key]}
                  <span className="ml-1.5 text-xs opacity-70">{department.count}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {visibleSubcategories.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-start gap-2 pt-3 border-t border-[#181A18]/10">
          <span className="text-xs font-medium shrink-0 sm:w-28 sm:pt-2">Subcategorias</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {visibleSubcategories.map((subcategory) => {
              const selected = activeSubcategories.includes(subcategory.key);
              return (
                <button
                  key={subcategory.key}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onToggleSubcategory(subcategory.key)}
                  className={`h-8 px-3 text-xs font-medium rounded-xl border transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    selected
                      ? 'bg-[#00C2CB] text-[#181A18] border-[#181A18]/20 font-semibold'
                      : 'bg-transparent text-[#181A18] border-[#181A18]/15 hover:bg-[#F7F5EE]'
                  }`}
                >
                  {SUBCATEGORY_LABELS[subcategory.key]} ({subcategory.count})
                </button>
              );
            })}
            {activeSubcategories.length > 0 && (
              <button
                type="button"
                onClick={onClearSubcategories}
                className="ml-1 text-xs underline underline-offset-4 cursor-pointer"
              >
                Limpar subcategorias
              </button>
            )}
          </div>
        </div>
      )}

      {brandOptions.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-start gap-2 pt-3 border-t border-[#181A18]/10">
          <span className="text-xs font-medium shrink-0 sm:w-28 sm:pt-2">Marcas</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {brandOptions.map((brand) => {
              const selected = activeBrands.includes(brand.key);
              const disabled = brand.count === 0 && !selected;
              return (
                <button
                  key={brand.key}
                  type="button"
                  aria-pressed={selected}
                  disabled={disabled}
                  onClick={() => onToggleBrand(brand.key)}
                  className={`h-8 px-3 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap tabular-nums ${
                    selected
                      ? 'bg-[#00C2CB] text-[#181A18] border-[#181A18]/20 font-semibold cursor-pointer'
                      : disabled
                        ? 'bg-[#F7F5EE] text-[#181A18]/35 border-[#181A18]/10 cursor-not-allowed'
                        : 'bg-[#FFFFFF] text-[#181A18] border-2 border-[#181A18] hover:bg-[#B8E600] hover:shadow-[3px_3px_0_#181A18] cursor-pointer'
                  }`}
                >
                  {brand.key} ({brand.count})
                </button>
              );
            })}
          </div>
        </div>
      )}

      {SIZE_GROUP_ORDER.some((group) => availableSizes[group].length > 0 || activeSizes[group].length > 0) && (
        <div className="flex flex-col sm:flex-row sm:items-start gap-2 pt-3 border-t border-[#181A18]/10">
          <span className="text-xs font-medium shrink-0 sm:w-28 sm:pt-2">Tamanhos em estoque</span>
          <div className="min-w-0 flex-1 space-y-3">
            {SIZE_GROUP_ORDER.map((group) => {
              const options = [...availableSizes[group], ...activeSizes[group]
                .filter((size) => !availableSizes[group].some((option) => option.size === size))
                .map((size) => ({ size, count: 0 }))];
              if (options.length === 0) return null;
              return <div key={group} className="flex flex-wrap items-center gap-1.5">
                <span className="w-full text-[11px] font-medium text-[#181A18]/65">{SIZE_GROUP_LABELS[group]}</span>
                {options.map(({ size, count }) => {
                  const selected = activeSizes[group].includes(size);
                  const disabled = count === 0 && !selected;
                  return <button key={size} type="button" aria-pressed={selected} disabled={disabled}
                    onClick={() => onToggleSize(group, size)}
                    className={`min-w-[48px] h-9 px-2.5 text-xs font-medium rounded-xl border transition-colors tabular-nums whitespace-nowrap ${selected ? 'bg-[#00C2CB] text-[#181A18] border-[#181A18]/20 font-semibold cursor-pointer' : disabled ? 'bg-[#F7F5EE] text-[#181A18]/35 border-[#181A18]/10 cursor-not-allowed' : 'bg-[#FFFFFF] text-[#181A18] border-2 border-[#181A18] hover:bg-[#B8E600] hover:shadow-[3px_3px_0_#181A18] cursor-pointer'}`}>
                    {size} ({count})
                  </button>;
                })}
                {activeSizes[group].length > 0 && <button type="button" onClick={() => onClearSizes(group)} className="ml-1 text-xs underline underline-offset-4 cursor-pointer">Limpar</button>}
              </div>;
            })}
          </div>
        </div>
      )}
    </div>
  );
}
