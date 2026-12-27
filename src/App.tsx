
import { ArrowLeft, ArrowRight, Pencil, SlidersHorizontal } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CatalogView, type SortMode } from './components/CatalogView';
import { CompareDrawer } from './components/CompareDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FilterDrawer } from './components/FilterDrawer';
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
  DEPARTMENT_LABELS,
  DEPARTMENT_SUBCATEGORIES,
  SIZE_GROUP_LABELS,
  SIZE_GROUP_ORDER,
  type Department,
  type Product,
  type ProductGender,
  type SizeGroup,
  type SizeSelection,
  type Subcategory,
  type Universe,
  SUBCATEGORY_LABELS,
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

interface MySizeProfile {
  sizes: SizeSelection;
  genders: ProductGender[];
}

const PROFILE_STORAGE_KEY = 'haze_my_size_v1';

function readMySizeProfile(): MySizeProfile | null {
  try {
    const value = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!value) return null;
    const parsed = JSON.parse(value) as Partial<MySizeProfile>;
    if (!parsed.sizes || !Array.isArray(parsed.genders)) return null;
    return {
      sizes: {
        top: Array.isArray(parsed.sizes.top) ? parsed.sizes.top.filter((item): item is string => typeof item === 'string') : [],
        bottom: Array.isArray(parsed.sizes.bottom) ? parsed.sizes.bottom.filter((item): item is string => typeof item === 'string') : [],
        footwear: Array.isArray(parsed.sizes.footwear) ? parsed.sizes.footwear.filter((item): item is string => typeof item === 'string') : [],
      },
      genders: parsed.genders.filter((item): item is ProductGender => item === 'feminino' || item === 'masculino' || item === 'unissex'),
    };
  } catch {
    return null;
  }
}

function readFiltersFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const parseNumber = (key: string) => {
    const value = Number(params.get(`haze_${key}`));
    return params.has(`haze_${key}`) && Number.isFinite(value) && value >= 0 ? value : null;
  };
  const parseList = (key: string) => (params.get(`haze_${key}`) ?? '').split(',').map((item) => item.trim()).filter(Boolean);
  const sizes: SizeSelection = {
    top: parseList('size_top'), bottom: parseList('size_bottom'), footwear: parseList('size_footwear'),
  };
  return {
    query: params.get('haze_q') ?? '',
    department: DEPARTMENT_ORDER.includes(params.get('haze_department') as Department) ? params.get('haze_department') as Department : null,
    subcategories: parseList('categories').filter((item): item is Subcategory => DEPARTMENT_ORDER.some((department) => DEPARTMENT_SUBCATEGORIES[department].includes(item as Subcategory))),
    brands: parseList('brands'),
    sizes,
    genders: parseList('genders').filter((item): item is ProductGender => item === 'feminino' || item === 'masculino' || item === 'unissex'),
    universe: (['skate', 'surf', 'stoner-vintage'] as Universe[]).find((item) => item === params.get('haze_universe')) ?? null,
    sort: (['relevance', 'price-asc', 'price-desc', 'discount-desc'] as SortMode[]).find((item) => item === params.get('haze_sort')) ?? 'relevance',
    minPrice: parseNumber('min_price'), maxPrice: parseNumber('max_price'),
    mySizeEnabled: params.get('haze_my_size') === '1',
    profileSnapshot: params.get('haze_my_size') === '1' ? {
      sizes: { top: parseList('profile_size_top'), bottom: parseList('profile_size_bottom'), footwear: parseList('profile_size_footwear') },
      genders: parseList('profile_genders').filter((item): item is ProductGender => item === 'feminino' || item === 'masculino' || item === 'unissex'),
    } : null,
  };
}

function hasSelectedSizes(selection: SizeSelection): boolean {
  return SIZE_GROUP_ORDER.some((group) => selection[group].length > 0);
}

