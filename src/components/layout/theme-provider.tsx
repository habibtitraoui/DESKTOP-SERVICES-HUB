"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ComponentProps } from "react";

/**
 * Dark mode is driven by a `dark` class on <html>, which the CSS variables in
 * globals.css key off. `suppressHydrationWarning` on <html> keeps the initial
 * paint from warning when next-themes adjusts the class before hydration.
 */
export function ThemeProvider({ children, ...props }: ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange {...props}>
      {children}
    </NextThemesProvider>
  );
}
