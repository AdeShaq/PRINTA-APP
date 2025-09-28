import { useEffect } from 'react';
import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';

interface TourGuideProps {
  steps: any[];
  isOpen: boolean;
  onClose: () => void;
}

const TourGuide: React.FC<TourGuideProps> = ({ steps, isOpen, onClose }) => {
  useEffect(() => {
    if (isOpen && steps.length > 0) {
      const driverObj = driver({
        showProgress: true,
        showButtons: ['next', 'previous', 'close'],
        steps: steps.map(step => ({
          element: step.target.current,
          popover: {
            title: step.content.split('!')[0],
            description: step.content.substring(step.content.indexOf('!') + 1).trim(),
            side: step.placement || 'bottom',
          }
        })),
        onCloseClick: () => {
          onClose();
        },
      });

      driverObj.drive();
    }
  }, [isOpen, steps, onClose]);

  return null;
};

export default TourGuide;