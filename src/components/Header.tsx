import { Menu, Search, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: (value: string) => void;
  onJumpSection: (sectionId: string) => void;
  onResetHome: () => void;
}

export function Header({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onJumpSection,
  onResetHome,
}: HeaderProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearchSubmit(searchQuery);
    setSearchOpen(false);
    setMenuOpen(false);
  };

  const handleNavClick = (sectionId: string) => {
    setMenuOpen(false);
    setSearchOpen(false);
    onJumpSection(sectionId);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F7F6F2]/95 backdrop-blur-sm border-b border-[#E4E2DA]">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Clean single-element wordmark */}
        <button
          type="button"
          onClick={() => {
            setMenuOpen(false);
            setSearchOpen(false);
            onResetHome();
          }}
          className="font-display font-extrabold text-[22px] tracking-[-0.04em] text-[#141413] hover:opacity-75 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
        >
          HAZE
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-7 text-[14px] font-medium text-[#5C5B57]"
        >
          <button
            type="button"
            onClick={() => handleNavClick('garimpos')}
            className="hover:text-[#141413] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Catálogo
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('universos')}
            className="hover:text-[#141413] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Departamentos
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('manifesto')}
            className="hover:text-[#141413] transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
            }}
            aria-label="Abrir busca"
            aria-expanded={searchOpen}
            className={`h-10 px-3.5 rounded-full border text-[13px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              searchOpen
                ? 'bg-[#141413] text-[#F7F6F2] border-[#141413]'
                : 'bg-white text-[#141413] border-[#E4E2DA] hover:border-[#141413]/40'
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
            }}
            aria-label="Abrir menu"
            aria-expanded={menuOpen}
            className="md:hidden h-10 w-10 rounded-full border border-[#E4E2DA] bg-white text-[#141413] inline-flex items-center justify-center hover:border-[#141413]/40 transition-colors cursor-pointer shrink-0"
          >
            {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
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
          className="md:hidden border-t border-[#E4E2DA] bg-white"
        >
          <div className="max-w-[1320px] mx-auto px-4 py-3 flex flex-col divide-y divide-[#E4E2DA]">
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
