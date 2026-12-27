import { ArrowRight } from 'lucide-react';
import {
  DEPARTMENT_LABELS,
  SUBCATEGORY_LABELS,
  type Department,
} from '../types';
import type { DepartmentCount } from './TaxonomyFilterBar';

interface UniverseSectionProps {
  departments: DepartmentCount[];
  onSelectDepartment: (department: Department) => void;
}

const DEPARTMENT_MEDIA: Record<Department, { image: string; alt: string }> = {
  vestuario: {
    image: '/src/assets/images/editorial_archive_rails_1798301760705.jpg',
    alt: 'Camisetas, jaquetas e moletons organizados em arara',
  },
  calcados: {
    image: '/src/assets/images/haze_skate_film_1798302446921.jpg',
    alt: 'Calçados e cultura de rua sobre concreto',
  },
  acessorios: {
    image: '/src/assets/images/editorial_street_concrete_1798300475511.jpg',
    alt: 'Acessórios de surfwear e streetwear em cenário costeiro',
  },
  'surf-skate': {
    image: '/src/assets/images/editorial_coast_culture_1798300471992.jpg',
    alt: 'Equipamentos de surf apoiados sobre concreto costeiro',
  },
};

export function UniverseSection({
  departments,
  onSelectDepartment,
}: UniverseSectionProps) {
  if (departments.length === 0) return null;

  return (
    <section
      id="universos"
      className="border-y-2 border-[#181A18] bg-[#F7F5EE] py-16 text-[#181A18] sm:py-20"
    >
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="mb-8 flex flex-col justify-between gap-3 border-b-2 border-[#181A18]/30 pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#00C2CB]">
              Caderno de campo / 01
            </p>
            <h2 className="font-display text-3xl font-black uppercase tracking-[-0.035em] text-[#181A18] sm:text-4xl">
              EXPLORE POR DEPARTAMENTO
            </h2>
            <p className="mt-1 text-sm text-[#181A18]/65">
              Estoque real das lojas atualizado agora.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {departments.map((dept, index) => {
            const media = DEPARTMENT_MEDIA[dept.key];
            const stickerColors = ['#00C2CB', '#B8E600', '#FF1E8A', '#FFE600'];
            const stickerColor = stickerColors[index % stickerColors.length];
            const previewSubs = dept.subcategories
              .slice(0, 3)
              .map((s) => SUBCATEGORY_LABELS[s.key])
              .join(' · ');

            return (
              <button
                key={dept.key}
                type="button"
                onClick={() => onSelectDepartment(dept.key)}
                className="group flex flex-col overflow-hidden rounded-xl border-2 border-[#181A18] bg-white text-left text-[#181A18] shadow-[4px_4px_0px_#181A18] transition-transform hover:-translate-y-1 hover:shadow-[6px_6px_0px_#00C2CB] cursor-pointer"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden border-b-2 border-[#181A18] bg-[#F7F5EE]">
                  <img
                    src={media.image}
                    alt={media.alt}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                  />
                  <span
                    className="absolute left-3 top-3 -rotate-3 border-2 border-[#181A18] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#181A18] shadow-[2px_2px_0_#181A18]"
                    style={{ backgroundColor: stickerColor }}
                  >
                    HAZE / {String(index + 1).padStart(2, '0')}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-xl font-black uppercase leading-none text-[#181A18]">
                      {DEPARTMENT_LABELS[dept.key]}
                    </h3>
                    <span className="shrink-0 font-mono text-xs font-bold text-[#181A18] tabular-nums">
                      {dept.count}
                    </span>
                  </div>
                  <p className="mt-2 flex-1 text-xs text-[#181A18]/70 line-clamp-2">
                    {previewSubs}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t-2 border-[#181A18]/20 pt-3 text-[13px] font-bold uppercase text-[#181A18]">
                    <span>Explorar</span>
                    <ArrowRight
                      className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
