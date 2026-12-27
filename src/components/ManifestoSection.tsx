import { ArrowRight } from 'lucide-react';

interface ManifestoSectionProps {
  onExploreFeed: () => void;
}

export function ManifestoSection({ onExploreFeed }: ManifestoSectionProps) {
  return (
    <section
      id="manifesto"
      className="border-y-2 border-[#181A18] bg-gradient-to-r from-[#00C2CB] via-[#B8E600] to-[#FFE600] px-4 py-14"
    >
      <div className="mx-auto max-w-4xl">
        <div className="relative grid grid-cols-1 items-center gap-8 border-2 border-[#181A18] rounded-2xl bg-white p-8 shadow-[8px_8px_0px_#181A18] sm:p-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="mb-3 inline-block -rotate-2 border-2 border-[#181A18] bg-[#00C2CB] px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#181A18]">
              Sobre a HAZE / busca independente
            </p>
            <h2 className="font-display text-3xl font-black uppercase leading-[0.95] tracking-[-0.035em] text-[#181A18] headline-balance sm:text-4xl">
              {'TODO O ACERVO EM UM S\u00d3 LUGAR.'}
            </h2>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#181A18]/75">
              {'Sem abrir vinte abas pra achar seu tamanho. Filtre por marca, compare o pre\u00e7o real e v\u00e1 direto pro checkout.'}
            </p>
          </div>

          <div className="flex flex-col items-start gap-4 sm:flex-row lg:col-span-5 lg:flex-col lg:items-end">
            <button
              type="button"
              onClick={onExploreFeed}
              className="inline-flex items-center gap-2 border-2 border-[#181A18] rounded-xl bg-[#181A18] px-6 py-4 font-display text-sm font-black uppercase tracking-wide text-[#B8E600] shadow-[4px_4px_0px_#00C2CB] transition-colors hover:bg-[#FF5E1A] hover:text-white cursor-pointer whitespace-nowrap"
            >
              {'Explorar cat\u00e1logo'}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <p className="border-l-2 border-[#FF1E8A] pl-2 text-xs font-medium text-[#181A18]/70">
              Sem cadastro. Sem produtos fictícios.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}