import React, { useLayoutEffect, useState } from 'react';

type TourStep = {
  target: React.RefObject<HTMLElement | null>;
  content: React.ReactNode;
  placement?: 'top' | 'bottom' | 'left' | 'right';
};

type TourProps = {
  steps: TourStep[];
  isOpen: boolean;
  onClose: () => void;
  initialStep?: number;
};

const Tour: React.FC<TourProps> = ({ steps, isOpen, onClose, initialStep = 0 }) => {
  const [currentStep, setCurrentStep] = useState(initialStep);
  const [position, setPosition] = useState({ top: 0, left: 0, width: 0, height: 0 });

  const step = steps[currentStep];

  useLayoutEffect(() => {
    if (isOpen && step && step.target.current) {
      const rect = step.target.current.getBoundingClientRect();
      setPosition({
        top: rect.top + window.scrollY,
        left: rect.left + window.scrollX,
        width: rect.width,
        height: rect.height,
      });
      step.target.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [isOpen, currentStep, step]);

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      onClose();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSkip = () => {
    onClose();
  };

  if (!isOpen || !step) return null;

  const modalStyle: React.CSSProperties = {};
  const arrowStyle: React.CSSProperties = {};

  const placement = step.placement || 'bottom';
  const offset = 10;

  if (step.target.current) {
    const targetRect = position;
    // Default to bottom
    modalStyle.top = `${targetRect.top + targetRect.height + offset}px`;
    modalStyle.left = `${targetRect.left + targetRect.width / 2}px`;
    modalStyle.transform = 'translateX(-50%)';
    arrowStyle.bottom = '100%';
    arrowStyle.left = '50%';
    arrowStyle.transform = 'translateX(-50%)';
    arrowStyle.borderBottom = '8px solid white';


    if (placement === 'top') {
      modalStyle.top = `${targetRect.top - offset}px`;
      modalStyle.transform = 'translateY(-100%) translateX(-50%)';
      arrowStyle.top = '100%';
      arrowStyle.bottom = 'auto';
      arrowStyle.borderTop = '8px solid white';
      arrowStyle.borderBottom = 'none';
    } else if (placement === 'left') {
      modalStyle.top = `${targetRect.top + targetRect.height / 2}px`;
      modalStyle.left = `${targetRect.left - offset}px`;
      modalStyle.transform = 'translateY(-50%) translateX(-100%)';
      arrowStyle.top = '50%';
      arrowStyle.left = '100%';
      arrowStyle.transform = 'translateY(-50%)';
      arrowStyle.borderLeft = '8px solid white';
      arrowStyle.borderBottom = 'none';
    } else if (placement === 'right') {
      modalStyle.top = `${targetRect.top + targetRect.height / 2}px`;
      modalStyle.left = `${targetRect.left + targetRect.width + offset}px`;
      modalStyle.transform = 'translateY(-50%)';
      arrowStyle.top = '50%';
      arrowStyle.left = '-8px';
      arrowStyle.transform = 'translateY(-50%)';
      arrowStyle.borderRight = '8px solid white';
      arrowStyle.borderBottom = 'none';
    }
  } else {
    // Center if no target
    modalStyle.top = '50%';
    modalStyle.left = '50%';
    modalStyle.transform = 'translate(-50%, -50%)';
  }


  return (
    <div className="fixed inset-0 z-50">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black bg-opacity-50" onClick={handleSkip}></div>

      {/* Highlighted area */}
       {step.target.current && (
         <div
           className="absolute transition-colors duration-300 ease-in-out"
           style={{
             top: position.top - 4,
             left: position.left - 4,
             width: position.width + 8,
             height: position.height + 8,
             boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.5)',
             borderRadius: '6px',
             pointerEvents: 'none'
           }}
         ></div>
       )}

      {/* Modal */}
      <div
        style={modalStyle}
        className="absolute z-50 bg-white p-4 rounded-lg shadow-2xl max-w-xs w-full"
      >
        <div className="absolute h-0 w-0 border-x-8 border-x-transparent" style={arrowStyle}></div>
        <div className="text-sm text-gray-700 mb-4">{step.content}</div>
        <div className="flex justify-between items-center">
          <button onClick={handleSkip} className="text-xs text-gray-500 hover:underline">Skip</button>
          <div>
            {currentStep > 0 && (
              <button onClick={handlePrev} className="px-3 py-1 text-sm font-medium rounded-md text-gray-700 bg-gray-200 hover:bg-gray-300 mr-2">
                Prev
              </button>
            )}
            <button onClick={handleNext} className="px-3 py-1 text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700">
              {currentStep === steps.length - 1 ? 'Finish' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Tour;
