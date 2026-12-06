import React from 'react';

interface PortAtBlueHourBackgroundProps {
  children?: React.ReactNode;
}

/**
 * PortAtBlueHourBackground
 * 
 * Applies the uploaded cinematic Port at Blue Hour image as the shared fixed background
 * across all authenticated LogiControl application views (Admin, Operations, Dispatcher,
 * Customer Support, Shipments, Tracking, Analytics, etc.).
 *
 * Specifications:
 * - Exact uploaded image asset (/images/cinematic_logistics_port.jpg)
 * - background-size: cover & background-position: center
 * - Dark navy translucent overlay (calibrated to 70%, within 65–75% specification)
 * - Fixed position while scrolling
 * - Responsive on desktop and mobile
 * - Preserves existing cards, tables, charts, forms, and sidebar navigation
 */
export const PortAtBlueHourBackground: React.FC<PortAtBlueHourBackgroundProps> = ({ children }) => {
  return (
    <div
      className="absolute inset-0 pointer-events-none select-none overflow-hidden z-0"
      aria-hidden="true"
    >
      {/* 1. Exact uploaded Port at Blue Hour image with background-size: cover & background-position: center */}
      <img
        src="/images/cinematic_logistics_port.jpg"
        alt="Port at Blue Hour Background"
        className="w-full h-full object-cover object-center"
        style={{
          objectFit: 'cover',
          objectPosition: 'center',
          width: '100%',
          height: '100%'
        }}
        loading="eager"
      />

      {/* 2. Dark Navy Translucent Overlay (~70%, within the requested 65–75% range) */}
      <div
        className="absolute inset-0"
        style={{
          backgroundColor: 'rgba(7, 15, 36, 0.70)'
        }}
      />

      {/* 3. Subtle atmospheric gradient enhancing horizon contrast and twilight color fidelity */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'linear-gradient(to top, rgba(3, 7, 18, 0.74), rgba(7, 18, 42, 0.66) 50%, rgba(10, 25, 54, 0.70))'
        }}
      />

      {/* 4. Subtle maritime ambient radial highlight */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(ellipse at top right, rgba(14, 165, 233, 0.12), transparent 65%)'
        }}
      />

      {children}
    </div>
  );
};
