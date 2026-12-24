import { createContext, createElement, useContext } from 'react';
import type { ReactNode } from 'react';

export type MayPlatform = 'auto' | 'phone' | 'desktop'

export const PlatformContext = createContext<MayPlatform>('auto')

export function usePlatform(): MayPlatform {
  return useContext(PlatformContext)
}

export interface PlatformProviderProps {
  platform: MayPlatform
  children?: ReactNode
}

export function PlatformProvider({ platform, children }: PlatformProviderProps) {
  return createElement(PlatformContext.Provider, { value: platform }, children)
}
