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

  function setRealtimeStatus(status) {
    window.__sellerhubRealtimeStatus = status;
    try {
      window.dispatchEvent(new CustomEvent('sellerhub:realtime:status', { detail: { status: status, timestamp: new Date().toISOString() } }));
    } catch (_) {}
  }

  var bc = null;
  // Cross-tab instant broadcast fallback alongside server SSE
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel('sellerhub_realtime');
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

  window.__sellerhubBroadcastRealtime = function (detail) {
    var payload = Object.assign({ timestamp: new Date().toISOString() }, detail || {});
    try { if (bc) bc.postMessage(payload); } catch (_) {}
    try { localStorage.setItem('sellerhub_rt_ping', JSON.stringify(payload)); } catch (_) {}
    dispatchRealtime(payload);
  };

  if (typeof EventSource === 'undefined') {
    setRealtimeStatus('polling');
    return;
  }

  var url = '/api/realtime/events' + (storeId ? '?storeId=' + encodeURIComponent(storeId) : '');
  var source = null;
  var reconnectTimer = null;
  var hasConnectedOnce = false;

  setRealtimeStatus('connecting');

  function connect() {
    if (source) {
      try { source.close(); } catch (_) {}
    }
    try {
      source = new EventSource(url);
      source.addEventListener('connected', function () {
        setRealtimeStatus('live');
        if (hasConnectedOnce) {
          dispatchRealtime({ table: '', eventType: 'RECONNECT', timestamp: new Date().toISOString() });
        }
        hasConnectedOnce = true;
      });
      source.addEventListener('db_change', function (ev) {
        setRealtimeStatus('live');
        try {
          var detail = JSON.parse(ev.data);
          dispatchRealtime(detail);
        } catch (_) {}
      });
      source.onerror = function () {
        setRealtimeStatus('reconnecting');
        if (source) {
          try { source.close(); } catch (_) {}
          source = null;
        }
        if (!reconnectTimer) {
          reconnectTimer = setTimeout(function () {
            reconnectTimer = null;
            connect();
          }, 3000);
        }
      };
    } catch (_) {
      setRealtimeStatus('reconnecting');
    }
  }

  connect();
})();
