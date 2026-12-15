'use client';

import { useEffect } from 'react';
import { useBuyerAuthStore, BuyerUser, OrderSummary, AuthTab } from '@/stores/buyer-auth-store';

export function useBuyerAuth() {
  const user = useBuyerAuthStore((s) => s.user);
  const token = useBuyerAuthStore((s) => s.token);
  const orders = useBuyerAuthStore((s) => s.orders);
  const isAuthenticated = useBuyerAuthStore((s) => s.isAuthenticated);
  const isLoading = useBuyerAuthStore((s) => s.isLoading);
  const error = useBuyerAuthStore((s) => s.error);
  const isAuthModalOpen = useBuyerAuthStore((s) => s.isAuthModalOpen);
  const activeTab = useBuyerAuthStore((s) => s.activeTab);

  const openAuthModal = useBuyerAuthStore((s) => s.openAuthModal);
  const closeAuthModal = useBuyerAuthStore((s) => s.closeAuthModal);
  const setActiveTab = useBuyerAuthStore((s) => s.setActiveTab);
  const setError = useBuyerAuthStore((s) => s.setError);
  const login = useBuyerAuthStore((s) => s.login);
  const register = useBuyerAuthStore((s) => s.register);
  const logout = useBuyerAuthStore((s) => s.logout);
  const fetchProfile = useBuyerAuthStore((s) => s.fetchProfile);
  const updateProfile = useBuyerAuthStore((s) => s.updateProfile);
  const uploadAvatar = useBuyerAuthStore((s) => s.uploadAvatar);
  const changePassword = useBuyerAuthStore((s) => s.changePassword);
  const initSession = useBuyerAuthStore((s) => s.initSession);

  useEffect(() => {
    initSession();
  }, [initSession]);

  return {
    user,
    token,
    orders,
    isAuthenticated,
    isLoading,
    error,
    isAuthModalOpen,
    activeTab,
    openAuthModal,
    closeAuthModal,
    setActiveTab,
    setError,
    login,
    register,
    logout,
    fetchProfile,
    updateProfile,
    uploadAvatar,
    changePassword,
  };
}

export type { BuyerUser, OrderSummary, AuthTab };

