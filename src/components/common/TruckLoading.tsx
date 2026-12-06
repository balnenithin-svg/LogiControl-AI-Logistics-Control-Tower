import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface TruckLoadingProps {
  message?: string;
  subMessage?: string;
  fullPage?: boolean;
}

/**
 * TruckLoading Component
 * 
 * A cinematic, minimal loading animation inspired by classic game loading screens.
 * Features a small, realistic four-wheel LogiControl delivery truck moving 
 * slowly across a dark cinematic background.
 */
export const TruckLoading: React.FC<TruckLoadingProps> = ({
  message = 'Loading Logistics Data...',
  subMessage = 'Connecting to LogiControl Command Center',
  fullPage = false
}) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className={`flex flex-col items-center justify-center overflow-hidden select-none ${
      fullPage 
        ? 'fixed inset-0 z-[100] bg-[#030712]' 
        : 'w-full py-20 relative'
    }`}>
      {/* 1. Cinematic Background Elements (Atmospheric Blue Hour) */}
      {fullPage && (
        <>
          <div className="absolute inset-0 bg-gradient-to-b from-[#030712] via-[#070e22] to-[#030712] opacity-80" />
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-600/5 blur-[120px] rounded-full" />
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-500/5 blur-[120px] rounded-full" />
        </>
      )}

      {/* 2. Minimal Status Header */}
      <div className="text-center mb-16 space-y-2 px-6 relative z-10">
        <h3 className="text-[10px] font-bold text-blue-400 tracking-[0.2em] uppercase opacity-90 leading-none">
          {message}
        </h3>
        {subMessage && (
          <p className="text-[9px] text-slate-500 font-medium tracking-wide opacity-60 max-w-xs mx-auto uppercase">
            {subMessage}
          </p>
        )}
      </div>

      {/* 3. Animated Road & Small Realistic Truck Container */}
      <div className="w-full relative h-32 flex items-end">
        {/* Layered distant ridgelines */}
        <div className="loading-mountains loading-mountains--distant" aria-hidden="true">
          <div className="loading-mountains__track">
            {[0, 1].map(copy => (
              <div className="loading-mountains__range" key={copy}>
                <span className="loading-mountain loading-mountain--one" />
                <span className="loading-mountain loading-mountain--two" />
                <span className="loading-mountain loading-mountain--three" />
                <span className="loading-mountain loading-mountain--four" />
              </div>
            ))}
          </div>
        </div>
        <div className="loading-mountains loading-mountains--near" aria-hidden="true">
          <div className="loading-mountains__track">
            {[0, 1].map(copy => (
              <div className="loading-mountains__range" key={copy}>
                <span className="loading-mountain loading-mountain--near-one" />
                <span className="loading-mountain loading-mountain--near-two" />
                <span className="loading-mountain loading-mountain--near-three" />
              </div>
            ))}
          </div>
        </div>

        {/* Grass verge and repeating roadside shrubs */}
        <div className="loading-verge" aria-hidden="true">
          <div className="loading-verge__track">
            {[0, 1].map(copy => (
              <div className="loading-verge__range" key={copy}>
                <span className="loading-bush loading-bush--one" />
                <span className="loading-bush loading-bush--two" />
                <span className="loading-bush loading-bush--three" />
                <span className="loading-bush loading-bush--four" />
                <span className="loading-bush loading-bush--five" />
                <span className="loading-roadside-post" />
              </div>
            ))}
          </div>
        </div>

        {/* Dark highway surface with steadily scrolling lane markings */}
        <div className="loading-road-bed" aria-hidden="true" />
        <div className="loading-road" aria-hidden="true">
          <div className="loading-road__texture" />
          <div className="loading-road__markings" />
        </div>
        
        {/* Animated Moving Truck Container */}
        <motion.div
          initial={{ x: shouldReduceMotion ? 0 : '-40%' }}
          animate={{ x: shouldReduceMotion ? 0 : '140%' }}
          transition={{
            duration: shouldReduceMotion ? 0 : 11.5,
            repeat: shouldReduceMotion ? 0 : Infinity,
            ease: "linear"
          }}
          className="relative z-20 flex flex-col items-center"
          style={{ width: 220 }}
        >
          {/* Subtle Suspension Bounce */}
          <motion.div
            animate={shouldReduceMotion ? { y: 0 } : { y: [0, -1, 0] }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.7, repeat: shouldReduceMotion ? 0 : Infinity, ease: "easeInOut" }}
            className="relative"
          >
            {/* Soft Headlight Beam */}
            <div className="absolute right-0 top-1/2 w-48 h-20 bg-blue-500/5 blur-3xl rounded-full pointer-events-none transform -translate-y-1/2 translate-x-12 opacity-60" />

            {/* Realistic LogiControl Truck (Transparent Asset) */}
            <div className="loading-truck__image">
              <img
                src="/images/logicontrol_truck_transparent.png"
                alt="LogiControl Truck"
                className="w-full h-auto drop-shadow-md select-none pointer-events-none"
              />
              {/* Cover the wordmark printed into the source image, following the cargo panel angle. */}
              <div
                aria-hidden="true"
                className="absolute pointer-events-none"
                style={{
                  left: '14.5%',
                  top: '26%',
                  width: '51.5%',
                  height: '24%',
                  clipPath: 'polygon(0 0, 100% 8%, 99% 100%, 1% 90%)',
                  background: 'linear-gradient(180deg, #f1f2f3 0%, #ffffff 28%, #fafafa 74%, #f1f2f3 100%)'
                }}
              />
              {/* Restore the cargo door seam through the repaint patch. */}
              <div
                aria-hidden="true"
                className="absolute pointer-events-none bg-slate-300/70"
                style={{ left: '55.8%', top: '27%', width: '0.35%', height: '22%' }}
              />
              <img
                src="/logicontrol-logo.png"
                alt=""
                aria-hidden="true"
                className="absolute pointer-events-none object-contain"
                style={{ left: '22%', top: '18%', width: '25%', height: 'auto', mixBlendMode: 'multiply' }}
              />
              <span className="loading-truck__wheel loading-truck__wheel--rear" aria-hidden="true" />
              <span className="loading-truck__wheel loading-truck__wheel--front" aria-hidden="true" />
            </div>
          </motion.div>

          {/* Natural Ground Shadow */}
          <div 
            className="w-[85%] h-2 bg-black/40 blur-md rounded-[100%] absolute bottom-[-4px] left-1/2 transform -translate-x-1/2" 
            style={{ zIndex: -1 }}
          />
        </motion.div>
      </div>

      {/* 4. Background Ambience (Particles) */}
      <div className="absolute inset-0 pointer-events-none opacity-30">
        {[...Array(6)].map((_, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0.1, y: 0 }}
            animate={shouldReduceMotion ? { opacity: 0.2 } : {
              opacity: [0.1, 0.4, 0.1],
              y: [0, -10, 0]
            }}
            transition={{ 
              duration: shouldReduceMotion ? 0 : 3 + Math.random() * 2,
              repeat: shouldReduceMotion ? 0 : Infinity,
              ease: "easeInOut"
            }}
            className="absolute w-[1px] h-[1px] bg-blue-400 rounded-full"
            style={{
              top: `${Math.random() * 100}%`,
              left: `${Math.random() * 100}%`,
            }}
          />
        ))}
      </div>
    </div>
  );
};
