import { ChevronDown, Menu, Search, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import hazeWordmark from '../assets/images/haze-wordmark-drip.png';
import { SUBCATEGORY_LABELS, type Department, type Subcategory } from '../types';

const SHOP_MENU_COLUMNS: {
  title: string;
  department: Department;
  subcategories: Subcategory[];
}[] = [
  { title: 'Camisetas', department: 'vestuario', subcategories: ['camisetas'] },
  { title: 'Bermudas e Cal\u00e7as', department: 'vestuario', subcategories: ['bermudas', 'calcas', 'shorts-feminino'] },
  { title: 'Moletons e Jaquetas', department: 'vestuario', subcategories: ['moletons', 'jaquetas'] },
  { title: 'Cal\u00e7ados', department: 'calcados', subcategories: ['tenis', 'chinelos'] },
  { title: 'Acess\u00f3rios', department: 'acessorios', subcategories: ['bones', 'toucas', 'mochilas-bolsas', 'carteiras-meias', 'oculos-relogios'] },
  { title: 'Surf e Skate', department: 'surf-skate', subcategories: ['neoprene-wetsuits', 'equipamentos'] },
];

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: (value: string) => void;
  onJumpSection: (sectionId: string) => void;
  onResetHome: () => void;
  onSelectShopCategory: (department: Department, subcategories?: Subcategory[]) => void;
}

