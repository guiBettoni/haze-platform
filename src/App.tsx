
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CatalogView, type SortMode } from './components/CatalogView';
import { CompareDrawer } from './components/CompareDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroSearch } from './components/HeroSearch';
import { ManifestoSection } from './components/ManifestoSection';
import { ProductCard } from './components/ProductCard';
import type { BrandCount, DepartmentCount, SizeCount } from './components/TaxonomyFilterBar';
import { UniverseSection } from './components/UniverseSection';
import { AuthProvider } from './context/AuthContext';
import { adaptCatalogToProducts } from './lib/catalogAdapter';
import {
  getProductSizeGroup,
  getProductTaxonomy,
  getSelectedSizesForProduct,
  sortSizes,
} from './lib/taxonomy';
import {
  fetchExternalCatalog,
  fetchCatalogSnapshot,
  mergeCatalogSources,
  searchCatalogProducts,
} from './services/catalogService';
import {
  DEPARTMENT_ORDER,
  DEPARTMENT_SUBCATEGORIES,
  SIZE_GROUP_ORDER,
  type Department,
  type Product,
  type SizeGroup,
  type SizeSelection,
  type Subcategory,
  type Universe,
} from './types';
import type { CatalogSnapshot } from './types/domain';

const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((module) => ({
    default: module.AdminPage,
  })),
);

type AppView = 'home' | 'catalog';

const PRODUCTS_PER_PAGE = 24;
const HOME_HIGHLIGHTS_COUNT = 6;

const EMPTY_CATALOG: CatalogSnapshot = {
  brands: [],
  categories: [],
  products: [],
  variants: [],
  stores: [],
  dataSources: [],
  offers: [],
  priceHistory: [],
  availabilityHistory: [],
  matchEvidences: [],
};

const EMPTY_SIZE_SELECTION: SizeSelection = { top: [], bottom: [], footwear: [] };

function hasSelectedSizes(selection: SizeSelection): boolean {
  return SIZE_GROUP_ORDER.some((group) => selection[group].length > 0);
}

function productHasAnySizeInStock(product: Product, selection: SizeSelection): boolean {
  const group = getProductSizeGroup(product);
  const targetSizes = group ? selection[group] : [];
  if (targetSizes.length === 0) return true;
  const normalizedTargets = new Set(targetSizes.map((size) => size.trim().toUpperCase()));
  return product.offers.some(
    (offer) =>
      offer.inStock &&
      offer.sizesAvailable.some((size) => normalizedTargets.has(size.trim().toUpperCase())),
  );
}

function toggleSelection<T extends string>(current: T[], value: T): T[] {
  return current.includes(value)
    ? current.filter((item) => item !== value)
    : [...current, value];
}

function uniqueInStockStoreCount(product: Product): number {
  return new Set(
    product.offers
      .filter((o) => o.inStock && o.price > 0)
      .map((o) => o.storeName.trim().toLowerCase()),
  ).size;
}

function getOffersForSelectedSizes(product: Product, selectedSizes: string[]) {
  if (selectedSizes.length === 0) return product.offers;
  const selected = new Set(selectedSizes.map((size) => size.trim().toUpperCase()));
  return product.offers.filter(
    (offer) =>
      offer.inStock &&
      offer.sizesAvailable.some((size) => selected.has(size.trim().toUpperCase())),
  );
}

function getScopedMinPrice(product: Product, selectedSizes: string[]): number | null {
  const scopedOffers = getOffersForSelectedSizes(product, selectedSizes);
  const inStockOffers = scopedOffers.filter((offer) => offer.inStock);
  const pricePool = inStockOffers.length > 0 ? inStockOffers : scopedOffers;
  if (pricePool.length === 0) return null;
  return Math.min(...pricePool.map((offer) => offer.price));
}

