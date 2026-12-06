import React, { useState } from 'react';
import { Shield, ArrowRight, Menu, X } from 'lucide-react';

interface PublicNavbarProps {
  onNavigate: (route: string) => void;
  onOpenAbout?: () => void;
  onOpenContact?: () => void;
}

export const PublicNavbar: React.FC<PublicNavbarProps> = ({
  onNavigate,
  onOpenAbout,
  onOpenContact
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand Logo & Name */}
        <div
          onClick={() => onNavigate('home')}
          className="flex items-center gap-3 cursor-pointer group select-none"
        >
          <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold shadow-md shadow-blue-600/20 group-hover:bg-blue-700 transition-colors">
            <span className="tracking-tight text-base">LC</span>
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-base font-bold text-slate-900 tracking-tight">LogiControl</span>
            </div>
            <p className="text-[10px] text-blue-600 font-semibold tracking-wide uppercase leading-none">
              AI Logistics Control Tower
            </p>
          </div>
        </div>

        {/* Public Desktop Navigation Links (Section 1: Home, Features, Solutions, About, Contact) */}
        <nav className="hidden md:flex items-center gap-7 text-xs font-semibold text-slate-600">
          <button
            onClick={() => scrollToSection('hero')}
            className="hover:text-blue-600 transition-colors cursor-pointer"
          >
            Home
          </button>
          <button
            onClick={() => scrollToSection('features')}
            className="hover:text-blue-600 transition-colors cursor-pointer"
          >
            Features
          </button>
          <button
            onClick={() => scrollToSection('solutions')}
            className="hover:text-blue-600 transition-colors cursor-pointer"
          >
            Solutions
          </button>
          <button
            onClick={() => scrollToSection('data-intelligence')}
            className="hover:text-blue-600 transition-colors cursor-pointer"
          >
            Data &amp; AI
          </button>
          <button
            onClick={() => (onOpenAbout ? onOpenAbout() : scrollToSection('about'))}
            className="hover:text-blue-600 transition-colors cursor-pointer"
          >
            About
          </button>
          <button
            onClick={() => (onOpenContact ? onOpenContact() : scrollToSection('contact'))}
            className="hover:text-blue-600 transition-colors cursor-pointer"
          >
            Contact
          </button>
        </nav>

        {/* Action Buttons: Login & Get Started */}
        <div className="hidden sm:flex items-center gap-3">
          <button
            onClick={() => onNavigate('login')}
            className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:text-blue-600 hover:bg-slate-50 rounded-lg transition-colors border border-transparent hover:border-slate-200"
          >
            Sign In
          </button>
          <button
            onClick={() => onNavigate('signup')}
            className="btn-primary-animated flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-all"
          >
            <span>Get Started</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Mobile menu button */}
        <div className="flex md:hidden items-center gap-2">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-slate-600 hover:text-slate-900 rounded-lg"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3 text-xs font-semibold text-slate-700 shadow-xl">
          <button
            onClick={() => scrollToSection('hero')}
            className="block w-full text-left py-2 hover:text-blue-600"
          >
            Home
          </button>
          <button
            onClick={() => scrollToSection('features')}
            className="block w-full text-left py-2 hover:text-blue-600"
          >
            Features
          </button>
          <button
            onClick={() => scrollToSection('solutions')}
            className="block w-full text-left py-2 hover:text-blue-600"
          >
            Solutions
          </button>
          <button
            onClick={() => scrollToSection('data-intelligence')}
            className="block w-full text-left py-2 hover:text-blue-600"
          >
            Data &amp; AI
          </button>
          <button
            onClick={() => (onOpenAbout ? onOpenAbout() : scrollToSection('about'))}
            className="block w-full text-left py-2 hover:text-blue-600"
          >
            About
          </button>
          <button
            onClick={() => (onOpenContact ? onOpenContact() : scrollToSection('contact'))}
            className="block w-full text-left py-2 hover:text-blue-600"
          >
            Contact
          </button>

          <div className="pt-3 border-t border-slate-100 flex gap-2">
            <button
              onClick={() => onNavigate('login')}
              className="flex-1 py-2 text-center text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg"
            >
              Sign In
            </button>
            <button
              onClick={() => onNavigate('signup')}
              className="btn-primary-animated flex-1 py-2 text-center text-xs font-semibold text-white bg-blue-600 rounded-lg shadow-sm"
            >
              Get Started
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
