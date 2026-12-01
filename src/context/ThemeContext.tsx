import React, { createContext, useContext, useState } from 'react';

export type AppTheme = 'modern-school';

interface ThemeContextType {
  theme: AppTheme;
  themeConfig: {
    name: string;
    bgClass: string;
    cardBgClass: string;
    textPrimaryClass: string;
    textSecondaryClass: string;
    accentClass: string;
    accentBgClass: string;
    borderClass: string;
    badgeClass: string;
  };
}

const DEFAULT_THEME_CONFIG: ThemeContextType['themeConfig'] = {
  name: 'Modern School',
  bgClass: 'bg-slate-50 text-slate-900',
  cardBgClass: 'bg-white border-slate-200 shadow-xs',
  textPrimaryClass: 'text-slate-900',
  textSecondaryClass: 'text-slate-600',
  accentClass: 'text-blue-600',
  accentBgClass: 'bg-blue-600 hover:bg-blue-700 text-white',
  borderClass: 'border-slate-200',
  badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme] = useState<AppTheme>('modern-school');

  return (
    <ThemeContext.Provider value={{ theme, themeConfig: DEFAULT_THEME_CONFIG }}>
      <div className="bg-slate-50 text-slate-900 min-h-screen">
        {children}
      </div>
    </ThemeContext.Provider>
  );
};

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
