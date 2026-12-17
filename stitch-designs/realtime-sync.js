(function () {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') return;
  if (window.__sellerhubRealtimeInit) return;
  window.__sellerhubRealtimeInit = true;

  var storeId = '';
  try {
    var params = new URLSearchParams(window.location.search);
    storeId = params.get('storeId') || params.get('store') || '';
  } catch (_) {}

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
          window.dispatchEvent(new CustomEvent('sellerhub:realtime', { detail: detail }));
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
          }, 15000);
        }
      };
    } catch (_) {}
  }

  connect();
})();
