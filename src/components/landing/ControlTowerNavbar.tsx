import React, { useState } from 'react';
import { Globe, ChevronDown, Menu, X } from 'lucide-react';

interface ControlTowerNavbarProps {
  onNavigate?: (route: string) => void;
  onOpenAbout?: () => void;
  onOpenSolutions?: () => void;
  onOpenFeatures?: () => void;
  onOpenTechnology?: () => void;
}

export const ControlTowerNavbar: React.FC<ControlTowerNavbarProps> = ({
  onNavigate,
  onOpenAbout,
  onOpenSolutions,
  onOpenFeatures,
  onOpenTechnology
}) => {
  const [langOpen, setLangOpen] = useState(false);
  const [selectedLang, setSelectedLang] = useState('English');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const languages = ['English', 'Español', 'Deutsch', 'Français', '中文', '日本語'];

  const handleNavClick = (route: string) => {
    if (route === 'home' && onNavigate) onNavigate('home');
    else if (route === 'solutions' && onOpenSolutions) onOpenSolutions();
    else if (route === 'features' && onOpenFeatures) onOpenFeatures();
    else if (route === 'technology' && onOpenTechnology) onOpenTechnology();
    else if (route === 'about' && onOpenAbout) onOpenAbout();
    else if (onNavigate) onNavigate(route);
    setMobileMenuOpen(false);
  };

  return (
    <header className="relative z-30 w-full px-2.5 sm:px-6 lg:px-12 py-4 sm:py-5 flex items-center justify-between gap-2 bg-transparent">
      {/* LEFT: LogiControl logo & brand */}
      <div 
        onClick={() => handleNavClick('home')} 
        className="flex min-w-0 items-center gap-2 sm:gap-3.5 cursor-pointer group"
      >
        <div className="relative flex h-11 w-11 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 via-blue-600 to-indigo-700 p-0.5 shadow-lg shadow-cyan-500/20 group-hover:shadow-cyan-400/40 transition-all duration-300">
          <img
            src="/logicontrol-logo.png"
            alt=""
            className="w-full h-full rounded-[10px] object-contain"
          />
          <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-300" />
          </span>
        </div>

        <div className="min-w-0 flex flex-col">
          <span className="whitespace-nowrap text-lg sm:text-[22px] lg:text-2xl font-extrabold tracking-tight text-white flex items-center gap-1.5 font-sans">
            <span><span className="text-white">LOGI</span><span className="text-cyan-400">CONTROL</span></span>
            <span className="hidden sm:inline-flex text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-mono uppercase tracking-widest font-semibold">
              AI
            </span>
          </span>
          <span className="whitespace-nowrap text-[10px] sm:text-[11px] font-medium tracking-[0.08em] leading-tight text-cyan-200/90 uppercase">
            AI Logistics Control Tower
          </span>
        </div>
      </div>

      {/* CENTER: Navigation Links (Desktop) */}
      <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-200">
        <button
          onClick={() => handleNavClick('solutions')}
          className="hover:text-cyan-400 transition-colors cursor-pointer text-slate-200"
        >
          Solutions
        </button>
        <button
          onClick={() => handleNavClick('features')}
          className="hover:text-cyan-400 transition-colors cursor-pointer text-slate-200"
        >
          Features
        </button>
        <button
          onClick={() => handleNavClick('technology')}
          className="hover:text-cyan-400 transition-colors cursor-pointer text-slate-200"
        >
          Technology
        </button>
        <button
          onClick={() => handleNavClick('about')}
          className="hover:text-cyan-400 transition-colors cursor-pointer text-slate-200"
        >
          About
        </button>
      </nav>

      {/* RIGHT: Globe icon / Language Dropdown + Mobile toggle */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-4">
        {/* Language selector */}
        <div className="relative">
          <button
            onClick={() => setLangOpen(!langOpen)}
            className="flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 transition-all cursor-pointer backdrop-blur-sm"
          >
            <Globe className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">{selectedLang}</span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {langOpen && (
            <div className="absolute right-0 mt-2 w-32 bg-slate-900/95 border border-cyan-500/20 rounded-xl shadow-xl shadow-black/60 backdrop-blur-xl py-1 z-50 text-xs">
              {languages.map((lang) => (
                <button
                  key={lang}
                  onClick={() => {
                    setSelectedLang(lang);
                    setLangOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 transition-colors cursor-pointer ${
                    selectedLang === lang
                      ? 'text-cyan-400 bg-cyan-950/40 font-semibold'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Mobile menu hamburger */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="md:hidden p-2 rounded-lg bg-white/5 border border-white/10 text-slate-200 hover:text-white cursor-pointer"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="absolute top-full left-0 right-0 bg-[#07112a]/95 border-b border-cyan-500/20 backdrop-blur-2xl p-6 flex flex-col gap-4 text-sm font-medium text-slate-200 md:hidden z-50">
          <button
            onClick={() => handleNavClick('home')}
            className="text-left py-2 hover:text-cyan-400 border-b border-white/5"
          >
            Home
          </button>
          <button
            onClick={() => handleNavClick('solutions')}
            className="text-left py-2 hover:text-cyan-400 border-b border-white/5"
          >
            Solutions
          </button>
          <button
            onClick={() => handleNavClick('features')}
            className="text-left py-2 hover:text-cyan-400 border-b border-white/5"
          >
            Features
          </button>
          <button
            onClick={() => handleNavClick('technology')}
            className="text-left py-2 hover:text-cyan-400 border-b border-white/5"
          >
            Technology
          </button>
          <button
            onClick={() => handleNavClick('about')}
            className="text-left py-2 hover:text-cyan-400"
          >
            About
          </button>
        </div>
      )}
    </header>
  );
};
