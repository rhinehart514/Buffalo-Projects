import { useEffect, useState } from 'react';

interface MobileDetection {
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  hasTouch: boolean;
  screenWidth: number;
}

export const useMobileDetect = (): MobileDetection => {
  const [mobileDetection, setMobileDetection] = useState<MobileDetection>({
    isMobile: false,
    isTablet: false,
    isDesktop: true,
    hasTouch: false,
    screenWidth: typeof window !== 'undefined' ? window.innerWidth : 1024
  });

  useEffect(() => {
    const checkDevice = () => {
      const width = window.innerWidth;
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

      // Check user agent for mobile devices
      const userAgent = navigator.userAgent.toLowerCase();
      const isMobileUA = /iphone|ipod|android|webos|blackberry|windows phone/i.test(userAgent);
      const isTabletUA = /ipad|tablet|kindle/i.test(userAgent);

      setMobileDetection({
        isMobile: width < 640 || isMobileUA,
        isTablet: (width >= 640 && width < 1024) || isTabletUA,
        isDesktop: width >= 1024 && !isMobileUA && !isTabletUA,
        hasTouch,
        screenWidth: width
      });
    };

    checkDevice();

    const handleResize = () => {
      checkDevice();
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  return mobileDetection;
};

export default useMobileDetect;