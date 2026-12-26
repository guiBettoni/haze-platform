import {
  DEPARTMENT_LABELS,
  SUBCATEGORY_LABELS,
  type Department,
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

interface TaxonomyFilterBarProps {
  departments: DepartmentCount[];
  totalCount: number;
  activeDepartment: Department | null;
  activeSubcategory: Subcategory | null;
  availableSizes: string[];
  activeSize: string;
  onSelectDepartment: (department: Department | null) => void;
  onSelectSubcategory: (subcategory: Subcategory | null) => void;
  onSelectSize: (size: string) => void;
}

export function TaxonomyFilterBar({
  departments,
  totalCount,
  activeDepartment,
  activeSubcategory,
  availableSizes,
  activeSize,
  onSelectDepartment,
  onSelectSubcategory,
  onSelectSize,
}: TaxonomyFilterBarProps) {
  const selectedDeptEntry = activeDepartment
    ? departments.find((d) => d.key === activeDepartment) ?? null
    : null;

  return (
    <div className="space-y-4">
      {/* Level 1: Department */}
      {departments.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <span className="text-xs font-medium text-[#5C5B57] shrink-0 sm:w-28">
            Departamento
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-pressed={activeDepartment === null}
              onClick={() => onSelectDepartment(null)}
              className={`h-9 px-3.5 text-[13px] font-medium rounded-full border transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                activeDepartment === null
                  ? 'bg-[#141413] text-[#F7F6F2] border-[#141413]'
                  : 'bg-white text-[#141413] border-[#E4E2DA] hover:border-[#141413]/40'
              }`}
            >
              Tudo
              {totalCount > 0 && (
                <span
                  className={`ml-1.5 text-xs ${
                    activeDepartment === null ? 'text-[#F7F6F2]/75' : 'text-[#5C5B57]'
                  }`}
                >
                  {totalCount}
                </span>
              )}
            </button>

            {departments.map((dept) => {
              const isActive = activeDepartment === dept.key;
              return (
                <button
                  key={dept.key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onSelectDepartment(isActive ? null : dept.key)}
                  className={`h-9 px-3.5 text-[13px] font-medium rounded-full border transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    isActive
                      ? 'bg-[#141413] text-[#F7F6F2] border-[#141413]'
                      : 'bg-white text-[#141413] border-[#E4E2DA] hover:border-[#141413]/40'
                  }`}
                >
                  {DEPARTMENT_LABELS[dept.key]}
                  <span
                    className={`ml-1.5 text-xs ${
                      isActive ? 'text-[#F7F6F2]/75' : 'text-[#5C5B57]'
                    }`}
                  >
                    {dept.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Level 2: Subcategory (only revealed when a department with real items is active) */}
      {selectedDeptEntry && selectedDeptEntry.subcategories.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-3 border-t border-[#E4E2DA]">
          <span className="text-xs font-medium text-[#5C5B57] shrink-0 sm:w-28">
            Subcategoria
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-pressed={activeSubcategory === null}
              onClick={() => onSelectSubcategory(null)}
              className={`h-8 px-3 text-xs font-medium rounded-full border transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                activeSubcategory === null
                  ? 'bg-[#EFECE6] text-[#141413] border-[#141413]/40 font-semibold'
                  : 'bg-transparent text-[#5C5B57] border-[#E4E2DA] hover:text-[#141413] hover:border-[#141413]/30'
              }`}
            >
              Todas ({selectedDeptEntry.count})
            </button>

            {selectedDeptEntry.subcategories.map((sub) => {
              const isActive = activeSubcategory === sub.key;
              return (
                <button
                  key={sub.key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onSelectSubcategory(isActive ? null : sub.key)}
                  className={`h-8 px-3 text-xs font-medium rounded-full border transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    isActive
                      ? 'bg-[#B8E600] text-[#141413] border-[#141413]/20 font-semibold'
                      : 'bg-transparent text-[#141413] border-[#E4E2DA] hover:bg-[#EFECE6]'
                  }`}
                >
                  {SUBCATEGORY_LABELS[sub.key]} ({sub.count})
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Orthogonal Size Filter — dynamically computed from active category scope */}
      {availableSizes.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-3 border-t border-[#E4E2DA]">
          <span className="text-xs font-medium text-[#5C5B57] shrink-0 sm:w-28">
            Seu tamanho:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {availableSizes.map((size) => {
              const isSelected = activeSize.toUpperCase() === size.toUpperCase();
              return (
                <button
                  key={size}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectSize(isSelected ? '' : size)}
                  className={`min-w-[38px] h-9 px-2.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#B8E600] text-[#141413] border-[#96BD00] font-semibold'
                      : 'bg-white text-[#141413] border-[#E4E2DA] hover:border-[#141413]/40'
                  }`}
                >
                  {size}
                </button>
              );
            })}
            {activeSize && (
              <button
                type="button"
                onClick={() => onSelectSize('')}
                className="ml-1.5 text-xs text-[#5C5B57] underline underline-offset-4 hover:text-[#141413] cursor-pointer whitespace-nowrap"
              >
                Limpar tamanho
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