function getScopedDiscount(product: Product, selectedSizes: string[]): number {
  const scopedOffers = getOffersForSelectedSizes(product, selectedSizes);
  const inStockOffers = scopedOffers.filter((offer) => offer.inStock);
  const pricePool = inStockOffers.length > 0 ? inStockOffers : scopedOffers;
  if (pricePool.length === 0) return 0;
  const lowestPrice = Math.min(...pricePool.map((offer) => offer.price));
  const highestOriginal = Math.max(
    0,
    ...pricePool.map((offer) =>
      offer.originalPrice && offer.originalPrice > offer.price ? offer.originalPrice : 0,
    ),
  );
  return highestOriginal > lowestPrice
    ? Math.round(((highestOriginal - lowestPrice) / highestOriginal) * 100)
    : 0;
}

/**
 * Seleciona até 6 produtos reais para a curadoria editorial da Home,
 * priorizando itens com mais lojas em estoque e diversidade de subcategorias/lojas.
 * Nunca cria placeholders ou itens fictícios.
 */
function pickHomeHighlights(allProducts: Product[], count: number): Product[] {
  if (allProducts.length <= count) return allProducts;

  const ranked = [...allProducts].sort((a, b) => {
    const storeDiff = uniqueInStockStoreCount(b) - uniqueInStockStoreCount(a);
    if (storeDiff !== 0) return storeDiff;
    return (b.discountPercent ?? 0) - (a.discountPercent ?? 0);
  });

  const picked: Product[] = [];
  const usedIds = new Set<string>();
  const usedStores = new Set<string>();
  const usedSubcategories = new Set<string>();

  // Pass 1: maximize store + subcategory variety from real products
  for (const item of ranked) {
    if (picked.length >= count) break;
    const { subcategory } = getProductTaxonomy(item);
    const primaryStore = item.offers[0]?.storeName.trim().toLowerCase() ?? '';
    if (!usedSubcategories.has(subcategory) && (!primaryStore || !usedStores.has(primaryStore))) {
      picked.push(item);
      usedIds.add(item.id);
      usedSubcategories.add(subcategory);
      if (primaryStore) usedStores.add(primaryStore);
    }
  }

  // Pass 2: fill remaining slots prioritizing unseen subcategories
  for (const item of ranked) {
    if (picked.length >= count) break;
    if (usedIds.has(item.id)) continue;
    const { subcategory } = getProductTaxonomy(item);
    if (!usedSubcategories.has(subcategory)) {
      picked.push(item);
      usedIds.add(item.id);
      usedSubcategories.add(subcategory);
    }
  }

  // Pass 3: fill any remaining slots from ranked real products
  for (const item of ranked) {
    if (picked.length >= count) break;
    if (usedIds.has(item.id)) continue;
    picked.push(item);
    usedIds.add(item.id);
  }

  return picked;
}

function buildDepartmentTree(products: Product[]): DepartmentCount[] {
  const deptCounts = new Map<Department, number>();
  const subCounts = new Map<Subcategory, number>();

  for (const product of products) {
    const { department, subcategory } = getProductTaxonomy(product);
    deptCounts.set(department, (deptCounts.get(department) ?? 0) + 1);
    subCounts.set(subcategory, (subCounts.get(subcategory) ?? 0) + 1);
  }

  const tree: DepartmentCount[] = [];
  for (const dept of DEPARTMENT_ORDER) {
    const total = deptCounts.get(dept) ?? 0;
    if (total === 0) continue;
    const subcategories = DEPARTMENT_SUBCATEGORIES[dept]
      .map((sub) => ({ key: sub, count: subCounts.get(sub) ?? 0 }))
      .filter((entry) => entry.count > 0);
    if (subcategories.length === 0) continue;
    tree.push({ key: dept, count: total, subcategories });
  }
  return tree;
}

