import React, { useState } from 'react';
import { EnterpriseLandingLoginPage } from '../landing/EnterpriseLandingLoginPage';
import { PublicNavbar } from './PublicNavbar';
import { HeroSection } from './HeroSection';
import { FeaturesSection } from './FeaturesSection';
import { SolutionsSection } from './SolutionsSection';
import { HowItWorksSection } from './HowItWorksSection';
import { DataAndAISection } from './DataAndAISection';
import { AIAssistantSection } from './AIAssistantSection';
import { SecuritySection } from './SecuritySection';
import { CTASection } from './CTASection';
import { PublicFooter } from './PublicFooter';
import { AboutModal } from './AboutModal';
import { ContactModal } from './ContactModal';
import { UserRole } from '../../types/logistics';
import { ArrowLeft, BookOpen, Layers } from 'lucide-react';

interface PublicHomePageProps {
  onNavigate: (route: string) => void;
  onOpenAIModal?: () => void;
  onSuccessLogin?: (role: UserRole) => void;
}

export const PublicHomePage: React.FC<PublicHomePageProps> = ({
  onNavigate,
  onOpenAIModal,
  onSuccessLogin
}) => {
  const [showExtendedDocumentation, setShowExtendedDocumentation] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);

  // Default: Show the Cinematic Enterprise Landing & Login Portal
  if (!showExtendedDocumentation) {
    return (
      <div className="relative min-h-screen">
        <EnterpriseLandingLoginPage
          onNavigate={onNavigate}
          onSuccessLogin={onSuccessLogin}
        />

        {/* Floating badge at bottom to inspect extended technical documentation */}
        <div className="fixed bottom-3 right-4 z-30">
          <button
            onClick={() => setShowExtendedDocumentation(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900/80 hover:bg-slate-800 border border-cyan-500/30 text-[11px] font-medium text-cyan-300 backdrop-blur-md shadow-xl hover:shadow-cyan-500/20 transition-all cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Extended Architecture & Docs</span>
            <span className="sm:hidden">Docs</span>
          </button>
        </div>
      </div>
    );
  }

  // Extended Full Multi-Section Documentation View
  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col font-sans select-none">
      {/* Return to Cinematic Control Tower Portal banner */}
      <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-[#07132e] text-white px-4 py-2 flex items-center justify-between text-xs border-b border-cyan-500/20">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-cyan-400" />
          <span className="font-semibold">LogiControl Technical Documentation & Extended Overview</span>
        </div>
        <button
          onClick={() => setShowExtendedDocumentation(false)}
          className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 font-semibold transition-colors cursor-pointer text-[11px]"
        >
          <ArrowLeft className="w-3 h-3" />
          <span>Return to Control Tower Portal</span>
        </button>
      </div>

      {/* 1. Header Navbar (Public) */}
      <PublicNavbar
        onNavigate={onNavigate}
        onOpenAbout={() => setAboutOpen(true)}
        onOpenContact={() => setContactOpen(true)}
      />

      {/* Main Landing Sections */}
      <main className="flex-1">
        {/* 2. Hero Section */}
        <HeroSection
          onGetStarted={() => onNavigate('signup')}
          onSignIn={() => onNavigate('login')}
        />

        {/* 3. Features Section */}
        <FeaturesSection onLearnMore={() => setAboutOpen(true)} />

        {/* 4. Solutions / Role Section */}
        <SolutionsSection
          onSelectRole={(role) => onNavigate('login')}
          onGetStarted={() => onNavigate('signup')}
        />

        {/* 5. How It Works */}
        <HowItWorksSection />

        {/* 6. Data & AI Section */}
        <DataAndAISection />

        {/* 7. AI Assistant Visual Preview */}
        <AIAssistantSection onTryAssistant={onOpenAIModal} />

        {/* 8. Security Section */}
        <SecuritySection />

        {/* 9. Final Call to Action */}
        <CTASection
          onGetStarted={() => onNavigate('signup')}
          onSignIn={() => onNavigate('login')}
        />
      </main>

      {/* 10. Footer */}
      <PublicFooter
        onNavigate={onNavigate}
        onOpenAbout={() => setAboutOpen(true)}
        onOpenContact={() => setContactOpen(true)}
      />

      {/* About & Contact Dialogs */}
      <AboutModal isOpen={aboutOpen} onClose={() => setAboutOpen(false)} />
      <ContactModal isOpen={contactOpen} onClose={() => setContactOpen(false)} />
    </div>
  );
};
