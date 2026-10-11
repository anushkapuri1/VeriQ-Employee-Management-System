import React from 'react';

export default function Skeleton({ className = '', variant = 'text', count = 1 }) {
  const getVariantStyles = () => {
    switch (variant) {
      case 'circle':
        return 'rounded-full w-10 h-10';
      case 'card':
        return 'rounded-2xl h-36 w-full';
      case 'btn':
        return 'rounded-xl h-10 w-28';
      case 'row':
        return 'rounded-lg h-12 w-full';
      default:
        return 'rounded-md h-4 w-full';
    }
  };

  const skeletons = Array.from({ length: count });

  return (
    <>
      {skeletons.map((_, i) => (
        <div
          key={i}
          className={`animate-pulse bg-ivory-300/60 dark:bg-charcoal-700/60 ${getVariantStyles()} ${className}`}
        />
      ))}
    </>
  );
}
