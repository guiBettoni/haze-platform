import { ArrowRight } from 'lucide-react';

interface ManifestoSectionProps {
  onExploreFeed: () => void;
}

export function ManifestoSection({ onExploreFeed }: ManifestoSectionProps) {
  return (
    <section
      id="manifesto"
      className="border-b-2 border-[#1D221C] bg-[#B8E600] py-16 text-[#1D221C] sm:py-20"
    >
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="relative grid grid-cols-1 items-center gap-8 border-2 border-[#1D221C] bg-[#F7F6F2] p-7 shadow-[7px_7px_0_#E94E9B] sm:p-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="mb-3 inline-block -rotate-2 border-2 border-[#1D221C] bg-[#00D7E8] px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#1D221C]">
              Sobre a HAZE / busca independente
            </p>
            <h2 className="font-display text-3xl font-black uppercase leading-[0.95] tracking-[-0.035em] text-[#1D221C] headline-balance sm:text-4xl">
              Um lugar só para conferir preço, Pix e grade real nas lojas.
            </h2>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#1D221C]/75">
              Reunimos peças de surfwear e streetwear direto das lojas oficiais e surf shops
              brasileiras. Filtre pelo seu tamanho, compare onde ainda tem estoque e vá direto para
              a página da loja sem abrir dez abas.
            </p>
          </div>

          <div className="flex flex-col items-start gap-4 sm:flex-row lg:col-span-5 lg:flex-col lg:items-end">
            <button
              type="button"
              onClick={onExploreFeed}
              className="inline-flex h-12 items-center gap-2 border-2 border-[#1D221C] bg-[#1D221C] px-7 font-display text-lg font-black uppercase text-[#F7F6F2] shadow-[4px_4px_0_#F4E900] transition-transform hover:-translate-y-0.5 hover:bg-[#30382D] cursor-pointer whitespace-nowrap"
            >
              Explorar catálogo
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <p className="border-l-2 border-[#E94E9B] pl-2 text-xs font-medium text-[#1D221C]/70">
              Sem cadastro. Sem produtos fictícios.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
