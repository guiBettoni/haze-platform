import { ArrowRight } from 'lucide-react';

interface ManifestoSectionProps {
  onExploreFeed: () => void;
}

export function ManifestoSection({ onExploreFeed }: ManifestoSectionProps) {
  return (
    <section
      id="manifesto"
      className="bg-[#F7F6F2] border-b border-[#E4E2DA] py-16 sm:py-20"
    >
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="bg-white border border-[#E4E2DA] rounded-3xl p-7 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7">
            <p className="text-xs font-medium text-[#5C5B57] mb-2">
              Sobre a HAZE
            </p>
            <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-[-0.025em] leading-[1.15] text-[#141413] headline-balance">
              Um lugar só para conferir preço, Pix e grade real nas lojas.
            </h2>
            <p className="mt-4 text-[15px] text-[#5C5B57] leading-relaxed max-w-xl">
              Reunimos peças de surfwear e streetwear direto das lojas oficiais e surf shops
              brasileiras. Filtre pelo seu tamanho, compare onde ainda tem estoque e vá direto para
              a página da loja sem abrir dez abas.
            </p>
          </div>

          <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col items-start lg:items-end gap-4">
            <button
              type="button"
              onClick={onExploreFeed}
              className="h-12 px-7 rounded-xl bg-[#141413] text-[#F7F6F2] text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#2a2a28] transition-colors cursor-pointer whitespace-nowrap"
            >
              Explorar catálogo
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <p className="text-xs text-[#5C5B57]">
              Sem cadastro. Sem produtos fictícios.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
