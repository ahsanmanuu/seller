export type StoreState = {
  storeId: string;
  store: {
    id: string;
    name: string;
    slug: string;
    isActive: boolean;
    themeId: string;
    themeConfig: {
      primaryColor: string;
      secondaryColor: string;
      fontFamily: string;
      headlineFont: string;
      bodyFont: string;
      monoFont: string;
      fontScale: string;
      letterSpacing: string;
      preset: string;
      bannerUrl: string;
      whatsappNumber: string;
    };
  };
  themeId: string;
  themeConfig: {
    primaryColor: string;
    secondaryColor: string;
    fontFamily: string;
    headlineFont: string;
    bodyFont: string;
    monoFont: string;
    fontScale: string;
    letterSpacing: string;
    preset: string;
    bannerUrl: string;
    whatsappNumber: string;
  };
};

export const storeState: StoreState = {
  storeId: '',
  store: {
    id: '',
    name: '',
    slug: '',
    isActive: true,
    themeId: 'royal-jaipur-luxe',
    themeConfig: {
      primaryColor: '#10b981',
      secondaryColor: '#8b5cf6',
      fontFamily: 'Space Grotesk',
      headlineFont: 'Space Grotesk',
      bodyFont: 'Geist',
      monoFont: 'JetBrains Mono',
      fontScale: '16px',
      letterSpacing: '-0.02em',
      preset: 'Neo-Grotesque',
      bannerUrl: '',
      whatsappNumber: '+919876543210',
    },
  },
  themeId: 'royal-jaipur-luxe',
  themeConfig: {
    primaryColor: '#10b981',
    secondaryColor: '#8b5cf6',
    fontFamily: 'Space Grotesk',
    headlineFont: 'Space Grotesk',
    bodyFont: 'Geist',
    monoFont: 'JetBrains Mono',
    fontScale: '16px',
    letterSpacing: '-0.02em',
    preset: 'Neo-Grotesque',
    bannerUrl: '',
    whatsappNumber: '+919876543210',
  },
};

export function setStore(partial: Partial<StoreState>): void {
  Object.assign(storeState, partial);
}

export function clearStore(): void {
  storeState.storeId = '';
  storeState.store = {
    id: '',
    name: '',
    slug: '',
    isActive: true,
    themeId: 'royal-jaipur-luxe',
    themeConfig: {
      primaryColor: '#10b981',
      secondaryColor: '#8b5cf6',
      fontFamily: 'Space Grotesk',
      headlineFont: 'Space Grotesk',
      bodyFont: 'Geist',
      monoFont: 'JetBrains Mono',
      fontScale: '16px',
      letterSpacing: '-0.02em',
      preset: 'Neo-Grotesque',
      bannerUrl: '',
      whatsappNumber: '+919876543210',
    },
  };
  storeState.themeId = 'royal-jaipur-luxe';
  storeState.themeConfig = {
    primaryColor: '#10b981',
    secondaryColor: '#8b5cf6',
    fontFamily: 'Space Grotesk',
    headlineFont: 'Space Grotesk',
    bodyFont: 'Geist',
    monoFont: 'JetBrains Mono',
    fontScale: '16px',
    letterSpacing: '-0.02em',
    preset: 'Neo-Grotesque',
    bannerUrl: '',
    whatsappNumber: '+919876543210',
  };
}

export {};