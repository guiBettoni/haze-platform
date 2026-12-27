import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getBrandLogoSources } from '../data/brands';
import type { BrandCount } from './TaxonomyFilterBar';

interface BrandQuickFilterProps {
  brands: BrandCount[];
  activeBrands: string[];
  onToggleBrand: (brand: string) => void;
  onClearBrands: () => void;
}

function BrandLogo({ name, active }: { name: string; active: boolean }) {
  const sources = getBrandLogoSources(name);
  const [sourceIndex, setSourceIndex] = useState(0);
  const hasImage = sourceIndex < sources.length;

  return (
    <div className="flex h-9 items-center justify-center px-2" aria-hidden="true">
      {hasImage ? (
        <img
          src={sources[sourceIndex]}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setSourceIndex((index) => index + 1)}
          onLoad={(event) => {
            if (sourceIndex > 0 && event.currentTarget.naturalWidth <= 16) {
              setSourceIndex((index) => index + 1);
            }
          }}
          className={`max-h-8 max-w-[118px] object-contain transition duration-200 ${active ? 'grayscale-0 opacity-100' : 'grayscale opacity-80 group-hover:grayscale-0 group-hover:opacity-100'}`}
        />
      ) : (
        <span className={`font-display text-sm font-black uppercase tracking-[-0.06em] ${active ? 'text-[#181A18]' : 'text-[#181A18]/85'}`}>
          {name}
        </span>
      )}
    </div>
  );
}

export function BrandQuickFilter({ brands, activeBrands, onToggleBrand, onClearBrands }: BrandQuickFilterProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollButtons = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    setCanScrollLeft(track.scrollLeft > 2);
    setCanScrollRight(track.scrollLeft + track.clientWidth < track.scrollWidth - 2);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    updateScrollButtons();
    track.addEventListener('scroll', updateScrollButtons, { passive: true });
    window.addEventListener('resize', updateScrollButtons);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateScrollButtons);
    observer?.observe(track);
    return () => {
      track.removeEventListener('scroll', updateScrollButtons);
      window.removeEventListener('resize', updateScrollButtons);
      observer?.disconnect();
    };
  }, [brands, updateScrollButtons]);

  const scrollTrack = (direction: -1 | 1) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({ left: direction * Math.max(300, track.clientWidth * 0.72), behavior: 'smooth' });
  };

  if (brands.length === 0) return null;

  return (
    <section aria-label="Filtro rápido por marcas" className="border-b-2 border-[#181A18] bg-[#00C2CB] px-4 py-3 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[1320px]">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-black uppercase tracking-wide text-[#181A18] sm:text-base">
            Filtro rápido por marcas
          </h2>
          <p className="mt-0.5 text-[11px] text-[#5C5B57]">As marcas com mais peças no catálogo</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {activeBrands.length > 0 && (
            <button
              type="button"
              onClick={onClearBrands}
              className="inline-flex h-9 items-center gap-1 rounded-xl border-2 border-[#181A18] bg-white px-2.5 text-[10px] font-bold uppercase text-[#181A18] hover:bg-[#FFE600] sm:px-3 sm:text-xs"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Limpar marca{activeBrands.length > 1 ? 's' : ''}
            </button>
          )}
          <button
            type="button"
            onClick={() => scrollTrack(-1)}
            disabled={!canScrollLeft}
            aria-label="Marcas anteriores"
            className="hidden h-9 w-9 items-center justify-center rounded-xl border-2 border-[#181A18] bg-white text-[#181A18] transition-colors hover:bg-[#FFE600] disabled:cursor-not-allowed disabled:opacity-35 md:inline-flex"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scrollTrack(1)}
            disabled={!canScrollRight}
            aria-label="Próximas marcas"
            className="hidden h-9 w-9 items-center justify-center rounded-xl border-2 border-[#181A18] bg-white text-[#181A18] transition-colors hover:bg-[#FFE600] disabled:cursor-not-allowed disabled:opacity-35 md:inline-flex"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth pb-3 pr-7 md:pr-0"
      >
        {brands.map(({ key, count }) => {
          const active = activeBrands.includes(key);
          return (
            <button
              key={key}
              type="button"
              data-brand-card
              aria-pressed={active}
              aria-label={`${active ? 'Remover filtro' : 'Filtrar por'} ${key}, ${count} ${count === 1 ? 'peça' : 'peças'}`}
              onClick={() => onToggleBrand(key)}
              className={`group flex h-20 min-w-[148px] snap-start flex-col items-center justify-center rounded-xl border-2 px-4 py-2.5 font-mono text-xs font-bold uppercase shadow-[3px_3px_0px_#181A18] transition-colors duration-150 hover:bg-[#FFE600] sm:min-w-[154px] ${active ? 'border-[#181A18] bg-[#B8E600] text-[#181A18]' : 'border-[#181A18] bg-white text-[#181A18] hover:border-[#181A18]'}`}
            >
              <BrandLogo name={key} active={active} />
              <span className={`mt-0.5 font-mono text-[10px] tabular-nums ${active ? 'text-[#181A18]' : 'text-[#5C5B57]'}`}>
                {count} {count === 1 ? 'peça' : 'peças'}
              </span>
            </button>
          );
        })}
      </div>
      </div>
    </section>
  );
}