function HazeApp() {
  const [catalog, setCatalog] = useState<CatalogSnapshot>(EMPTY_CATALOG);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [view, setView] = useState<AppView>('home');
  const [query, setQuery] = useState('');
  const [activeDepartment, setActiveDepartment] = useState<Department | null>(null);
  const [activeSubcategories, setActiveSubcategories] = useState<Subcategory[]>([]);
  const [activeBrands, setActiveBrands] = useState<string[]>([]);
  const [activeSizes, setActiveSizes] = useState<SizeSelection>(EMPTY_SIZE_SELECTION);
  const [activeUniverse, setActiveUniverse] = useState<Universe | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>('relevance');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const catalogTopRef = useRef<HTMLElement | null>(null);
  const catalogSearchInputRef = useRef<HTMLInputElement | null>(null);
  const shouldFocusCatalogSearchRef = useRef(false);

  const [adminOpen, setAdminOpen] = useState(
    () => typeof window !== 'undefined' && window.location.hash === '#admin',
  );

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const externalProducts = await fetchExternalCatalog();
      setProducts(mergeCatalogSources(externalProducts));
      setLoading(false);

      try {
        const snapshot = await fetchCatalogSnapshot();
        setCatalog(snapshot);
        const firestoreProducts = adaptCatalogToProducts(snapshot);
        if (firestoreProducts.length > 0) {
          setProducts(mergeCatalogSources(externalProducts, firestoreProducts));
        }
      } catch (firestoreErr) {
        console.warn(
          'Sincronização com Firestore indisponível no momento; mantendo catálogo local.',
          firestoreErr,
        );
      }
    } catch (error) {
      console.error(error);
      setLoadError('Não foi possível carregar o catálogo agora. Tente novamente em instantes.');
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setAdminOpen((prev) => {
          const next = !prev;
          if (typeof window !== 'undefined') {
            window.location.hash = next ? '#admin' : '';
          }
          return next;
        });
      }
    };
    const onHashChange = () => {
      setAdminOpen(window.location.hash === '#admin');
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  useEffect(() => {
    if (view === 'catalog' && shouldFocusCatalogSearchRef.current) {
      shouldFocusCatalogSearchRef.current = false;
      const input = catalogSearchInputRef.current;
      if (input) {
        input.focus();
        const len = input.value.length;
        input.setSelectionRange(len, len);
      }
    }
  }, [view]);

  useEffect(() => {
    setCurrentPage(1);
  }, [query, activeDepartment, activeSubcategories, activeBrands, activeSizes, activeUniverse, sortMode]);

  const departments = useMemo(() => buildDepartmentTree(products), [products]);

  const categoryScopedProducts = useMemo(() => {
    const queryMatched = query.trim()
      ? searchCatalogProducts(products, query)
      : products;

    return queryMatched.filter((p) => {
      if (activeUniverse && p.universe !== activeUniverse) return false;
      if (activeDepartment || activeSubcategories.length > 0) {
        const taxonomy = getProductTaxonomy(p);
        if (activeDepartment && taxonomy.department !== activeDepartment) return false;
        if (activeSubcategories.length > 0 && !activeSubcategories.includes(taxonomy.subcategory)) {
          return false;
        }
      }
      return true;
    });
  }, [products, query, activeDepartment, activeSubcategories, activeUniverse]);

  const brandScopedProducts = useMemo(
    () => activeBrands.length > 0
      ? categoryScopedProducts.filter((product) => activeBrands.includes(product.brand))
      : categoryScopedProducts,
    [categoryScopedProducts, activeBrands],
  );

  const availableSizes = useMemo<Record<SizeGroup, SizeCount[]>>(() => {
    const productIdsByGroupAndSize: Record<SizeGroup, Map<string, Set<string>>> = {
      top: new Map(), bottom: new Map(), footwear: new Map(),
    };
    for (const product of brandScopedProducts) {
      const group = getProductSizeGroup(product);
      if (!group) continue;
      for (const offer of product.offers) {
        if (!offer.inStock) continue;
        for (const rawSize of offer.sizesAvailable) {
          const size = rawSize.trim().toUpperCase();
          if (!size) continue;
          const productIdsBySize = productIdsByGroupAndSize[group];
          const productIds = productIdsBySize.get(size) ?? new Set<string>();
          productIds.add(product.id);
          productIdsBySize.set(size, productIds);
        }
      }
    }
    return Object.fromEntries(SIZE_GROUP_ORDER.map((group) => {
      const counts = productIdsByGroupAndSize[group];
      return [group, sortSizes(counts.keys()).map((size) => ({ size, count: counts.get(size)?.size ?? 0 }))];
    })) as Record<SizeGroup, SizeCount[]>;
  }, [brandScopedProducts]);

  const brands = useMemo<BrandCount[]>(() => {
    const scopedProducts = hasSelectedSizes(activeSizes)
      ? categoryScopedProducts.filter((product) => productHasAnySizeInStock(product, activeSizes))
      : categoryScopedProducts;
    const productIdsByBrand = new Map<string, Set<string>>();
    for (const product of scopedProducts) {
      const productIds = productIdsByBrand.get(product.brand) ?? new Set<string>();
      productIds.add(product.id);
      productIdsByBrand.set(product.brand, productIds);
    }
    return Array.from(productIdsByBrand, ([key, productIds]) => ({ key, count: productIds.size }))
      .sort((a, b) => a.key.localeCompare(b.key, 'pt-BR'));
  }, [categoryScopedProducts, activeSizes]);

  const featuredProducts = useMemo(
    () => pickHomeHighlights(products, HOME_HIGHLIGHTS_COUNT),
    [products],
  );

  const filteredProducts = useMemo(() => {
    const matched = hasSelectedSizes(activeSizes)
      ? brandScopedProducts.filter((product) => productHasAnySizeInStock(product, activeSizes))
      : brandScopedProducts;

    if (sortMode === 'price-asc') {
      return [...matched].sort(
        (a, b) => (getScopedMinPrice(a, getSelectedSizesForProduct(a, activeSizes)) ?? Infinity) - (getScopedMinPrice(b, getSelectedSizesForProduct(b, activeSizes)) ?? Infinity),
      );
    }
    if (sortMode === 'price-desc') {
      return [...matched].sort(
        (a, b) => (getScopedMinPrice(b, getSelectedSizesForProduct(b, activeSizes)) ?? -1) - (getScopedMinPrice(a, getSelectedSizesForProduct(a, activeSizes)) ?? -1),
      );
    }
    if (sortMode === 'discount-desc') {
      return [...matched].sort(
        (a, b) => getScopedDiscount(b, getSelectedSizesForProduct(b, activeSizes)) - getScopedDiscount(a, getSelectedSizesForProduct(a, activeSizes)),
      );
    }
    return matched;
  }, [brandScopedProducts, activeSizes, sortMode]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PRODUCTS_PER_PAGE));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const pageProducts = useMemo(() => {
    const start = (safeCurrentPage - 1) * PRODUCTS_PER_PAGE;
    return filteredProducts.slice(start, start + PRODUCTS_PER_PAGE);
  }, [filteredProducts, safeCurrentPage]);

  const scrollToTopSmooth = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openCatalogView = (opts?: { scrollToTop?: boolean }) => {
    setView('catalog');
    if (opts?.scrollToTop !== false) {
      window.setTimeout(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 0);
    }
  };

  const jumpToSection = (sectionId: string) => {
    if (sectionId === 'garimpos') {
      setCurrentPage(1);
      openCatalogView();
      return;
    }

    if (view !== 'home') {
      setView('home');
      window.setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
      return;
    }

    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleQueryChange = (value: string, openCatalog = false, transferFocus = false) => {
    setQuery(value);
    setCurrentPage(1);
    if (openCatalog && view === 'home' && value.trim() !== '') {
      if (transferFocus) shouldFocusCatalogSearchRef.current = true;
      setView('catalog');
      window.setTimeout(() => {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }, 0);
    }
  };

  const handleSelectDepartment = (department: Department | null, navigate = true) => {
    setActiveDepartment(department);
    setCurrentPage(1);
    if (navigate && view === 'home' && department !== null) {
      openCatalogView();
    }
  };

  const handleToggleSubcategory = (subcategory: Subcategory) => {
    setActiveSubcategories((current) => toggleSelection(current, subcategory));
    setCurrentPage(1);
    if (view === 'home') {
      openCatalogView();
    }
  };

  const handleToggleBrand = (brand: string) => {
    setActiveBrands((current) => toggleSelection(current, brand));
    setCurrentPage(1);
    if (view === 'home') openCatalogView();
  };

  const handleToggleSize = (group: SizeGroup, size: string) => {
    setActiveSizes((current) => ({ ...current, [group]: toggleSelection(current[group], size) }));
    setCurrentPage(1);
    if (view === 'home') openCatalogView();
  };

  const handleClearSizes = (group?: SizeGroup) => {
    setActiveSizes((current) => group ? { ...current, [group]: [] } : EMPTY_SIZE_SELECTION);
  };

  const handleNavigateFromProduct = (
    department: Department,
    subcategory?: Subcategory | null,
  ) => {
    setActiveDepartment(department);
    setActiveSubcategories(subcategory ? [subcategory] : []);
    setCurrentPage(1);
    openCatalogView();
  };

  const handleSortChange = (mode: SortMode) => {
    setSortMode(mode);
    setCurrentPage(1);
  };

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.min(Math.max(1, nextPage), totalPages);
    setCurrentPage(clamped);
  };

  const handleClearAll = () => {
    setQuery('');
    setActiveDepartment(null);
    setActiveSubcategories([]);
    setActiveBrands([]);
    setActiveSizes(EMPTY_SIZE_SELECTION);
    setActiveUniverse(null);
    setSortMode('relevance');
    setCurrentPage(1);
  };

  const handleBackHome = () => {
    handleClearAll();
    setView('home');
    scrollToTopSmooth();
  };

  if (adminOpen) {
    return (
      <div className="min-h-screen bg-[#F7F6F2] text-[#141413] flex flex-col">
        <div className="bg-[#141413] text-[#F7F6F2] px-4 sm:px-6 lg:px-10 h-12 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setAdminOpen(false);
              if (typeof window !== 'undefined') window.location.hash = '';
            }}
            className="inline-flex items-center gap-2 text-xs font-medium hover:text-[#B8E600] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar ao catálogo HAZE
          </button>
          <span className="text-[11px] font-medium text-[#B8E600]">
            Painel interno
          </span>
        </div>
        <main className="flex-1">
          <Suspense fallback={<div className="p-6">Carregando painel...</div>}>
            <AdminPage catalog={catalog} onRefresh={loadCatalog} />
          </Suspense>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F6F2] text-[#141413]">
      <Header
        searchQuery={query}
        onSearchChange={(val) => handleQueryChange(val, true, false)}
        onSearchSubmit={() => {
          setCurrentPage(1);
          openCatalogView();
        }}
        onJumpSection={jumpToSection}
        onResetHome={handleBackHome}
      />

      <main className="flex-1">
        {loadError && (
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 pt-6">
            <div className="border border-[#E4E2DA] bg-white rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-[#141413]">{loadError}</p>
              <button
                type="button"
                onClick={() => void loadCatalog()}
                className="px-4 py-2 bg-[#141413] text-[#F7F6F2] text-xs font-medium rounded-lg hover:bg-[#2a2a28] cursor-pointer self-start sm:self-auto"
              >
                Tentar de novo
              </button>
            </div>
          </div>
        )}

        {view === 'catalog' ? (
          <CatalogView
            query={query}
            departments={departments}
            activeDepartment={activeDepartment}
            activeSubcategories={activeSubcategories}
            brands={brands}
            activeBrands={activeBrands}
            availableSizes={availableSizes}
            activeSizes={activeSizes}
            activeUniverse={activeUniverse}
            sortMode={sortMode}
            totalCatalogCount={products.length}
            filteredCount={filteredProducts.length}
            pageProducts={pageProducts}
            currentPage={safeCurrentPage}
            totalPages={totalPages}
            pageSize={PRODUCTS_PER_PAGE}
            loading={loading}
            searchInputRef={catalogSearchInputRef}
            catalogTopRef={catalogTopRef}
            onQueryChange={(val) => handleQueryChange(val, false)}
            onSelectDepartment={(dept) => handleSelectDepartment(dept, false)}
            onToggleSubcategory={handleToggleSubcategory}
            onClearSubcategories={() => setActiveSubcategories([])}
            onToggleBrand={handleToggleBrand}
            onToggleSize={handleToggleSize}
            onClearSizes={handleClearSizes}
            onClearUniverse={() => {
              setActiveUniverse(null);
              setCurrentPage(1);
            }}
            onSortChange={handleSortChange}
            onClearAll={handleClearAll}
            onPageChange={handlePageChange}
            onBackHome={handleBackHome}
            onSelectProduct={(item) => setSelectedProduct(item)}
          />
        ) : (
          <>
            <HeroSearch
              query={query}
              departments={departments}
              activeDepartment={activeDepartment}
              activeSubcategories={activeSubcategories}
              brands={brands}
              activeBrands={activeBrands}
              availableSizes={availableSizes}
              activeSizes={activeSizes}
              totalCount={products.length}
              filteredCount={filteredProducts.length}
              onQueryChange={(val) => handleQueryChange(val, true, true)}
              onSelectDepartment={(dept) => handleSelectDepartment(dept, true)}
              onToggleSubcategory={handleToggleSubcategory}
              onClearSubcategories={() => setActiveSubcategories([])}
              onToggleBrand={handleToggleBrand}
              onToggleSize={handleToggleSize}
              onClearSizes={handleClearSizes}
              onSubmitSearch={() => {
                setCurrentPage(1);
                openCatalogView();
              }}
            />

            <section
              id="garimpos"
              className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-16"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-5 border-b border-[#E4E2DA] mb-8">
                <div>
                  <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-[-0.025em] text-[#141413]">
                    Destaques do catálogo
                  </h2>
                  <p className="text-sm text-[#5C5B57] mt-1">
                    Peças reais com estoque confirmado nas lojas listadas.
                  </p>
                </div>

                {products.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      handleClearAll();
                      openCatalogView();
                    }}
                    className="text-sm font-medium text-[#141413] inline-flex items-center gap-1.5 hover:underline underline-offset-4 cursor-pointer self-start sm:self-auto whitespace-nowrap"
                  >
                    Ver tudo
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              {loading ? (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div key={n} className="space-y-3">
                      <div className="aspect-[4/5] w-full bg-[#EFECE6] rounded-xl animate-pulse" />
                      <div className="h-3 w-1/3 bg-[#EFECE6] rounded animate-pulse" />
                      <div className="h-4 w-5/6 bg-[#EFECE6] rounded animate-pulse" />
                    </div>
                  ))}
                </div>
              ) : products.length === 0 ? (
                <div className="bg-white border border-[#E4E2DA] rounded-2xl p-10 sm:p-14 text-center">
                  <h3 className="font-display font-bold text-2xl text-[#141413] mb-2">
                    Catálogo em preparação
                  </h3>
                  <p className="text-sm text-[#5C5B57] max-w-md mx-auto">
                    As peças e grades reais das lojas estão sendo atualizadas. Assim que entrarem,
                    você poderá filtrar pelo seu tamanho aqui.
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-10">
                    {featuredProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        selectedSizes={getSelectedSizesForProduct(product, activeSizes)}
                        onSelect={(item) => setSelectedProduct(item)}
                      />
                    ))}
                  </div>

                  <div className="mt-10 flex justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        handleClearAll();
                        openCatalogView();
                      }}
                      className="h-12 px-7 rounded-xl bg-[#B8E600] text-[#141413] text-sm sm:text-[15px] font-semibold inline-flex items-center gap-2.5 hover:bg-[#A5CF00] transition-colors cursor-pointer tabular-nums"
                    >
                      Ver catálogo completo ({products.length}{' '}
                      {products.length === 1 ? 'peça' : 'peças'})
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </>
              )}
            </section>

            <UniverseSection
              departments={departments}
              onSelectDepartment={(dept) => handleSelectDepartment(dept, true)}
            />

            <ManifestoSection
              onExploreFeed={() => {
                handleClearAll();
                openCatalogView();
              }}
            />
          </>
        )}
      </main>

      <Footer
        departments={departments}
        onJumpSection={jumpToSection}
        onSelectDepartment={(dept) => handleSelectDepartment(dept, true)}
      />

      <CompareDrawer
        product={selectedProduct}
        selectedSizes={selectedProduct ? getSelectedSizesForProduct(selectedProduct, activeSizes) : []}
        onClose={() => setSelectedProduct(null)}
        onNavigateCategory={handleNavigateFromProduct}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <HazeApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}
