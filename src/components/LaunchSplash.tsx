import React, { useEffect, useState } from 'react';

interface LaunchSplashProps {
  /** Duration in milliseconds before the splash starts fading out */
  durationMs?: number;
}

export const LaunchSplash: React.FC<LaunchSplashProps> = ({ durationMs = 1000 }) => {
  const [exiting, setExiting] = useState(false);
  const [unmounted, setUnmounted] = useState(false);

  useEffect(() => {
    const fadeDurationMs = 280;
    const exitTimer = window.setTimeout(() => {
      setExiting(true);
    }, durationMs);

    const unmountTimer = window.setTimeout(() => {
      setUnmounted(true);
    }, durationMs + fadeDurationMs);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(unmountTimer);
    };
  }, [durationMs]);

  if (unmounted) return null;

  return (
    <div
      role="status"
      aria-label="Created by Zaki"
      data-testid="launch-splash"
      data-state={exiting ? 'exiting' : 'visible'}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#0B0E14] px-6 select-none transition-opacity duration-300 ease-out ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <p className="splash-fade-in font-display text-xl sm:text-2xl font-medium tracking-[0.02em] text-[#F3F5F8] text-center">
        Created by Zaki 🤍
      </p>
    </div>
  );
};
