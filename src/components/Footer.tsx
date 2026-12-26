import { DEPARTMENT_LABELS, type Department } from '../types';
import type { DepartmentCount } from './TaxonomyFilterBar';

interface FooterProps {
  departments: DepartmentCount[];
  onJumpSection: (sectionId: string) => void;
  onSelectDepartment: (department: Department) => void;
}

export function Footer({
  departments,
  onJumpSection,
  onSelectDepartment,
}: FooterProps) {
  return (
    <footer className="bg-[#F7F6F2] text-[#141413]">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-12 grid grid-cols-1 sm:grid-cols-12 gap-8">
        <div className="sm:col-span-6">
          <p className="font-display font-extrabold text-xl tracking-[-0.04em] text-[#141413] mb-2">
            HAZE
          </p>
          <p className="text-sm text-[#5C5B57] leading-relaxed max-w-sm">
            Compare preços e estoque real de surfwear e streetwear nas lojas oficiais e surf shops
            brasileiras.
          </p>
        </div>

        <div className="sm:col-span-3">
          <p className="text-xs font-semibold text-[#141413] mb-3">
            Departamentos
          </p>
          <div className="flex flex-col gap-2 text-sm text-[#5C5B57] items-start">
            <button
              type="button"
              onClick={() => onJumpSection('garimpos')}
              className="hover:text-[#141413] transition-colors cursor-pointer"
            >
              Catálogo completo
            </button>
            {departments.map((dept) => (
              <button
                key={dept.key}
                type="button"
                onClick={() => onSelectDepartment(dept.key)}
                className="hover:text-[#141413] transition-colors cursor-pointer"
              >
                {DEPARTMENT_LABELS[dept.key]}
              </button>
            ))}
          </div>
        </div>

        <div className="sm:col-span-3">
          <p className="text-xs font-semibold text-[#141413] mb-3">
            HAZE
          </p>
          <div className="flex flex-col gap-2 text-sm text-[#5C5B57] items-start">
            <button
              type="button"
              onClick={() => onJumpSection('manifesto')}
              className="hover:text-[#141413] transition-colors cursor-pointer"
            >
              Sobre o catálogo
            </button>
            <button
              type="button"
              onClick={() => onJumpSection('universos')}
              className="hover:text-[#141413] transition-colors cursor-pointer"
            >
              Navegar por categoria
            </button>
          </div>
        </div>
      </div>

      <div className="border-t border-[#E4E2DA]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#5C5B57]">
          <span>© {new Date().getFullYear()} HAZE</span>
          <span>Preços e estoques verificados diretamente nas lojas listadas.</span>
        </div>
      </div>
    </footer>
  );
}
