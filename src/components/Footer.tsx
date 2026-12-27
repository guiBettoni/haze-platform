import { DEPARTMENT_LABELS, type Department } from '../types';
import type { DepartmentCount } from './TaxonomyFilterBar';

interface FooterProps {
  departments: DepartmentCount[];
  onJumpSection: (sectionId: string) => void;
  onSelectDepartment: (department: Department) => void;
}

export function Footer({ departments, onJumpSection, onSelectDepartment }: FooterProps) {
  return (
    <footer className="haze-ink-texture border-t-[3px] border-[#181A18] text-[#F7F5EE]">
      <div className="mx-auto grid max-w-[1320px] grid-cols-1 gap-8 px-4 py-12 sm:grid-cols-12 sm:px-6 lg:px-10">
        <div className="sm:col-span-6">
          <p className="font-display text-4xl font-black uppercase tracking-[-0.07em] text-transparent [-webkit-text-stroke:1px_#F7F5EE]">HAZE</p>
          <p className="mt-3 max-w-sm font-sans text-sm leading-relaxed text-[#F7F5EE]/75">
            Garimpo de surfwear e streetwear. Estoque real, tamanho certo, link direto pra loja.
          </p>
          <p className="mt-5 inline-block -rotate-1 border-2 border-[#181A18] bg-[#FFE600] px-2 py-1 font-mono text-[10px] font-black uppercase text-[#181A18] shadow-[3px_3px_0_#FF1E8A]">
            ZINE COLOPHON // HAZE_CATALOGO_V1.0
          </p>
        </div>

        <div className="sm:col-span-3">
          <p className="mb-3 border-b-2 border-[#F7F5EE]/40 pb-2 font-mono text-xs font-black uppercase tracking-wider text-[#B8E600]">
            Departamentos
          </p>
          <div className="flex flex-col items-start gap-2 font-mono text-xs uppercase text-[#F7F5EE]/75">
            <button type="button" onClick={() => onJumpSection('garimpos')} className="hover:text-[#B8E600] hover:underline underline-offset-4 cursor-pointer">
              {'Cat\u00e1logo completo'}
            </button>
            {departments.map((dept) => (
              <button key={dept.key} type="button" onClick={() => onSelectDepartment(dept.key)} className="hover:text-[#B8E600] hover:underline underline-offset-4 cursor-pointer">
                {DEPARTMENT_LABELS[dept.key]}
              </button>
            ))}
          </div>
        </div>

        <div className="sm:col-span-3">
          <p className="mb-3 border-b-2 border-[#F7F5EE]/40 pb-2 font-mono text-xs font-black uppercase tracking-wider text-[#00C2CB]">
            HAZE / INFO
          </p>
          <div className="flex flex-col items-start gap-2 font-mono text-xs uppercase text-[#F7F5EE]/75">
            <button type="button" onClick={() => onJumpSection('manifesto')} className="hover:text-[#00C2CB] hover:underline underline-offset-4 cursor-pointer">
              {'Sobre o cat\u00e1logo'}
            </button>
            <button type="button" onClick={() => onJumpSection('universos')} className="hover:text-[#00C2CB] hover:underline underline-offset-4 cursor-pointer">
              Navegar por categoria
            </button>
          </div>
        </div>
      </div>

      <div className="border-t-2 border-[#F7F5EE]/45">
        <div className="mx-auto flex max-w-[1320px] flex-col justify-between gap-2 px-4 py-5 font-mono text-[10px] uppercase tracking-wide text-[#F7F5EE]/65 sm:flex-row sm:items-center sm:px-6 lg:px-10">
          <span>// {new Date().getFullYear()} HAZE</span>
          <span>{'Agregador de estoque /// pre\u00e7os e disponibilidade verificados nas lojas listadas'}</span>
        </div>
      </div>
    </footer>
  );
}
