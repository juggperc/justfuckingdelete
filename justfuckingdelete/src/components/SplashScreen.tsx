import { useEffect, useState } from 'react';

interface SplashScreenProps {
  onComplete: () => void;
}

export function SplashScreen({ onComplete }: SplashScreenProps) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    // Start exit animation after 2.5s
    const timer = setTimeout(() => {
      setExiting(true);
      // Notify parent after fade out
      setTimeout(onComplete, 500);
    }, 2500);

    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <div className={`splash-screen ${exiting ? 'exiting' : ''}`}>
      <div className="splash-content">
        <div className="splash-icon">🗑️</div>
        <div className="splash-title">
          {'justfuckingdelete'.split('').map((char, i) => (
            <span 
              key={i} 
              style={{ animationDelay: `${i * 0.05}s` }}
              className="splash-char"
            >
              {char}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
