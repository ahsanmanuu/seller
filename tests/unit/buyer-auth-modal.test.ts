import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useBuyerAuthStore } from '@/stores/buyer-auth-store';

describe('Buyer Auth Store & Modal State Engine', () => {
  beforeEach(() => {
    // Reset store before each test
    useBuyerAuthStore.setState({
      user: null,
      token: null,
      orders: [],
      isAuthenticated: false,
      isLoading: false,
      error: null,
      isAuthModalOpen: false,
      activeTab: 'signin',
    });
  });

  it('should have initial unauthenticated state with modal closed', () => {
    const state = useBuyerAuthStore.getState();
    expect(state.isAuthenticated).toBe(false);
    expect(state.isAuthModalOpen).toBe(false);
    expect(state.activeTab).toBe('signin');
    expect(state.user).toBeNull();
    expect(state.token).toBeNull();
  });

  it('should open modal with signin tab for unauthenticated users', () => {
    useBuyerAuthStore.getState().openAuthModal();
    const state = useBuyerAuthStore.getState();
    expect(state.isAuthModalOpen).toBe(true);
    expect(state.activeTab).toBe('signin');
  });

  it('should allow explicit tab opening (register)', () => {
    useBuyerAuthStore.getState().openAuthModal('register');
    const state = useBuyerAuthStore.getState();
    expect(state.isAuthModalOpen).toBe(true);
    expect(state.activeTab).toBe('register');
  });

  it('should switch tabs and clear errors', () => {
    useBuyerAuthStore.getState().setError('Test error');
    expect(useBuyerAuthStore.getState().error).toBe('Test error');

    useBuyerAuthStore.getState().setActiveTab('register');
    expect(useBuyerAuthStore.getState().activeTab).toBe('register');
    expect(useBuyerAuthStore.getState().error).toBeNull();
  });

  it('should close modal and clear errors', () => {
    useBuyerAuthStore.getState().openAuthModal('signin');
    useBuyerAuthStore.getState().setError('Another error');
    expect(useBuyerAuthStore.getState().isAuthModalOpen).toBe(true);

    useBuyerAuthStore.getState().closeAuthModal();
    expect(useBuyerAuthStore.getState().isAuthModalOpen).toBe(false);
    expect(useBuyerAuthStore.getState().error).toBeNull();
  });

  it('should default to profile tab when opening modal for authenticated user', () => {
    const mockUser = {
      id: 'buyer_test_123',
      name: 'Maharani Gayatri',
      email: 'gayatri@artisancrafts.in',
      phone: '+919876543210',
      createdAt: new Date().toISOString(),
    };

    useBuyerAuthStore.setState({
      user: mockUser,
      token: 'jwt_mock_token_123',
      isAuthenticated: true,
    });

    useBuyerAuthStore.getState().openAuthModal();
    const state = useBuyerAuthStore.getState();
    expect(state.isAuthModalOpen).toBe(true);
    expect(state.activeTab).toBe('profile');
    expect(state.user?.name).toBe('Maharani Gayatri');
  });

  it('should clear session and close modal on logout', () => {
    useBuyerAuthStore.setState({
      user: { id: 'buyer_001', name: 'User', email: 'user@example.com' },
      token: 'token_123',
      isAuthenticated: true,
      isAuthModalOpen: true,
      activeTab: 'profile',
    });

    useBuyerAuthStore.getState().logout();
    const state = useBuyerAuthStore.getState();
    expect(state.isAuthenticated).toBe(false);
    expect(state.user).toBeNull();
    expect(state.token).toBeNull();
    expect(state.isAuthModalOpen).toBe(false);
    expect(state.activeTab).toBe('signin');
  });

  describe('Modal Responsive Height Containment (Laptop/Mobile/Tablet)', () => {
    it('generates modal CSS with max-height containment, internal scrolling, and top layer z-index above shopping bag', async () => {
      const { generateStoreCss } = await import('@/lib/generator/css');
      const { sampleStoreBlueprint } = await import('@/lib/data/sample-blueprint');
      const css = generateStoreCss(sampleStoreBlueprint.theme);

      expect(css).toContain('.sovereign-modal-card {');
      expect(css).toContain('max-height: min(88vh, calc(100dvh - 24px), 620px) !important');
      expect(css).toContain('flex-direction: column !important');
      expect(css).toContain('overflow: hidden !important');
      expect(css).toContain('.sovereign-modal-body,');
      expect(css).toContain('flex: 1 1 0% !important');
      expect(css).toContain('min-height: 0 !important');
      expect(css).toContain('overflow-y: auto !important');

      // Top layer z-index above shopping bag drawer (.cart-drawer is z-index: 101)
      expect(css).toContain('#sovereign-auth-overlay {');
      expect(css).toContain('z-index: 10000 !important;');
      expect(css).toContain('#sovereign-auth-modal {');
      expect(css).toContain('z-index: 10001 !important;');
    });

    it('contains responsive containment classes in published store auth modal; login/register pages are redirect shims', async () => {
      const fs = await import('fs');
      const path = await import('path');
      const publishedIndexPath = path.join(process.cwd(), 'published', 'artisancrafts', 'index.html');
      const publishedLoginPath = path.join(process.cwd(), 'published', 'artisancrafts', 'login.html');
      const publishedRegisterPath = path.join(process.cwd(), 'published', 'artisancrafts', 'register.html');
      
      if (fs.existsSync(publishedIndexPath)) {
        const html = fs.readFileSync(publishedIndexPath, 'utf-8');
        expect(html).toContain('id="sovereign-auth-modal"');
        expect(html).toContain('sovereign-modal-card');
        expect(html).toContain('max-h-[88vh]');
        expect(html).toContain('sovereign-modal-body');
        expect(html).toContain('flex-1 min-h-0');
        expect(html).toContain('overflow-y-auto');
        // Top layer z-index above shopping bag drawer
        expect(html).toContain('id="sovereign-auth-modal" class="fixed inset-0 z-[10001]');
        expect(html).toContain('id="sovereign-auth-overlay" class="fixed inset-0 bg-black/80 backdrop-blur-md z-[10000]');
        // The unified modal is the ONLY auth UI — no duplicate separate login form in index
        expect(html).not.toContain('id="sovereign-login-form"');
        expect(html).not.toContain('id="sovereign-register-form"');
      }

      // login.html must be a redirect shim — NOT a full separate login form
      if (fs.existsSync(publishedLoginPath)) {
        const loginHtml = fs.readFileSync(publishedLoginPath, 'utf-8');
        expect(loginHtml).toContain('auth=signin');
        expect(loginHtml).toContain('window.location.replace');
        // Should NOT have its own sovereign-login-form anymore (unified modal handles it)
        expect(loginHtml).not.toContain('id="sovereign-login-form"');
      }

      // register.html must be a redirect shim — NOT a full separate register form
      if (fs.existsSync(publishedRegisterPath)) {
        const registerHtml = fs.readFileSync(publishedRegisterPath, 'utf-8');
        expect(registerHtml).toContain('auth=register');
        expect(registerHtml).toContain('window.location.replace');
        // Should NOT have its own sovereign-register-form anymore
        expect(registerHtml).not.toContain('id="sovereign-register-form"');
      }
    });
  });
});

