import { formatBRLValue } from '../lib/catalogAdapter';
import { decodeHtmlEntities } from '../lib/htmlEntities';
import { useState } from 'react';
import {
  formatBrandDisplay,
  formatProductDisplayTitle,
  getProductTaxonomy,
} from '../lib/taxonomy';
import { SUBCATEGORY_LABELS, type Product } from '../types';

interface ProductCardProps {
  product: Product;
  selectedSizes?: string[];
  onSelect: (product: Product) => void;
}

export function ProductCard({ product, selectedSizes = [], onSelect }: ProductCardProps) {
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const imageFailed = failedImageUrl === product.imageUrl;
  const normalizedSelectedSizes = selectedSizes.map((size) => size.trim().toUpperCase());
  const sizeScopedOffers = normalizedSelectedSizes.length > 0
    ? product.offers.filter(
        (offer) =>
          offer.inStock &&
          offer.sizesAvailable.some((size) => normalizedSelectedSizes.includes(size.trim().toUpperCase())),
      )
    : product.offers;
  const inStockOffers = sizeScopedOffers.filter((offer) => offer.inStock);
  const pricePool = inStockOffers.length > 0 ? inStockOffers : sizeScopedOffers;
  const bestOffer = [...pricePool].sort((a, b) => a.price - b.price)[0] ?? null;
  const minPrice = bestOffer?.price ?? null;
  const uniqueStoreNames = Array.from(
    new Set(
      (inStockOffers.length > 0 ? inStockOffers : sizeScopedOffers).map((o) =>
        o.storeName.trim(),
      ),
    ),
  );
  const storeCount = uniqueStoreNames.length;
  const taxonomy = getProductTaxonomy(product);
  const displayBrand = formatBrandDisplay(product.brand);
  const displayTitle = formatProductDisplayTitle(decodeHtmlEntities(product.name));

  const hasValidPix =
    bestOffer !== null &&
    typeof bestOffer.pixPrice === 'number' &&
    bestOffer.pixPrice > 0 &&
    bestOffer.pixPrice < bestOffer.price;

  const hasValidOriginal =
    bestOffer !== null &&
    typeof bestOffer.originalPrice === 'number' &&
    bestOffer.originalPrice > (minPrice ?? 0);

  return (
    <article
      onClick={() => onSelect(product)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(product);
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`Ver onde encontrar ${displayBrand} ${displayTitle}`}
      className="group flex flex-col overflow-hidden rounded-xl border-2 border-[#181A18] bg-white shadow-[4px_4px_0px_#181A18] transition-all hover:-translate-y-1 hover:shadow-[6px_6px_0px_#00C2CB] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#181A18] focus-visible:outline-offset-4"
    >
      {/* Clean 4:5 studio image container */}
      <div className="relative flex aspect-[4/5] w-full items-center justify-center overflow-hidden border-b-2 border-[#181A18] bg-white p-4">
        {product.imageUrl && product.imageUrl !== '#' && !imageFailed ? (
          <img
            src={product.imageUrl}
            alt={`${displayBrand} ${displayTitle}`}
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            onError={() => setFailedImageUrl(product.imageUrl)}
            className="h-full w-full object-contain object-center transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-[#F7F5EE] p-4 text-center">
            <span className="font-display text-lg font-black uppercase tracking-widest text-[#181A18]">HAZE</span>
          </div>
        )}

        {product.discountPercent && product.discountPercent >= 5 && (
          <span className="absolute left-3 top-3 -rotate-2 rounded-md border-2 border-[#181A18] bg-[#FF5E1A] px-2 py-0.5 font-mono text-xs font-bold text-white shadow-[2px_2px_0px_#181A18] tabular-nums">
            -{product.discountPercent}%
          </span>
        )}
        {storeCount > 0 && (
          <span className="absolute right-2.5 top-2.5 z-10 rounded border-[1.5px] border-[#181A18] bg-[#FFE600] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#181A18] shadow-[2px_2px_0px_#181A18]">
            {storeCount} {storeCount === 1 ? 'loja' : 'lojas'}
          </span>
        )}
      </div>

      {/* Minimal editorial product copy — zero repeated description */}
      <div className="flex flex-1 flex-col justify-between bg-[#FAF8F5] p-4">
        <p className="mb-0.5 flex flex-wrap items-center font-mono text-[11px] font-bold uppercase tracking-wide text-[#181A18]/60">
          <span className="font-bold text-[#181A18]/60">{displayBrand}</span>
          <span className="mx-1.5 text-[#181A18]" aria-hidden="true">
            ·
          </span>
          <span>{SUBCATEGORY_LABELS[taxonomy.subcategory]}</span>
        </p>

        <h3 className="mt-1 line-clamp-2 min-h-[2.7em] text-sm font-extrabold uppercase leading-[1.35] text-[#181A18]">
          {displayTitle}
        </h3>

        {/* Price block */}
        <div className="mt-2 space-y-0.5">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            {minPrice !== null ? (
              <span className={`mt-3 inline-block text-lg font-mono font-black text-[#181A18] tabular-nums ${product.discountPercent && product.discountPercent >= 5 ? 'rounded border border-[#181A18] bg-[#B8E600] px-1.5 py-0.5' : ''}`}>
                {formatBRLValue(minPrice)}
              </span>
            ) : (
              <span className="text-[13px] text-[#5C5B57]">Indisponível</span>
            )}
            {hasValidOriginal && bestOffer?.originalPrice && (
              <span className="text-[12px] text-[#5C5B57] line-through tabular-nums">
                {formatBRLValue(bestOffer.originalPrice)}
              </span>
            )}
          </div>
          {hasValidPix && bestOffer?.pixPrice && (
            <p className="text-[12px] text-[#3E5C00] font-medium tabular-nums">
              {formatBRLValue(bestOffer.pixPrice)} no Pix
            </p>
          )}
        </div>

      </div>
    </article>
  );
}
