import type { PropsWithChildren } from 'react';
import { createContext, useContext } from 'react';

import { graphiteTheme } from '@/lib/constants/theme';

const ThemeContext = createContext(graphiteTheme);

export function ThemeProvider({ children }: PropsWithChildren) {
  return (
    <ThemeContext.Provider value={graphiteTheme}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
