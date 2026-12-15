/**
 * SellerHub Bharat OS — Platform HUD (Disabled per user request)
 * The top floating HUD bar has been retired so pages render their own clean, native headers.
 */
(function () {
  // Retired: Do not inject top floating HUD
  const existing = document.getElementById("sellerhub-platform-hud");
  if (existing) {
    existing.remove();
  }
})();
