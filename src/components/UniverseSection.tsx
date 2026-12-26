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
      className="bg-[#EFECE6]/60 border-y border-[#E4E2DA] py-16 sm:py-20"
    >
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-6 border-b border-[#E4E2DA] mb-8">
          <div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-[-0.025em] text-[#141413]">
              Navegar por departamento
            </h2>
            <p className="text-sm text-[#5C5B57] mt-1">
              Apenas departamentos com estoque real disponível agora.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {departments.map((dept) => {
            const media = DEPARTMENT_MEDIA[dept.key];
            const previewSubs = dept.subcategories
              .slice(0, 3)
              .map((s) => SUBCATEGORY_LABELS[s.key])
              .join(' · ');

            return (
              <button
                key={dept.key}
                type="button"
                onClick={() => onSelectDepartment(dept.key)}
                className="group text-left bg-white border border-[#E4E2DA] rounded-2xl overflow-hidden flex flex-col hover:border-[#141413]/35 transition-colors cursor-pointer"
              >
                <div className="aspect-[4/3] w-full bg-[#EFECE6] overflow-hidden">
                  <img
                    src={media.image}
                    alt={media.alt}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                  />
                </div>

                <div className="p-4 sm:p-5 flex flex-col flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-[17px] font-semibold text-[#141413]">
                      {DEPARTMENT_LABELS[dept.key]}
                    </h3>
                    <span className="text-xs text-[#5C5B57] tabular-nums shrink-0">
                      {dept.count}
                    </span>
                  </div>
                  <p className="text-xs text-[#5C5B57] mt-1.5 line-clamp-2 flex-1">
                    {previewSubs}
                  </p>
                  <div className="mt-4 pt-3 border-t border-[#E4E2DA] flex items-center justify-between text-[13px] font-medium text-[#141413]">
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