function productHasAnySizeInStock(product: Product, selection: SizeSelection): boolean {
  const group = getProductSizeGroup(product);
  const targetSizes = group ? selection[group] : [];
  if (targetSizes.length === 0) return false;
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

function buildDepartmentTree(products: Product[], countProducts: Product[] = products): DepartmentCount[] {
  const deptCounts = new Map<Department, number>();
  const subCounts = new Map<Subcategory, number>();

  for (const product of countProducts) {
    const { department, subcategory } = getProductTaxonomy(product);
    deptCounts.set(department, (deptCounts.get(department) ?? 0) + 1);
    subCounts.set(subcategory, (subCounts.get(subcategory) ?? 0) + 1);
  }

  const tree: DepartmentCount[] = [];
  for (const dept of DEPARTMENT_ORDER) {
    const total = deptCounts.get(dept) ?? 0;
    const subcategories = DEPARTMENT_SUBCATEGORIES[dept]
      .map((sub) => ({ key: sub, count: subCounts.get(sub) ?? 0 }))
      .filter((entry) => products.some((product) => getProductTaxonomy(product).department === dept && getProductTaxonomy(product).subcategory === entry.key));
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

  const [filterSeed] = useState(readFiltersFromUrl);
  const [mySizeProfile, setMySizeProfile] = useState<MySizeProfile | null>(() => filterSeed.profileSnapshot ?? (typeof window === 'undefined' ? null : readMySizeProfile()));
  const [mySizeEnabled, setMySizeEnabled] = useState(filterSeed.mySizeEnabled);
  const [profileEditing, setProfileEditing] = useState(false);
  const [profileDraftSizes, setProfileDraftSizes] = useState<SizeSelection>(() => mySizeProfile?.sizes ?? EMPTY_SIZE_SELECTION);
  const [profileDraftGenders, setProfileDraftGenders] = useState<ProductGender[]>(() => mySizeProfile?.genders ?? []);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const filterTriggerRef = useRef<HTMLButtonElement | null>(null);
  const mySizeTriggerRef = useRef<HTMLButtonElement | null>(null);
  const editMySizeTriggerRef = useRef<HTMLButtonElement | null>(null);
  const drawerReturnFocusRef = useRef<HTMLButtonElement | null>(null);
  const [view, setView] = useState<AppView>(() => window.location.search.includes('haze_') ? 'catalog' : 'home');
  const [query, setQuery] = useState(filterSeed.query);
  const [activeDepartment, setActiveDepartment] = useState<Department | null>(filterSeed.department);
  const [activeSubcategories, setActiveSubcategories] = useState<Subcategory[]>(filterSeed.subcategories);
  const [activeBrands, setActiveBrands] = useState<string[]>(filterSeed.brands);
  const [activeSizes, setActiveSizes] = useState<SizeSelection>(filterSeed.sizes);
  const [activeGenders, setActiveGenders] = useState<ProductGender[]>(filterSeed.genders);
  const [minPrice, setMinPrice] = useState<number | null>(filterSeed.minPrice);
  const [maxPrice, setMaxPrice] = useState<number | null>(filterSeed.maxPrice);
  const [activeUniverse, setActiveUniverse] = useState<Universe | null>(filterSeed.universe);
  const [sortMode, setSortMode] = useState<SortMode>(filterSeed.sort);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const catalogTopRef = useRef<HTMLElement | null>(null);
  const catalogSearchInputRef = useRef<HTMLInputElement | null>(null);
  const shouldFocusCatalogSearchRef = useRef(false);
  const productScrollPositionRef = useRef(0);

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
  }, [query, activeDepartment, activeSubcategories, activeBrands, activeSizes, activeGenders, minPrice, maxPrice, activeUniverse, sortMode, mySizeEnabled, mySizeProfile]);

  const effectiveSizes = useMemo<SizeSelection>(() => ({
    top: [...new Set([...activeSizes.top, ...(mySizeEnabled ? mySizeProfile?.sizes.top ?? [] : [])])],
    bottom: [...new Set([...activeSizes.bottom, ...(mySizeEnabled ? mySizeProfile?.sizes.bottom ?? [] : [])])],
    footwear: [...new Set([...activeSizes.footwear, ...(mySizeEnabled ? mySizeProfile?.sizes.footwear ?? [] : [])])],
  }), [activeSizes, mySizeEnabled, mySizeProfile]);
  const effectiveGenders = useMemo(() => [...new Set([...activeGenders, ...(mySizeEnabled ? mySizeProfile?.genders ?? [] : [])])], [activeGenders, mySizeEnabled, mySizeProfile]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    for (const key of [...params.keys()]) if (key.startsWith('haze_')) params.delete(key);
    const setList = (key: string, values: string[]) => { if (values.length) params.set(`haze_${key}`, values.join(',')); };
    if (query) params.set('haze_q', query);
    if (activeDepartment) params.set('haze_department', activeDepartment);
    setList('categories', activeSubcategories);
    setList('brands', activeBrands);
    setList('size_top', activeSizes.top);
    setList('size_bottom', activeSizes.bottom);
    setList('size_footwear', activeSizes.footwear);
    setList('genders', activeGenders);
    if (mySizeEnabled && mySizeProfile) {
      setList('profile_size_top', mySizeProfile.sizes.top);
      setList('profile_size_bottom', mySizeProfile.sizes.bottom);
      setList('profile_size_footwear', mySizeProfile.sizes.footwear);
      setList('profile_genders', mySizeProfile.genders);
    }
    if (activeUniverse) params.set('haze_universe', activeUniverse);
    if (sortMode !== 'relevance') params.set('haze_sort', sortMode);
    if (minPrice !== null) params.set('haze_min_price', String(minPrice));
    if (maxPrice !== null) params.set('haze_max_price', String(maxPrice));
    if (mySizeEnabled) params.set('haze_my_size', '1');
    const next = `${window.location.pathname}${params.size ? `?${params.toString()}` : ''}${window.location.hash}`;
    window.history.replaceState(window.history.state, '', next);
  }, [query, activeDepartment, activeSubcategories, activeBrands, activeSizes, activeGenders, mySizeProfile, activeUniverse, sortMode, minPrice, maxPrice, mySizeEnabled]);

  useEffect(() => {
    const restoreFilters = () => {
      const next = readFiltersFromUrl();
      setQuery(next.query);
      setActiveDepartment(next.department);
      setActiveSubcategories(next.subcategories);
      setActiveBrands(next.brands);
      setActiveSizes(next.sizes);
      setActiveGenders(next.genders);
      if (next.profileSnapshot) setMySizeProfile(next.profileSnapshot);
      setMySizeEnabled(next.mySizeEnabled);
      setMinPrice(next.minPrice);
      setMaxPrice(next.maxPrice);
      setActiveUniverse(next.universe);
      setSortMode(next.sort);
      setCurrentPage(1);
    };
    window.addEventListener('popstate', restoreFilters);
    return () => window.removeEventListener('popstate', restoreFilters);
  }, []);

  const departments = useMemo(() => buildDepartmentTree(products), [products]);

  const categoryScopedProducts = useMemo(() => {
    const queryMatched = query.trim()
      ? searchCatalogProducts(products, query)
      : products;

    return queryMatched.filter((p) => {
      if (activeUniverse && p.universe !== activeUniverse) return false;
      if (effectiveGenders.length > 0 && (!p.gender || !effectiveGenders.includes(p.gender))) return false;
      if (activeDepartment || activeSubcategories.length > 0) {
        const taxonomy = getProductTaxonomy(p);
        if (activeDepartment && taxonomy.department !== activeDepartment) return false;
        if (activeSubcategories.length > 0 && !activeSubcategories.includes(taxonomy.subcategory)) {
          return false;
        }
      }
      return true;
    });
  }, [products, query, activeDepartment, activeSubcategories, activeUniverse, effectiveGenders]);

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
    const priceScopedProducts = brandScopedProducts.filter((product) => {
      if (minPrice === null && maxPrice === null) return true;
      const price = getScopedMinPrice(product, []);
      return price !== null && (minPrice === null || price >= minPrice) && (maxPrice === null || price <= maxPrice);
    });
    for (const product of priceScopedProducts) {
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
  }, [brandScopedProducts, minPrice, maxPrice]);

  const drawerDepartments = useMemo(() => {
    const candidates = products.filter((product) => {
      if (query.trim() && !searchCatalogProducts([product], query).length) return false;
      if (activeUniverse && product.universe !== activeUniverse) return false;
      if (activeBrands.length && !activeBrands.includes(product.brand)) return false;
      if (effectiveGenders.length && (!product.gender || !effectiveGenders.includes(product.gender))) return false;
      if (hasSelectedSizes(effectiveSizes) && !productHasAnySizeInStock(product, effectiveSizes)) return false;
      const price = getScopedMinPrice(product, getSelectedSizesForProduct(product, effectiveSizes));
      return price !== null && (minPrice === null || price >= minPrice) && (maxPrice === null || price <= maxPrice);
    });
    return buildDepartmentTree(products, candidates);
  }, [products, query, activeUniverse, activeBrands, effectiveGenders, effectiveSizes, minPrice, maxPrice]);


  const profileSizeOptions = useMemo<Record<SizeGroup, SizeCount[]>>(() => {
    const ids: Record<SizeGroup, Map<string, Set<string>>> = { top: new Map(), bottom: new Map(), footwear: new Map() };
    for (const product of products) {
      const group = getProductSizeGroup(product);
      if (!group) continue;
      for (const offer of product.offers) {
        if (!offer.inStock) continue;
        for (const raw of offer.sizesAvailable) {
          const size = raw.trim().toUpperCase();
          if (!size) continue;
          const productIds = ids[group].get(size) ?? new Set<string>();
          productIds.add(product.id);
          ids[group].set(size, productIds);
        }
      }
    }
    return Object.fromEntries(SIZE_GROUP_ORDER.map((group) => [group, sortSizes(ids[group].keys()).map((size) => ({ size, count: ids[group].get(size)?.size ?? 0 }))])) as Record<SizeGroup, SizeCount[]>;
  }, [products]);

  const drawerSizeOptions = useMemo<Record<SizeGroup, SizeCount[]>>(() => {
    return Object.fromEntries(SIZE_GROUP_ORDER.map((group) => {
      const current = new Map(availableSizes[group].map(({ size, count }) => [size, count]));
      const options = new Map<string, number>();
      for (const { size, count } of profileSizeOptions[group]) options.set(size, current.get(size) ?? 0);
      for (const { size, count } of availableSizes[group]) options.set(size, count);
      for (const size of activeSizes[group]) if (!options.has(size)) options.set(size, 0);
      return [group, sortSizes(options.keys()).map((size) => ({ size, count: options.get(size) ?? 0 }))];
    })) as Record<SizeGroup, SizeCount[]>;
  }, [availableSizes, profileSizeOptions, activeSizes]);

  const priceBounds = useMemo(() => {
    const values = products.flatMap((product) => product.offers.map((offer) => offer.price).filter((price) => Number.isFinite(price) && price > 0));
    if (values.length === 0) return { min: 0, max: 0 };
    return { min: Math.floor(Math.min(...values)), max: Math.ceil(Math.max(...values)) };
  }, [products]);

  const brands = useMemo<BrandCount[]>(() => {
    const sizeScopedProducts = hasSelectedSizes(effectiveSizes)
      ? categoryScopedProducts.filter((product) => productHasAnySizeInStock(product, effectiveSizes))
      : categoryScopedProducts;
    const scopedProducts = sizeScopedProducts.filter((product) => {
      if (minPrice === null && maxPrice === null) return true;
      const price = getScopedMinPrice(product, getSelectedSizesForProduct(product, effectiveSizes));
      return price !== null && (minPrice === null || price >= minPrice) && (maxPrice === null || price <= maxPrice);
    });
    const productIdsByBrand = new Map<string, Set<string>>();
    for (const product of scopedProducts) {
      const productIds = productIdsByBrand.get(product.brand) ?? new Set<string>();
      productIds.add(product.id);
      productIdsByBrand.set(product.brand, productIds);
    }
    return Array.from(productIdsByBrand, ([key, productIds]) => ({ key, count: productIds.size }))
      .sort((a, b) => a.key.localeCompare(b.key, 'pt-BR'));
  }, [categoryScopedProducts, effectiveSizes, minPrice, maxPrice]);

  const featuredProducts = useMemo(
    () => pickHomeHighlights(products, HOME_HIGHLIGHTS_COUNT),
    [products],
  );

  const filteredProducts = useMemo(() => {
    const inStockAndGenderMatched = brandScopedProducts.filter((product) =>
      (!hasSelectedSizes(effectiveSizes) || productHasAnySizeInStock(product, effectiveSizes)) &&
      (effectiveGenders.length === 0 || Boolean(product.gender && effectiveGenders.includes(product.gender))),
    );
    const priced = inStockAndGenderMatched.filter((product) => {
      const price = getScopedMinPrice(product, getSelectedSizesForProduct(product, effectiveSizes));
      return price !== null && (minPrice === null || price >= minPrice) && (maxPrice === null || price <= maxPrice);
    });
    const matched = minPrice === null && maxPrice === null ? inStockAndGenderMatched : priced;

    if (sortMode === 'price-asc') {
      return [...matched].sort(
        (a, b) => (getScopedMinPrice(a, getSelectedSizesForProduct(a, effectiveSizes)) ?? Infinity) - (getScopedMinPrice(b, getSelectedSizesForProduct(b, effectiveSizes)) ?? Infinity),
      );
    }
    if (sortMode === 'price-desc') {
      return [...matched].sort(
        (a, b) => (getScopedMinPrice(b, getSelectedSizesForProduct(b, effectiveSizes)) ?? -1) - (getScopedMinPrice(a, getSelectedSizesForProduct(a, effectiveSizes)) ?? -1),
      );
    }
    if (sortMode === 'discount-desc') {
      return [...matched].sort(
        (a, b) => getScopedDiscount(b, getSelectedSizesForProduct(b, effectiveSizes)) - getScopedDiscount(a, getSelectedSizesForProduct(a, effectiveSizes)),
      );
    }
    return matched;
  }, [brandScopedProducts, effectiveSizes, effectiveGenders, minPrice, maxPrice, sortMode]);

  const genderCounts = useMemo<Record<ProductGender, number>>(() => ({
    feminino: filteredProducts.filter((product) => product.gender === 'feminino').length,
    masculino: filteredProducts.filter((product) => product.gender === 'masculino').length,
    unissex: filteredProducts.filter((product) => product.gender === 'unissex').length,
  }), [filteredProducts]);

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

  const handleToggleGender = (gender: ProductGender) => setActiveGenders((current) => toggleSelection(current, gender));
  const handleToggleProfileSize = (group: SizeGroup, size: string) => setProfileDraftSizes((current) => ({ ...current, [group]: toggleSelection(current[group], size) }));
  const handleToggleProfileGender = (gender: ProductGender) => setProfileDraftGenders((current) => toggleSelection(current, gender));
  const handleOpenFilterDrawer = (editProfile = false, source: 'filter' | 'my-size' | 'edit-profile' = 'filter') => {
    drawerReturnFocusRef.current = source === 'filter' ? filterTriggerRef.current : source === 'my-size' ? mySizeTriggerRef.current : editMySizeTriggerRef.current;
    if (editProfile) {
      setProfileDraftSizes(mySizeProfile?.sizes ?? EMPTY_SIZE_SELECTION);
      setProfileDraftGenders(mySizeProfile?.genders ?? []);
    }
    setProfileEditing(editProfile);
    setFilterDrawerOpen(true);
  };
  const handleCloseFilterDrawer = useCallback(() => {
    setFilterDrawerOpen(false);
    setProfileEditing(false);
    window.requestAnimationFrame(() => drawerReturnFocusRef.current?.focus());
  }, []);
  const handleMySizeButton = () => {
    if (!mySizeProfile) {
      handleOpenFilterDrawer(true, 'my-size');
      return;
    }
    setMySizeEnabled((enabled) => !enabled);
  };
  const handleSaveMySize = () => {
    const nextProfile = { sizes: profileDraftSizes, genders: profileDraftGenders };
    setMySizeProfile(nextProfile);
    try { localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(nextProfile)); } catch { /* Browser storage may be unavailable. */ }
    setMySizeEnabled(true);
    handleCloseFilterDrawer();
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
    setActiveGenders([]);
    setMinPrice(null);
    setMaxPrice(null);
    setMySizeEnabled(false);
    setActiveUniverse(null);
    setSortMode('relevance');
    setCurrentPage(1);
  };

  const handleSelectShopCategory = (department: Department, subcategories?: Subcategory[]) => {
    handleClearAll();
    setActiveDepartment(department);
    setActiveSubcategories(subcategories ?? []);
    openCatalogView();
  };
  const openSelectedProduct = useCallback((product: Product) => {
    productScrollPositionRef.current = window.scrollY;
    setSelectedProduct(product);
  }, []);
  const closeSelectedProduct = useCallback(() => {
    setSelectedProduct(null);
    window.requestAnimationFrame(() => window.scrollTo({ top: productScrollPositionRef.current, behavior: 'auto' }));
  }, []);

  const handleBackHome = () => {
    handleClearAll();
    setView('home');
    scrollToTopSmooth();
  };

  const activeFilterCount = Number(activeDepartment !== null) + activeSubcategories.length + activeBrands.length +
    activeSizes.top.length + activeSizes.bottom.length + activeSizes.footwear.length + activeGenders.length +
    Number(minPrice !== null) + Number(maxPrice !== null) + Number(activeUniverse !== null) + Number(mySizeEnabled);
  const filterChips: Array<{ key: string; label: string; remove: () => void }> = [];
  if (query.trim()) filterChips.push({ key: 'query', label: `Busca: ${query.trim()}`, remove: () => setQuery('') });
  if (activeDepartment) filterChips.push({ key: 'department', label: DEPARTMENT_LABELS[activeDepartment], remove: () => setActiveDepartment(null) });
  for (const subcategory of activeSubcategories) filterChips.push({ key: `subcategory-${subcategory}`, label: SUBCATEGORY_LABELS[subcategory], remove: () => setActiveSubcategories((current) => current.filter((value) => value !== subcategory)) });
  for (const brand of activeBrands) filterChips.push({ key: `brand-${brand}`, label: brand, remove: () => setActiveBrands((current) => current.filter((value) => value !== brand)) });
  for (const group of SIZE_GROUP_ORDER) for (const size of activeSizes[group]) filterChips.push({ key: `size-${group}-${size}`, label: `${SIZE_GROUP_LABELS[group]} ${size}`, remove: () => handleToggleSize(group, size) });
  for (const gender of activeGenders) filterChips.push({ key: `gender-${gender}`, label: gender, remove: () => handleToggleGender(gender) });
  if (minPrice !== null) filterChips.push({ key: 'min-price', label: `A partir de R$ ${minPrice}`, remove: () => setMinPrice(null) });
  if (maxPrice !== null) filterChips.push({ key: 'max-price', label: `Até R$ ${maxPrice}`, remove: () => setMaxPrice(null) });
  if (activeUniverse) filterChips.push({ key: 'universe', label: activeUniverse, remove: () => setActiveUniverse(null) });
  if (mySizeEnabled) filterChips.push({ key: 'my-size', label: 'Meu tamanho ligado', remove: () => setMySizeEnabled(false) });

  const handleClearPanel = () => {
    if (profileEditing) {
      setProfileDraftSizes(EMPTY_SIZE_SELECTION);
      setProfileDraftGenders([]);
    } else {
      handleClearAll();
    }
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
        onSelectShopCategory={handleSelectShopCategory}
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

        {view === 'catalog' && <div className="sticky top-[68px] z-30 border-b-2 border-[#1D221C] bg-[#F7F6F2]/95 shadow-sm backdrop-blur-sm">
          <div className="mx-auto flex max-w-[1320px] items-center gap-2 px-3 py-2 sm:px-6 lg:px-10">
            <button ref={filterTriggerRef} type="button" onClick={() => handleOpenFilterDrawer(false, 'filter')} aria-haspopup="dialog" aria-expanded={filterDrawerOpen}
            className="inline-flex min-h-12 shrink-0 items-center gap-1.5 border-2 border-[#1D221C] bg-[#1D221C] px-2 text-[10px] font-bold uppercase text-[#F7F6F2] shadow-[3px_3px_0_#B8E600] sm:gap-2 sm:px-4 sm:text-xs">
              <SlidersHorizontal className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" /> Filtrar ({activeFilterCount})
            </button>
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <button ref={mySizeTriggerRef} type="button" onClick={handleMySizeButton} aria-pressed={mySizeEnabled}
                className={`min-h-12 shrink-0 whitespace-nowrap border-2 px-2 text-[10px] font-bold uppercase sm:px-4 sm:text-xs ${mySizeEnabled ? 'border-[#1D221C] bg-[#B8E600] text-[#1D221C]' : 'border-[#1D221C]/25 bg-white text-[#1D221C]'}`}>
                Meu tamanho {mySizeEnabled ? '· ligado' : ''}
              </button>
              {mySizeProfile && <button ref={editMySizeTriggerRef} type="button" aria-label="Editar meu tamanho" onClick={() => handleOpenFilterDrawer(true, 'edit-profile')} className="inline-flex min-h-12 min-w-12 items-center justify-center border-2 border-[#1D221C]/25 bg-white text-[#1D221C]" title="Editar meu tamanho"><Pencil className="h-4 w-4" /></button>}
            </div>
            <label className="flex min-h-12 shrink-0 items-center gap-1 border-2 border-[#1D221C]/25 bg-white px-2 text-[10px] font-bold uppercase text-[#1D221C] sm:gap-2 sm:px-3 sm:text-xs">
              <span className="hidden sm:inline">Ordenar</span>
              <select aria-label="Ordenar resultados" value={sortMode} onChange={(event) => handleSortChange(event.target.value as SortMode)} className="max-w-[92px] bg-transparent text-xs font-semibold sm:max-w-none">
                <option value="relevance">Relevância</option><option value="price-asc">Menor preço</option><option value="price-desc">Maior preço</option><option value="discount-desc">Maior desconto</option>
              </select>
            </label>
          </div>
          {filterChips.length > 0 && <div className="no-scrollbar mx-auto flex max-w-[1320px] gap-2 overflow-x-auto px-3 pb-2 sm:px-6 lg:px-10" aria-label="Filtros ativos">
            {filterChips.map((chip) => <button key={chip.key} type="button" onClick={chip.remove} className="inline-flex min-h-12 shrink-0 items-center gap-1 rounded-full border border-[#1D221C] bg-white px-3 text-xs font-semibold text-[#1D221C] shadow-[2px_2px_0_#B8E600]">{chip.label}<span aria-hidden="true">×</span></button>)}
            <button type="button" onClick={handleClearAll} className="min-h-12 shrink-0 px-2 text-xs font-bold underline">Limpar tudo</button>
          </div>}
        </div>}

        {view === 'catalog' ? (
          <CatalogView
            query={query}
            activeDepartment={activeDepartment}
            activeSubcategories={activeSubcategories}
            activeBrands={activeBrands}
            activeSizes={effectiveSizes}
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
            onClearAll={handleClearAll}
            onPageChange={handlePageChange}
            onBackHome={handleBackHome}
            onSelectProduct={openSelectedProduct}
          />
        ) : (
          <>
            <HeroSearch
              query={query}
              departments={departments}
              totalCount={products.length}
              filteredCount={filteredProducts.length}
              onQueryChange={(val) => handleQueryChange(val, true, true)}
              onSelectDepartment={(dept) => handleSelectDepartment(dept, true)}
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
                        selectedSizes={getSelectedSizesForProduct(product, effectiveSizes)}
                        onSelect={openSelectedProduct}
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

      <FilterDrawer
        open={filterDrawerOpen}
        onClose={handleCloseFilterDrawer}
        count={filteredProducts.length}
        departments={drawerDepartments}
        brands={brands}
        availableSizes={drawerSizeOptions}
        genderCounts={genderCounts}
        activeDepartment={activeDepartment}
        activeSubcategories={activeSubcategories}
        activeBrands={activeBrands}
        activeSizes={activeSizes}
        activeGenders={activeGenders}
        minPrice={minPrice}
        maxPrice={maxPrice}
        priceBounds={priceBounds}
        profileEditing={profileEditing}
        profileSizes={profileDraftSizes}
        profileGenders={profileDraftGenders}
        profileSizeOptions={profileSizeOptions}
        onSelectDepartment={(department) => handleSelectDepartment(department, false)}
        onToggleSubcategory={handleToggleSubcategory}
        onToggleBrand={handleToggleBrand}
        onToggleSize={handleToggleSize}
        onToggleGender={handleToggleGender}
        onSetMinPrice={setMinPrice}
        onSetMaxPrice={setMaxPrice}
        onClear={handleClearPanel}
        onToggleProfileSize={handleToggleProfileSize}
        onToggleProfileGender={handleToggleProfileGender}
        onSaveProfile={handleSaveMySize}
      />

      <CompareDrawer
        product={selectedProduct}
        selectedSizes={selectedProduct ? getSelectedSizesForProduct(selectedProduct, effectiveSizes) : []}
        onClose={closeSelectedProduct}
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
