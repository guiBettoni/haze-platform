import { formatBRLValue, getBestOffer, getMinPrice } from '../lib/catalogAdapter';
import {
  formatBrandDisplay,
  formatProductDisplayTitle,
  getProductTaxonomy,
  sortSizes,
} from '../lib/taxonomy';
import { SUBCATEGORY_LABELS, type Product } from '../types';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
}

export function ProductCard({ product, onSelect }: ProductCardProps) {
  const minPrice = getMinPrice(product);
  const bestOffer = getBestOffer(product);
  const inStockOffers = product.offers.filter((o) => o.inStock);
  const uniqueStoreNames = Array.from(
    new Set(
      (inStockOffers.length > 0 ? inStockOffers : product.offers).map((o) =>
        o.storeName.trim(),
      ),
    ),
  );
  const storeCount = uniqueStoreNames.length;
  const taxonomy = getProductTaxonomy(product);
  const displayBrand = formatBrandDisplay(product.brand);
  const displayTitle = formatProductDisplayTitle(product.name);

  const uniqueSizes = sortSizes(
    new Set(inStockOffers.flatMap((o) => o.sizesAvailable)),
  );

  const hasValidPix =
    bestOffer !== null &&
    typeof bestOffer.pixPrice === 'number' &&
    bestOffer.pixPrice > 0 &&
    bestOffer.pixPrice < bestOffer.price;

  const hasValidOriginal =
    bestOffer !== null &&
    typeof bestOffer.originalPrice === 'number' &&
    bestOffer.originalPrice > (minPrice ?? 0);

  const storeLine =
    storeCount >= 2
      ? `Em ${storeCount} lojas`
      : uniqueStoreNames[0] || 'Em estoque';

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
      className="group flex flex-col bg-transparent rounded-xl cursor-pointer focus-visible:outline-2 focus-visible:outline-[#141413] focus-visible:outline-offset-4"
    >
      {/* Clean 4:5 studio image container */}
      <div className="relative aspect-[4/5] w-full bg-white border border-[#E4E2DA] rounded-xl overflow-hidden mb-3">
        {product.imageUrl && product.imageUrl !== '#' ? (
          <img
            src={product.imageUrl}
            alt={`${displayBrand} ${displayTitle}`}
            referrerPolicy="no-referrer"
            loading="lazy"
            className="w-full h-full object-contain object-center p-2.5 sm:p-3.5 transition-transform duration-300 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-[#EFECE6]">
            <span className="text-sm font-semibold text-[#5C5B57]">{displayBrand}</span>
          </div>
        )}

        {product.discountPercent && product.discountPercent >= 5 && (
          <span className="absolute top-2.5 left-2.5 bg-[#B8E600] text-[#141413] text-[11px] font-semibold px-2 py-0.5 rounded-md tabular-nums">
            -{product.discountPercent}%
          </span>
        )}
      </div>

      {/* Minimal editorial product copy — zero repeated description */}
      <div className="flex flex-col flex-1 px-0.5">
        <p className="text-[12px] text-[#5C5B57] truncate mb-0.5">
          <span className="font-medium text-[#141413]/80">{displayBrand}</span>
          <span className="mx-1.5 text-[#E4E2DA]" aria-hidden="true">
            ·
          </span>
          <span>{SUBCATEGORY_LABELS[taxonomy.subcategory]}</span>
        </p>

        <h3 className="text-[13.5px] sm:text-[14.5px] font-medium text-[#141413] leading-[1.35] line-clamp-2 min-h-[2.7em] group-hover:underline underline-offset-2 decoration-[#141413]/40">
          {displayTitle}
        </h3>

        {/* Price block */}
        <div className="mt-2 space-y-0.5">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            {minPrice !== null ? (
              <span className="text-[15px] sm:text-[16px] font-semibold text-[#141413] tabular-nums">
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

        {/* Available sizes */}
        {uniqueSizes.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1">
            {uniqueSizes.slice(0, 5).map((sz) => (
              <span
                key={sz}
                className="px-1.5 py-0.5 bg-[#EFECE6] text-[#141413] text-[10px] sm:text-[11px] font-medium rounded tabular-nums"
              >
                {sz}
              </span>
            ))}
            {uniqueSizes.length > 5 && (
              <span className="px-1 py-0.5 text-[10px] sm:text-[11px] text-[#5C5B57] tabular-nums">
                +{uniqueSizes.length - 5}
              </span>
            )}
          </div>
        )}

        {/* Store indicator */}
        <p className="mt-auto pt-2.5 text-[12px] text-[#5C5B57] truncate tabular-nums">
          {storeLine}
        </p>
      </div>
    </article>
  );
}
