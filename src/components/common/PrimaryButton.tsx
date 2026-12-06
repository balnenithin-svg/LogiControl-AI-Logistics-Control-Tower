import React from 'react';

export interface PrimaryButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  className?: string;
}

/**
 * Shared PrimaryButton component embedding the LogiControl premium button animation system:
 * 1. Shine Sweep (subtle light reflection on hover)
 * 2. Magnetic Hover (2-3px lift with color-matched elevation glow/shadow)
 * 3. 3D Press (tactile depth on click with smooth return)
 */
export const PrimaryButton = React.forwardRef<HTMLButtonElement, PrimaryButtonProps>(
  ({ children, className = '', ...props }, ref) => {
    return (
      <button
        ref={ref}
        {...props}
        className={`btn-primary-animated ${className}`}
      >
        {children}
      </button>
    );
  }
);

PrimaryButton.displayName = 'PrimaryButton';
