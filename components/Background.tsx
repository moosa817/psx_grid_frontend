'use client';

import { useEffect, useState } from 'react';

export default function Background() {
  const [stars, setStars] = useState<number[]>([]);

  useEffect(() => {
    // Generate stars with different delays and positions
    const starCount = 8;
    const newStars = Array.from({ length: starCount }, (_, i) => i);
    setStars(newStars);
  }, []);

  return (
    <div className="star-container">
      <div className="grid-bg"></div>
      {stars.map((i) => (
        <div 
          key={i} 
          className="star" 
          style={{
            top: `${Math.random() * 100}%`,
            left: `${Math.random() * 100}%`,
            animationDelay: `${Math.random() * 8000}ms`,
            animationDuration: `${2000 + Math.random() * 3000}ms`
          }}
        />
      ))}
    </div>
  );
}
