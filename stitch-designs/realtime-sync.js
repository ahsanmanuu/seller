(function () {
  if (typeof window === 'undefined') return;
  if (window.__sellerhubRealtimeInit) return;
  window.__sellerhubRealtimeInit = true;

  var storeId = '';
  try {
    var pathName = String(window.location.pathname || '');
    if (!pathName.startsWith('/admin')) {
      var params = new URLSearchParams(window.location.search);
      storeId = params.get('storeId') || params.get('store') || '';
      if (!storeId) {
        storeId = localStorage.getItem('sellerhub_active_store_id') || '';
        if (!storeId) {
          var rawCur = localStorage.getItem('sellerhub_current_store');
          if (rawCur) {
            var pc = JSON.parse(rawCur);
            storeId = (pc && (pc.slug || pc.id)) || '';
          }
        }
        if (!storeId) {
          var rawSes = localStorage.getItem('sellerhub_seller_session') || sessionStorage.getItem('sellerhub_seller_session');
          if (rawSes) {
            var ps = JSON.parse(rawSes);
            storeId = (ps && (ps.storeId || ps.store_id || ps.slug)) || '';
          }
        }
      }
    }
  } catch (_) {}

  function dispatchRealtime(detail) {
    try {
      window.dispatchEvent(new CustomEvent('sellerhub:realtime', { detail: detail || {} }));
    } catch (_) {}
  }

  // Cross-tab instant broadcast fallback alongside server SSE
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      var bc = new BroadcastChannel('sellerhub_realtime');
      bc.onmessage = function (ev) {
        if (ev && ev.data) dispatchRealtime(ev.data);
      };
    }
    window.addEventListener('storage', function (ev) {
      if (ev && ev.key === 'sellerhub_rt_ping' && ev.newValue) {
        try { dispatchRealtime(JSON.parse(ev.newValue)); } catch (_) {}
      }
    });
  } catch (_) {}

  if (typeof EventSource === 'undefined') return;

  var url = '/api/realtime/events' + (storeId ? '?storeId=' + encodeURIComponent(storeId) : '');
  var source = null;
  var reconnectTimer = null;

  function connect() {
    if (source) {
      try { source.close(); } catch (_) {}
    }
    try {
      source = new EventSource(url);
      source.addEventListener('db_change', function (ev) {
        try {
          var detail = JSON.parse(ev.data);
          dispatchRealtime(detail);
        } catch (_) {}
      });
      source.onerror = function () {
        if (source) {
          try { source.close(); } catch (_) {}
          source = null;
        }
        if (!reconnectTimer) {
          reconnectTimer = setTimeout(function () {
            reconnectTimer = null;
            connect();
          }, 10000);
        }
      };
    } catch (_) {}
  }

  connect();
})();
