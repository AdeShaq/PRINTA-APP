import React, { useEffect, useRef } from 'react';
import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';

export interface TourStep {
  target: React.RefObject<HTMLElement | null>;
  title: string;
  description: string;
  placement?: 'top' | 'bottom' | 'left' | 'right';
}

interface TourGuideProps {
  steps: TourStep[];
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Runs the dashboard tour once each time `isOpen` becomes true.
 * The tour is not restarted by re-renders (e.g. a new job arriving), and
 * `onClose` fires however it ends: Done, the close button, Escape or overlay click.
 */
const TourGuide: React.FC<TourGuideProps> = ({ steps, isOpen, onClose }) => {
  const stepsRef = useRef(steps);
  const onCloseRef = useRef(onClose);
  stepsRef.current = steps;
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const available = stepsRef.current.filter((s) => s.target.current);
    if (available.length === 0) {
      onCloseRef.current();
      return;
    }
    let unmounting = false;
    const tour = driver({
      showProgress: true,
      showButtons: ['next', 'previous', 'close'],
      steps: available.map((s) => ({
        element: s.target.current as Element,
        popover: { title: s.title, description: s.description, side: s.placement || 'bottom' },
      })),
      onDestroyed: () => { if (!unmounting) onCloseRef.current(); },
    });
    tour.drive();
    return () => {
      unmounting = true;
      if (tour.isActive()) tour.destroy();
    };
  }, [isOpen]);

  return null;
};

export default TourGuide;