export function Header({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onJumpSection,
  onResetHome,
  onSelectShopCategory,
}: HeaderProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [mobileShopOpen, setMobileShopOpen] = useState<string | null>(null);

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearchSubmit(searchQuery);
    setSearchOpen(false);
    setMenuOpen(false);
  };

  const handleNavClick = (sectionId: string) => {
    setMenuOpen(false);
    setSearchOpen(false);
    setShopOpen(false);
    onJumpSection(sectionId);
  };

  const handleShopCategoryClick = (department: Department, subcategories: Subcategory[]) => {
    setMenuOpen(false);
    setSearchOpen(false);
    setShopOpen(false);
    setMobileShopOpen(null);
    onSelectShopCategory(department, subcategories);
  };

  return (
    <header
      onMouseLeave={() => setShopOpen(false)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setShopOpen(false);
          setMenuOpen(false);
          setMobileShopOpen(null);
        }
      }}
      className="sticky top-0 z-40 bg-[#F7F6F2]/95 backdrop-blur-sm border-b border-[#E4E2DA]"
    >
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 h-[68px] flex items-center justify-between gap-6">
        {/* Zone 1: Clean single-element wordmark */}
        <button
          type="button"
          onClick={() => {
            setMenuOpen(false);
            setSearchOpen(false);
            onResetHome();
          }}
          className="-rotate-2 inline-flex shrink-0 cursor-pointer items-center justify-center transition-transform hover:rotate-0 focus-visible:outline-offset-4"
        >
          <img src={hazeWordmark} alt="HAZE — voltar ao início" className="h-10 w-[92px] object-contain sm:h-12 sm:w-[112px]" />
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Navega&#231;&#227;o principal"
          className="hidden md:flex h-full items-center gap-7 font-display text-[16px] font-bold uppercase tracking-wide text-[#1D221C]"
        >
          <div
            className="relative flex h-full items-center"
            onMouseEnter={() => setShopOpen(true)}
          >
            <button
              type="button"
              onClick={() => setShopOpen(true)}
              aria-haspopup="true"
              aria-expanded={shopOpen}
              aria-controls="shop-mega-menu"
              className="inline-flex h-full items-center gap-1 hover:text-[#141413] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Shop
              <ChevronDown className={`h-4 w-4 transition-transform ${shopOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
          </div>
          <button
            type="button"
            onMouseEnter={() => setShopOpen(false)}
            onClick={() => handleNavClick('universos')}
            className="h-full hover:text-[#141413] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Departamentos
          </button>
          <button
            type="button"
            onMouseEnter={() => setShopOpen(false)}
            onClick={() => handleNavClick('manifesto')}
            className="h-full hover:text-[#141413] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Sobre
          </button>
        </nav>

        {/* Zone 3: Primary quick action (search) + mobile menu */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSearchOpen((prev) => !prev);
              setMenuOpen(false);
              setShopOpen(false);
            }}
            aria-label="Abrir busca"
            aria-expanded={searchOpen}
            className={`h-10 px-3.5 border-2 text-[13px] font-bold uppercase inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              searchOpen
                ? 'bg-[#141413] text-[#F7F6F2] border-[#141413]'
                : 'bg-[#F7F6F2] text-[#1D221C] border-[#1D221C] hover:bg-[#B8E600]'
            }`}
          >
            {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            <span>Buscar</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMenuOpen((prev) => !prev);
              setSearchOpen(false);
              setShopOpen(false);
            }}
            aria-label="Abrir menu"
            aria-expanded={menuOpen}
            className="md:hidden h-10 w-10 border-2 border-[#1D221C] bg-[#F7F6F2] text-[#1D221C] inline-flex items-center justify-center hover:bg-[#B8E600] transition-colors cursor-pointer shrink-0"
          >
            {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div
        id="shop-mega-menu"
        aria-hidden={!shopOpen}
        className={`hidden md:block absolute left-0 top-full z-50 w-full border-y-2 border-[#1D221C] bg-[#F7F6F2] shadow-[0_8px_18px_rgba(29,34,28,0.14)] transition-[opacity,visibility] duration-200 motion-reduce:transition-none ${shopOpen ? 'visible opacity-100' : 'invisible opacity-0 pointer-events-none'}`}
      >
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-6 py-8 md:grid-cols-6 lg:px-10">
          {SHOP_MENU_COLUMNS.map((column) => (
            <section key={column.title} className="min-w-0">
              <h2 className="mb-4 text-xs font-black uppercase tracking-wider text-[#1D221C]">
                {column.title}
              </h2>
              <ul className="space-y-2.5">
                {column.subcategories.map((subcategory) => (
                  <li key={subcategory}>
                    <button
                      type="button"
                      tabIndex={shopOpen ? 0 : -1}
                      onClick={() => handleShopCategoryClick(column.department, [subcategory])}
                      className="text-left text-sm text-[#5C5B57] transition-colors hover:text-[#1D221C] hover:underline underline-offset-4 cursor-pointer"
                    >
                      {SUBCATEGORY_LABELS[subcategory]}
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                tabIndex={shopOpen ? 0 : -1}
                onClick={() => handleShopCategoryClick(column.department, column.subcategories)}
                className="mt-5 text-xs font-black uppercase tracking-wide text-[#1D221C] underline decoration-2 underline-offset-4 hover:text-[#5C5B57] cursor-pointer"
              >
                Ver tudo
              </button>
            </section>
          ))}
        </div>
      </div>

      {searchOpen && (
        <div className="border-t border-[#E4E2DA] bg-white">
          <form
            onSubmit={handleFormSubmit}
            className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-3 flex items-center gap-2.5"
          >
            <label htmlFor="header-search" className="sr-only">
              Buscar peça, marca ou categoria
            </label>
            <input
              id="header-search"
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar marca, bermuda, jaqueta, camiseta..."
              className="flex-1 h-11 px-4 bg-[#F7F6F2] text-[#141413] placeholder:text-[#5C5B57] text-sm rounded-lg border border-[#E4E2DA] focus:outline-none focus:border-[#141413]"
            />
            <button
              type="submit"
              className="h-11 px-5 bg-[#141413] text-[#F7F6F2] text-sm font-medium rounded-lg hover:bg-[#2a2a28] transition-colors whitespace-nowrap cursor-pointer"
            >
              Buscar
            </button>
          </form>
        </div>
      )}

      {menuOpen && (
        <nav
          aria-label="Menu mobile"
          className="md:hidden absolute left-0 top-full z-50 max-h-[calc(100dvh-68px)] w-full overflow-y-auto border-t border-[#E4E2DA] bg-white shadow-lg"
        >
          <div className="max-w-[1320px] mx-auto px-4 py-3 flex flex-col divide-y divide-[#E4E2DA]">
            <div className="border-b border-[#E4E2DA] py-2">
              <p className="px-1 py-2 text-xs font-black uppercase tracking-wider text-[#5C5B57]">Shop</p>
              {SHOP_MENU_COLUMNS.map((column) => (
                <section key={column.title} className="border-t border-[#E4E2DA]">
                  <button
                    type="button"
                    onClick={() => setMobileShopOpen((open) => open === column.title ? null : column.title)}
                    aria-expanded={mobileShopOpen === column.title}
                    className="flex w-full items-center justify-between py-3 text-left text-sm font-bold uppercase text-[#1D221C] cursor-pointer"
                  >
                    {column.title}
                    <ChevronDown className={`h-4 w-4 transition-transform ${mobileShopOpen === column.title ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </button>
                  {mobileShopOpen === column.title && (
                    <div className="pb-3 pl-3">
                      <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                        {column.subcategories.map((subcategory) => (
                          <button
                            key={subcategory}
                            type="button"
                            onClick={() => handleShopCategoryClick(column.department, [subcategory])}
                            className="py-1 text-left text-sm text-[#5C5B57] hover:text-[#1D221C] cursor-pointer"
                          >
                            {SUBCATEGORY_LABELS[subcategory]}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleShopCategoryClick(column.department, column.subcategories)}
                        className="mt-3 text-xs font-black uppercase tracking-wide text-[#1D221C] underline underline-offset-4 cursor-pointer"
                      >
                        Ver tudo
                      </button>
                    </div>
                  )}
                </section>
              ))}
            </div>
            {[
              { id: 'garimpos', label: 'Catálogo completo' },
              { id: 'universos', label: 'Departamentos' },
              { id: 'manifesto', label: 'Sobre a HAZE' },
              { id: 'radar', label: 'Novidades' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className="text-left py-3 text-sm font-medium text-[#141413] hover:text-[#5C5B57] transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
