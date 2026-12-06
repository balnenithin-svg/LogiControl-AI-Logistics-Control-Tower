import React from 'react';

interface VideoBackgroundProps {
  children?: React.ReactNode;
}

export const VideoBackground: React.FC<VideoBackgroundProps> = ({ children }) => {
  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#020617] flex flex-col justify-between">
      {/* 1. Static Cinematic Logistics Background matching the exact reference */}
      <img
        src="/images/cinematic_logistics_port.jpg"
        alt="LogiControl Port Infrastructure"
        className="absolute inset-0 w-full h-full object-cover object-center select-none"
        loading="eager"
      />

      {/* 2. Cinematic Navy & Dusk Gradient Overlays - balanced so the port, cranes, ship, harbor water, trucks, airport, and warm lights remain visible */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#020617]/70 via-[#030d22]/40 to-[#020617]/70 pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(6,182,212,0.12),transparent_60%)] pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,rgba(37,99,235,0.12),transparent_65%)] pointer-events-none" />

      {/* 3. Futuristic Logistics Mesh Grid & Global Route Lines Overlay */}
      <div 
        className="absolute inset-0 opacity-[0.05] pointer-events-none"
        style={{
          backgroundImage: `
            linear-gradient(to right, #38bdf8 1px, transparent 1px),
            linear-gradient(to bottom, #38bdf8 1px, transparent 1px)
          `,
          backgroundSize: '4rem 4rem',
          maskImage: 'radial-gradient(ellipse at center, white, transparent 80%)'
        }}
      />

      {/* 4. Subtle Ambient Animated Route Beams (Global Control Tower Signals) */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-20 overflow-hidden">
        <defs>
          <linearGradient id="routeGlow1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.8" />
            <stop offset="50%" stopColor="#3b82f6" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="routeGlow2" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0.1" />
          </linearGradient>
        </defs>
        <path
          d="M-50,250 Q300,180 650,380 T1400,220"
          fill="none"
          stroke="url(#routeGlow1)"
          strokeWidth="1.5"
          strokeDasharray="6 8"
          className="animate-pulse"
        />
        <path
          d="M100,550 Q500,420 900,600 T1600,480"
          fill="none"
          stroke="url(#routeGlow2)"
          strokeWidth="1.2"
          strokeDasharray="4 6"
        />
      </svg>

      {/* 5. Page Content Stack */}
      <div className="relative z-10 flex min-h-screen flex-col justify-between">
        {children}
      </div>
    </div>
  );
};
