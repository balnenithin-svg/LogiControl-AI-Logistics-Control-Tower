import React from 'react';

interface PublicFooterProps {
  onNavigate: (route: string) => void;
  onOpenAbout?: () => void;
  onOpenContact?: () => void;
}

export const PublicFooter: React.FC<PublicFooterProps> = ({
  onNavigate,
  onOpenAbout,
  onOpenContact
}) => {
  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <footer className="bg-slate-950 text-slate-400 py-12 border-t border-slate-900 select-none">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-8 pb-8 border-b border-slate-900">
          {/* Brand */}
          <div className="text-center md:text-left space-y-1">
            <div className="flex items-center justify-center md:justify-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-sm">
                LC
              </div>
              <span className="text-base font-bold text-white tracking-tight">LogiControl</span>
            </div>
            <p className="text-xs text-slate-500 font-medium">
              AI Logistics Control Tower &amp; Customer Operations Platform
            </p>
          </div>

          {/* Navigation Links per Section 10 */}
          <nav className="flex flex-wrap items-center justify-center gap-6 text-xs font-semibold text-slate-400">
            <button
              onClick={() => scrollTo('hero')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Home
            </button>
            <button
              onClick={() => scrollTo('features')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Features
            </button>
            <button
              onClick={() => scrollTo('solutions')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Solutions
            </button>
            <button
              onClick={() => (onOpenAbout ? onOpenAbout() : scrollTo('about'))}
              className="hover:text-white transition-colors cursor-pointer"
            >
              About
            </button>
            <button
              onClick={() => (onOpenContact ? onOpenContact() : scrollTo('contact'))}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Contact
            </button>
            <button
              onClick={() => onNavigate('login')}
              className="hover:text-white text-blue-400 transition-colors cursor-pointer"
            >
              Login
            </button>
          </nav>
        </div>

        {/* Copyright notice */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500 gap-4">
          <div>
            &copy; {new Date().getFullYear()} LogiControl. All rights reserved.
          </div>
          <div className="flex items-center gap-4 text-slate-500">
            <span>Production Internship Engineering System</span>
            <span>·</span>
            <span>Supabase Dynamic Sync</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
