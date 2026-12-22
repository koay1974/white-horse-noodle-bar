/* ============================================================
   White Horse & Noodle Bar — 配送范围判断 + 地图引擎
   ------------------------------------------------------------
   1) Delivery：纯 JS 的规则引擎（直线距离 / 多边形 / 村落地名 / 邮编）
   2) DeliveryMap：地图引擎（整个页面只加载一次）
        · 有 Google Maps API Key（config.js → MAPS_CONFIG.apiKey）
          → Google Places 地址自动完成 + Google 地图（拖地图选点）
        · 没有 Key / Key 被限制（例如 file:// 预览）
          → 自动换成 Leaflet + OpenStreetMap（同样能搜地址 / 拖地图 / 点击选点）
   界面与下单逻辑在 app.js 里。
   ============================================================ */
(function (global) {
  'use strict';

  /* ================= 1. Delivery 配送规则 ================= */
  var D = global.RESTAURANT_DATA || {};
  var CFG = D.delivery_config || {};
  var ZONES = (D.delivery_zones || []).map(normalizeZone);

  function normalizeZone(z) {
    var c = {};
    for (var k in z) if (Object.prototype.hasOwnProperty.call(z, k)) c[k] = z[k];
    if (c.radiusKm == null && c.radius != null) c.radiusKm = c.radius;
    c.placeRe = null;
    if (z.place instanceof RegExp) c.placeRe = z.place;
    else if (typeof z.place === 'string' && z.place) {
      try { c.placeRe = new RegExp(z.place, 'i'); } catch (e) { c.placeRe = null; }
    }
    return c;
  }

  var R_EARTH_KM = 6371;
  var RAD = Math.PI / 180;

  function haversineKm(lat1, lng1, lat2, lng2) {
    var dLat = (lat2 - lat1) * RAD;
    var dLng = (lng2 - lng1) * RAD;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R_EARTH_KM * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  function fmtDist(km, unit) {
    if (km == null || !isFinite(km)) return '';
    if ((unit || CFG.unit || 'miles') === 'km') return (Math.round(km * 10) / 10) + ' km';
    var mi = km * 0.621371;
    if (mi < 0.1) return Math.round(mi * 5280) + ' ft';
    return (Math.round(mi * 10) / 10) + ' mi';
  }

  // 点是否在多边形内（poly = [[lat,lng], ...]）
  function pointInPolygon(lat, lng, poly) {
    if (!poly || poly.length < 3) return false;
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var yi = poly[i][0], xi = poly[i][1];
      var yj = poly[j][0], xj = poly[j][1];
      var intersect = ((yi > lat) !== (yj > lat)) &&
        (lng < (xj - xi) * (lat - yi) / (yj - yi) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  /* ---------- 邮编 ---------- */
  function normalizePostcode(pc) {
    var s = String(pc || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (s.length > 3) return s.slice(0, -3) + ' ' + s.slice(-3);
    return s;
  }
  function isValidPostcode(pc) {
    var s = String(pc || '').toUpperCase().replace(/\s+/g, '');
    return /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(s);
  }
  function postcodeOutcode(pc) {
    var s = String(pc || '').toUpperCase().replace(/\s+/g, '');
    var m = s.match(/^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})$/);
    return m ? m[1] : '';
  }
  function postcodeAllowed(pc) {
    var allow = CFG.allowedOutcodes;
    if (!allow || !allow.length) return true;
    var oc = postcodeOutcode(pc);
    if (!oc) return true;
    for (var i = 0; i < allow.length; i++) {
      if (String(allow[i]).toUpperCase() === oc) return true;
    }
    return false;
  }
  function findPostcodeIn(text) {
    var m = String(text || '').toUpperCase().match(/[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}/);
    return m ? normalizePostcode(m[0]) : '';
  }

  // 返回：{ deliverable, zone, distanceKm, reason }
  //   reason: 'polygon' | 'place' | 'radius' | 'out-of-area' | 'no-location'
  function evaluate(loc, placeText) {
    var out = { deliverable: false, zone: null, distanceKm: null, reason: 'no-location' };
    if (!loc || !Number.isFinite(loc.lat) || !Number.isFinite(loc.lng)) return out;
    var origin = CFG.origin;
    var dist = origin ? haversineKm(origin.lat, origin.lng, loc.lat, loc.lng) : null;
    out.distanceKm = dist;

    // 1) 多边形边界：店主给区域配置 poly 时，落在里面就算这个区域（多个命中取最近的）
    var polyHit = null;
    for (var i = 0; i < ZONES.length; i++) {
      var z = ZONES[i];
      if (z.poly && z.poly.length >= 3 && pointInPolygon(loc.lat, loc.lng, z.poly)) {
        if (!polyHit || (z.radiusKm != null && (polyHit.radiusKm == null || z.radiusKm < polyHit.radiusKm))) polyHit = z;
      }
    }
    if (polyHit) return { deliverable: true, zone: polyHit, distanceKm: dist, reason: 'polygon' };

    // 2) 周边村镇（按地名识别，且距离不超过 radiusKm）；多个命中取最近的
    var placeNorm = String(placeText || '').replace(/\s+/g, ' ');
    var placeHit = null;
    for (var j = 0; j < ZONES.length; j++) {
      var tz = ZONES[j];
      if ((tz.poly && tz.poly.length >= 3) || !tz.placeRe || !tz.placeRe.test(placeNorm)) continue;
      if (tz.radiusKm != null && dist != null && dist > tz.radiusKm) continue;
      if (!placeHit || (tz.radiusKm != null && (placeHit.radiusKm == null || tz.radiusKm < placeHit.radiusKm))) placeHit = tz;
    }
    if (placeHit) return { deliverable: true, zone: placeHit, distanceKm: dist, reason: 'place' };

    // 3) 半径圆：从近到远找能覆盖的最小区（= 最便宜、最低消费要求最少的区）
    if (dist != null) {
      var radiusHit = null;
      for (var k = 0; k < ZONES.length; k++) {
        var cz = ZONES[k];
        if (cz.placeRe || (cz.poly && cz.poly.length >= 3)) continue; // 村镇区域只按地名匹配
        if (cz.radiusKm != null && dist <= cz.radiusKm) {
          if (!radiusHit || cz.radiusKm < radiusHit.radiusKm) radiusHit = cz;
        }
      }
      if (radiusHit) return { deliverable: true, zone: radiusHit, distanceKm: dist, reason: 'radius' };
    }

    out.reason = 'out-of-area';
    return out;
  }

  // The pin may refine an address, not turn a distant address into a cheaper zone.
  // A 2 km tolerance accommodates approximate rural postcode centres; mismatches need staff review.
  function evaluateAddress(address, point) {
    if (!address || !address.centroid || !point || !isValidPostcode(address.postcode) || !postcodeAllowed(address.postcode) ||
        !Number.isFinite(point.lat) || !Number.isFinite(point.lng) ||
        !Number.isFinite(address.centroid.lat) || !Number.isFinite(address.centroid.lng)) return {deliverable:false,zone:null,reason:'postcode'};
    if (haversineKm(point.lat,point.lng,address.centroid.lat,address.centroid.lng)>2)
      return {deliverable:false,zone:null,reason:'pin-mismatch'};
    return evaluate(point, address.town || '');
  }

  /* ---------- 地址组件 → 结构化地址（Google Geocoder / Places 组件格式） ---------- */
  function addressFromComponents(comps, formatted) {
    var out = { line1: '', street: '', town: '', postcode: '', country: '', formatted: formatted || '' };
    (comps || []).forEach(function (c) {
      var types = c.types || [];
      var long = c.long_name || c.longName || '';
      var short = c.short_name || c.shortName || '';
      if (types.indexOf('street_number') !== -1) out.line1 = long;
      else if (types.indexOf('route') !== -1) { if (!out.street) out.street = long; }
      else if (types.indexOf('postal_town') !== -1 || types.indexOf('locality') !== -1) { if (!out.town) out.town = long; }
      else if (types.indexOf('postal_code') !== -1) out.postcode = long;
      else if (types.indexOf('country') !== -1) out.country = short;
    });
    if (!out.postcode && out.formatted) out.postcode = findPostcodeIn(out.formatted);
    if (!out.line1 && out.formatted) {
      var m = out.formatted.match(/^(\d+[A-Za-z]?)\b/);
      if (m) out.line1 = m[1];
    }
    return out;
  }

  function formatAddressFromComponents(a) {
    var parts = [];
    var l1 = [a.line1, a.street].filter(Boolean).join(' ').trim();
    if (l1) parts.push(l1);
    if (a.town) parts.push(a.town);
    if (a.postcode) parts.push(a.postcode);
    return parts.join(', ');
  }

  // OpenStreetMap（Nominatim）的 address 对象 → 和 Google 一样的结构化地址
  function osmAddress(ad, displayName) {
    ad = ad || {};
    var town = ad.postal_town || ad.town || ad.city || ad.suburb || ad.village || ad.hamlet || '';
    var a = {
      line1: ad.house_number || '',
      street: ad.road || ad.pedestrian || ad.footway || '',
      town: town,
      postcode: normalizePostcode(ad.postcode || ''),
      country: String(ad.country_code || 'gb').toUpperCase(),
      formatted: ''
    };
    var parts = [a.line1, a.street, a.town, a.postcode].filter(Boolean);
    a.formatted = parts.join(', ');
    if (!a.formatted) a.formatted = String(displayName || '').split(', ').slice(0, 4).join(', ');
    return a;
  }

  /* ---------- 本地邮编库（js/postcode-data.js，由 tools/build-postcodes.js 从 ukpostcodes.csv 生成） ----------
     ONS 官方邮编质心：每个邮编一个准确坐标，不用等网络、不受 Nominatim 限流影响。
     邮编本身不包含门牌号 —— 门牌位置还是让客户在地图上把图钉挪到门口。 */
  var PC = null, PC_MAP = null;
  function pcInit() {
    if (PC_MAP) return PC_MAP;
    PC_MAP = {};
    var raw = global.POSTCODE_DATA;
    if (!raw || !raw.codes) return PC_MAP;
    var codes = String(raw.codes).split(';');
    var lats = String(raw.lats || '').split(';');
    var lngs = String(raw.lngs || '').split(';');
    var live = String(raw.liveBits || '');
    PC = { codes: codes, lats: lats, lngs: lngs, live: live };
    for (var i = 0; i < codes.length; i++) {
      if (!codes[i]) continue;
      PC_MAP[codes[i]] = { i: i, code: codes[i], lat: Number(lats[i]), lng: Number(lngs[i]), live: live.charAt(i) !== '0' };
    }
    return PC_MAP;
  }
  function pcKey(pc) { return String(pc || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function pcLookup(pc) {
    var k = pcKey(pc);
    if (!k) return null;
    return pcInit()[k] || null;
  }
  function pcHasData() { return Object.keys(pcInit()).length > 0; }
  // 按前缀找邮编（输入框里打 "LE11 2D" → 列出 LE11 2D 开头的在用邮编），最多 limit 个
  function pcPrefix(prefix, limit) {
    var map = pcInit();
    var p = pcKey(prefix);
    if (!p) return [];
    var out = [], counts = { live: 0, dead: 0 };
    for (var i = 0; i < PC.codes.length; i++) {
      var c = PC.codes[i];
      if (c.lastIndexOf(p, 0) !== 0) continue;
      var isLive = PC.live.charAt(i) !== '0';
      var cap = limit || 8;
      // 先列在用的，再补几个已停用的（免得某个区全是用停用邮编时搜不到）
      if (isLive) { if (counts.live >= cap) continue; counts.live++; }
      else { if (counts.dead >= Math.min(3, cap)) continue; counts.dead++; }
      out.push(normalizePostcode(c));
      if (out.length >= cap) break;
    }
    return out;
  }

  global.Delivery = {
    zones: ZONES,
    config: CFG,
    haversineKm: haversineKm,
    fmtDist: fmtDist,
    pointInPolygon: pointInPolygon,
    normalizePostcode: normalizePostcode,
    isValidPostcode: isValidPostcode,
    postcodeOutcode: postcodeOutcode,
    postcodeAllowed: postcodeAllowed,
    findPostcodeIn: findPostcodeIn,
    evaluate: evaluate,
    evaluateAddress: evaluateAddress,
    addressFromComponents: addressFromComponents,
    formatAddressFromComponents: formatAddressFromComponents,
    postcodeLoc: pcLookup,        // 邮编 → { lat, lng, live } | null
    postcodeInDb: function (pc) { return !!pcLookup(pc); },   // 这个邮编在本地 ukpostcodes.csv 库里（含配送范围外的）
    postcodeHasData: pcHasData,   // 本地邮编库是否已加载
    postcodePrefix: pcPrefix,     // 输入前缀 → 邮编列表（猜邮编用）
    // 某个坐标落在哪个邮编里（取最近的邮编质心，50 米内才算命中）
    nearestPostcode: function (lat, lng) {
      if (!pcHasData() || !isFinite(lat) || !isFinite(lng)) return null;
      var best = null, bd = 1e9;
      for (var i = 0; i < PC.codes.length; i++) {
        var d = haversineKm(lat, lng, Number(PC.lats[i]), Number(PC.lngs[i]));
        if (d < bd) { bd = d; best = i; }
      }
      if (!best && best !== 0) return null;
      return { code: normalizePostcode(PC.codes[best]), km: bd, live: PC.live.charAt(best) !== '0',
        lat: Number(PC.lats[best]), lng: Number(PC.lngs[best]) };
    }
  };

  /* ================= 2. 基础工具 ================= */
  var MAPS_CFG = global.MAPS_CONFIG || {};
  var KEY = String(MAPS_CFG.apiKey || '').trim();
  var UI = global.DELIVERY_UI || {};
  var SUPPORTED = typeof global.Promise === 'function' && typeof global.fetch === 'function';
  var MODE = 'google';
  try { MODE = global.localStorage.getItem('wh_maps_mode') || 'google'; } catch (e) {}

  function validKey() { return /^AIza[0-9A-Za-z_\-]{20,}$/.test(KEY); }
  function wantGoogle() { return MODE !== 'osm' && validKey() && SUPPORTED; }

  // Nominatim 要求一个能识别应用的 User-Agent；不带会被「Access denied」
  // （浏览器里的 fetch 实际不会发出自定义 User-Agent，浏览器会自动带上自己的 UA；
  //  在 Node / 测试环境里这个头会生效）
  var NOM_HEADERS = {
    'Accept': 'application/json',
    'Accept-Language': 'en-GB',
    'User-Agent': 'WhiteHorseNoodleBarOrdering/2.0 (https://www.whitehorsenoodlebar.co.uk)'
  };
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  // Nominatim 限流：每秒最多 1 次请求。所有 Nominatim 请求都排队，间隔 ≥ 1.1 秒（多个用户同时打开结账也不会被 429 / 断连）
  var nomChain = Promise.resolve(), nomLast = 0;
  function nomQueue(fn) {
    var p = nomChain.then(function () {
      var wait = Math.max(0, nomLast + 1100 - Date.now());
      return sleep(wait).then(function () {
        nomLast = Date.now();
        // 请求结束（成功或失败）后也等 0.5 秒，避免 Nominatim 还没记完账就发下一个
        var done = function () { nomLast = Math.max(nomLast, Date.now()) + 150; };
        var r = fn();
        if (r && r.then) r.then(done, done); else done();
        return r;
      });
    });
    nomChain = p.catch(function () {});
    return p;
  }
  // 带重试的 Nominatim 请求：遇到 429 / 5xx / 断网时等几秒再试
  // 带重试的 Nominatim 请求：429 / 5xx / 403 / 被限流断连（fetch 直接 reject）→ 退避后重试
  // 最多 3 次重试，退避 2s、4s、7s；网络彻底不通时大约 13 秒后放弃，交给调用方走「手动地址」兜底
  function nomFetch(url, opts, tries, n) {
    tries = tries || 4; n = n || 0;
    return nomQueue(function () {
      var ctl = (typeof AbortController === 'function') ? new AbortController() : null;
      var aborted = false;
      var timer = setTimeout(function () { aborted = true; if (ctl) ctl.abort(); }, 9000);
      var o2 = Object.assign({}, opts, ctl ? { signal: ctl.signal } : {});
      return global.fetch(url, o2).then(function (r) {
        clearTimeout(timer);
        if (r.ok) return r.json().catch(function () { return null; });
        if ((r.status === 429 || r.status >= 500 || r.status === 403) && tries > 1) return { __retry: true };
        console.warn('[delivery] OSM HTTP', r.status);
        return null;
      }, function (e) {
        clearTimeout(timer);
        if (tries > 1) return { __retry: true };
        console.warn('[delivery] OSM network error', aborted ? 'timeout' : (e && e.message));
        return null;
      });
    }).then(function (res) {
      if (res && res.__retry) {
        var wait = [2000, 4000, 7000][Math.min(n, 2)];
        nomLast = Date.now() + wait;      // 退避期间让其它请求也等着
        return sleep(wait).then(function () { return nomFetch(url, opts, tries - 1, n + 1); });
      }
      return res;
    });
  }

  function isDead(lat, lng) {
    return !(isFinite(lat) && isFinite(lng)) || (lat === 0 && lng === 0) ||
      Math.abs(lat) > 90 || Math.abs(lng) > 180;
  }

  // 地图中心的红色图钉（SVG，内联，不需要网络）
  var PIN_IMG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44">' +
    '<path d="M22 3C13.7 3 7 9.5 7 17.5c0 10.3 13.2 22.2 14.1 23 .5.4 1.3.4 1.8 0 .9-.8 14.1-12.7 14.1-23C37 9.5 30.3 3 22 3z" fill="#b71c1c" stroke="#fff" stroke-width="2"/>' +
    '<circle cx="22" cy="17.5" r="6" fill="#fff"/>' +
    '<circle cx="22" cy="17.5" r="2.6" fill="#b71c1c"/>' +
    '</svg>'
  );

  function loadScript(src, opts) {
    opts = opts || {};
    return new Promise(function (resolve, reject) {
      var s = global.document.createElement('script');
      s.src = src;
      s.async = true;
      if (opts.integrity) { s.integrity = opts.integrity; s.crossOrigin = 'anonymous'; }
      s.onerror = function () { reject(new Error('script failed: ' + src)); };
      s.onload = function () { resolve(); };
      global.document.head.appendChild(s);
    });
  }
  function loadCss(href) {
    return new Promise(function (resolve, reject) {
      if (global.document.querySelector('link[data-dm-css="' + href + '"]')) { resolve(); return; }
      var l = global.document.createElement('link');
      l.rel = 'stylesheet'; l.href = href; l.setAttribute('data-dm-css', href);
      var done = false;
      l.onload = function () { if (!done) { done = true; resolve(); } };
      l.onerror = function () { if (!done) { done = true; reject(new Error('css failed: ' + href)); } };
      setTimeout(function () { if (!done) { done = true; resolve(); } }, 6000);
      global.document.head.appendChild(l);
    });
  }
  function injectBaseCss() {
    if (global.document.getElementById('dm-style')) return;
    var st = global.document.createElement('style');
    st.id = 'dm-style';
    st.textContent = [
      '.dm-ctl{position:absolute;z-index:30;top:12px;left:12px;width:42px;height:42px;border-radius:12px;border:1px solid rgba(33,23,22,.14);background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.2);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;font-size:21px;font-weight:700;line-height:1;color:#211716}',
      '.dm-ctl:hover{background:#fdf0f0;color:#b71c1c}',
      '.dm-ctl-zoom-in{top:64px}',
      '.dm-ctl-zoom-out{top:112px}',
      '.dm-ctl.busy{opacity:.6}',
      '.dm-ctl.hidden{display:none!important}',
      '.dm-loading{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;gap:10px;background:#f6efe4;color:#4a3b38;font-size:14px}',
      '.dm-spinner{width:18px;height:18px;border-radius:50%;border:2.5px solid #d9cbb8;border-top-color:#b71c1c;display:inline-block;animation:dmspin .8s linear infinite}',
      '@keyframes dmspin{to{transform:rotate(360deg)}}',
      '.dm-fallback{position:absolute;inset:0;z-index:6;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;background:linear-gradient(180deg,#fff7ea,#f4ead9);color:#4a3b38;font-size:14px;line-height:1.6}',
      '.dm-fallback b{font-size:16px;color:#211716;margin-bottom:6px}',
      '.dm-fallback small{display:block;margin-top:8px;font-size:12px;color:#7a6a66;max-width:420px}',
      '.leaflet-container .dm-pin{width:44px;height:44px;display:block}',
      '.dm-pin-center{position:absolute;left:50%;top:50%;width:44px;height:44px;margin:-44px 0 0 -22px;z-index:450;pointer-events:none;filter:drop-shadow(0 2px 2px rgba(0,0,0,.35));max-width:none}',
      '.leaflet-top.leaflet-left{top:auto;bottom:26px;left:10px}',
      '.leaflet-bar a{width:36px!important;height:36px!important;line-height:34px!important;font-size:20px!important}',
      '.dm-osm,.dm-google{cursor:grab}',
      '.dm-osm:active,.dm-google:active{cursor:grabbing}'
    ].join('\n');
    (global.document.head || global.document.documentElement).appendChild(st);
  }

  // 引擎里所有「地图动了」的回调都走这里，这样每次打开地图都换成新的回调
  var cbRef = { fn: null };
  function fireShape(loc) {
    if (typeof cbRef.fn === 'function') cbRef.fn(loc);
  }

  /* ================= 3. Google 地图引擎 ================= */
  var gLoader = null;
  function loadGoogle() {
    if (gLoader) return gLoader;
    gLoader = new Promise(function (resolve, reject) {
      if (!SUPPORTED) { reject(new Error('unsupported')); return; }
      var qs = 'key=' + encodeURIComponent(KEY) +
        '&libraries=places,marker,geocoding' +
        '&language=en&region=GB&loading=async&callback=__whMapsReady';
      var done = false;
      var timer = setTimeout(function () { fail('timeout'); }, 9000);
      function fail(why) {
        if (done) return;
        done = true; clearTimeout(timer);
        if (why === 'auth') { try { global.localStorage.setItem('wh_maps_google_failed', '1'); } catch (e) {} }
        reject(new Error('google ' + why));
      }
      global.__whMapsReady = function () {
        if (done) return;
        try {
          var gm = global.google && global.google.maps;
          if (!gm || !gm.importLibrary) { fail('incomplete'); return; }
          Promise.all([gm.importLibrary('places'), gm.importLibrary('geocoding'), gm.importLibrary('marker')]).then(function () {
            done = true; clearTimeout(timer); resolve(gm);
          }, function () { fail('library'); });
        } catch (e) { fail('error'); }
      };
      global.gm_authFailure = function () { fail('auth'); };
      loadScript('https://maps.googleapis.com/maps/api/js?' + qs).catch(function () { fail('network'); });
    });
    gLoader.catch(function () { gLoader = null; });
    return gLoader;
  }

  function googleReverse(gm, loc) {
    return new Promise(function (resolve) {
      var geocoder = new gm.Geocoder();
      geocoder.geocode({ location: loc, region: 'GB' }, function (results, status) {
        if (status !== 'OK' || !results || !results.length) { resolve(null); return; }
        var best = results[0];
        for (var i = 0; i < results.length; i++) {
          if (/street_address|premise|subpremise/.test((results[i].types || []).join(' '))) { best = results[i]; break; }
        }
        var a = addressFromComponents(best.address_components || [], best.formatted_address || '');
        a.formatted = best.formatted_address || formatAddressFromComponents(a);
        resolve({ address: a, placeId: best.place_id || '' });
      });
    });
  }

  function googleGeocode(gm, q) {
    return new Promise(function (resolve) {
      var geocoder = new gm.Geocoder();
      geocoder.geocode({ address: q, region: 'GB', componentRestrictions: { country: 'GB' } }, function (results, status) {
        if (status !== 'OK' || !results || !results.length) { resolve(null); return; }
        var b = results[0];
        var l = b.geometry.location;
        var a = addressFromComponents(b.address_components || [], b.formatted_address || '');
        a.formatted = b.formatted_address || formatAddressFromComponents(a);
        resolve({ lat: l.lat(), lng: l.lng(), address: a, placeId: b.place_id || '', source: 'geocode' });
      });
    });
  }

  function makeGoogleApi(gm) {
    var map = null, hostEl = null, pinEl = null, places = null;
    var acInstances = [];
    var acSession = null;
    var pendingPlace = null;   // 用户在建议里选了具体地址后，地图显示时用这个地址而不是再反查一次
    var pcCache = {};          // 邮编 → {lat,lng}（邮编中心，按邮编定位时比街道中心准）

    function pcCenter(pc, cb) {
      var key = normalizePostcode(pc || '');
      if (!key) { cb(null); return; }
      if (pcCache[key] !== undefined) { cb(pcCache[key]); return; }
      if (pcCache[key] === null) { cb(null); return; }
      try {
        new gm.Geocoder().geocode({ address: key + ', UK', region: 'GB', componentRestrictions: { country: 'GB' } }, function (results, status) {
          var loc = null;
          if (status === 'OK' && results && results.length) {
            for (var i = 0; i < results.length; i++) {
              var comps = results[i].address_components || [];
              var hit = comps.some(function (c) {
                return (c.types || []).indexOf('postal_code') !== -1 && normalizePostcode(c.long_name) === key;
              });
              if (hit || normalizePostcode(results[i].formatted_address || '').indexOf(key) !== -1) { loc = results[i].geometry.location; break; }
            }
          }
          pcCache[key] = loc ? { lat: loc.lat(), lng: loc.lng() } : null;
          cb(pcCache[key]);
        });
      } catch (e) { cb(null); }
    }

    function ensureMap() {
      if (map) return map;
      if (!hostEl) throw new Error('map host not attached');
      hostEl.innerHTML = '<div class="wh-gmap" style="position:absolute;inset:0"></div>' +
        '<div class="wh-pin-anchor" style="position:absolute;left:50%;top:50%;width:0;height:0;z-index:5;pointer-events:none">' +
        '<img class="dm-pin" alt="" src="' + PIN_IMG + '" style="position:absolute;left:-22px;top:-44px;width:44px;height:44px;filter:drop-shadow(0 2px 2px rgba(0,0,0,.35))"></div>';
      pinEl = hostEl.querySelector('.wh-pin-anchor');
      map = new gm.Map(hostEl.querySelector('.wh-gmap'), {
        center: CFG.origin, zoom: (UI.defaultZoom || 16) + 1,
        mapTypeControl: false, streetViewControl: false,
        fullscreenControl: !!(global.matchMedia && global.matchMedia('(max-width: 640px)').matches),
        zoomControl: true, clickableIcons: false, keyboardShortcuts: false,
        gestureHandling: 'greedy', colorScheme: 'LIGHT'
      });
      map.addListener('center_changed', function () {
        var c = map.getCenter();
        if (!c) return;
        pendingPlace = null; // 用户自己移动了地图：之前的地址作废，以新位置为准
        fireShape({ lat: c.lat(), lng: c.lng() });
      });
      // 点击地图 → 平移到点击的位置
      map.addListener('click', function (e) {
        if (!e || !e.latLng) return;
        map.panTo(e.latLng);
      });
      return map;
    }

    return {
      kind: 'google',
      attach: function (host) {
        if (hostEl !== host) map = null;
        hostEl = host;
        try { ensureMap(); } catch (e) { console.warn('[delivery] google map init failed', e); }
      },
      show: function (loc, zoom) {
        if (!map) return;
        map.setZoom(zoom || 17);
        map.panTo({ lat: loc.lat, lng: loc.lng });
      },
      zoom: function (d) { if (map) map.setZoom((map.getZoom() || 16) + d); },
      reverse: function (loc) {
        return googleReverse(gm, loc).then(function (out) {
          if (!out || !out.address || !out.address.postcode) return out;
          return new Promise(function (resolve) {
            pcCenter(out.address.postcode, function (c) {
              if (c) resolve({ address: out.address, placeId: out.placeId, lat: c.lat, lng: c.lng });
              else resolve(out);
            });
          });
        });
      },
      geocode: function (q, opts) {
        if (opts && opts.pcOnly) {
          return new Promise(function (resolve) {
            var pc = findPostcodeIn(String(q || ''));
            pcCenter(pc, function (c) {
              if (!c) { resolve(null); return; }
              googleReverse(gm, c).then(function (out) {
                if (!out || !out.address) { resolve(null); return; }
                resolve({ lat: c.lat, lng: c.lng, address: out.address, placeId: out.placeId || '', source: 'postcode' });
              });
            });
          });
        }
        // 多个候选用 | 分隔：依次尝试，优先接受邮编对得上的结果；都不行退回第一个结果
        var cands = String(q || '').split('|').map(function (s) { return s.trim(); }).filter(Boolean);
        var wantPc = findPostcodeIn(cands.join(' '));
        var firstAny = null;
        function next(i) {
          if (i >= cands.length) return Promise.resolve(firstAny);
          return googleGeocode(gm, cands[i]).then(function (r) {
            if (!r) return next(i + 1);
            var rpc = (r.address && r.address.postcode) || findPostcodeIn(r.address && r.address.formatted || '') || '';
            if (!wantPc || normalizePostcode(rpc) === wantPc) return r;
            if (!firstAny) firstAny = r;
            return next(i + 1);
          });
        }
        return next(0);
      },
      osmDetails: function () { return Promise.reject(new Error('n/a')); },
      suggest: function () { return Promise.resolve([]); },
      bindAutocomplete: function (input, onPick) {
        // 1) Places API (New)：PlaceAutocompleteElement（2025 年以后推荐的方式）
        var PAC = gm.places && gm.places.PlaceAutocompleteElement;
        if (PAC && typeof PAC === 'function') {
          try {
            var el;
            try {
              el = new PAC({ includedRegionCodes: ['gb'] });
              el.style.width = '100%';
              el.style.display = 'block';
              el.style.boxSizing = 'border-box';
              if ('placeholder' in el) el.placeholder = 'Start typing postcode or address (e.g. LE11 2)…';
            } catch (e) { return false; }
            el.addEventListener('gmp-select', function (ev) {
              var pred = ev && ev.placePrediction;
              if (!pred || !pred.toPlace) return;
              var place = pred.toPlace();
              place.fetchFields({ fields: ['addressComponents', 'formattedAddress', 'location'] }).then(function () {
                var comps = (place.addressComponents || []).map(function (c) {
                  return { long_name: c.longText || c.longName || '', short_name: c.shortText || c.shortName || '', types: c.types || [] };
                });
                var a = addressFromComponents(comps, place.formattedAddress || '');
                a.formatted = place.formattedAddress || formatAddressFromComponents(a);
                var l = place.location;
                if (!l) return;
                input.value = a.postcode || a.formatted;
                input.blur();
                onPick({ lat: l.lat(), lng: l.lng(), address: a, placeId: '', source: 'place' });
              }).catch(function (e) { console.warn('[delivery] place details failed', e); });
            });
            acInstances.push(el);
            return true;
          } catch (e) { console.warn('[delivery] PlaceAutocompleteElement failed', e); }
        }
        // 2) 旧版 Autocomplete 控件
        try {
          if (gm.places && gm.places.Autocomplete) {
            var ac = new gm.places.Autocomplete(input, {
              types: ['address'], componentRestrictions: { country: 'gb' },
              fields: ['address_components', 'formatted_address', 'geometry', 'place_id', 'name'],
              bounds: placesBounds()
            });
            ac.addListener('place_changed', function () {
              var place = ac.getPlace();
              if (!place || !place.geometry || !place.geometry.location) return;
              var a = addressFromComponents(place.address_components || [], place.formatted_address || '');
              a.formatted = place.formatted_address || formatAddressFromComponents(a);
              var l = place.geometry.location;
              input.blur();
              onPick({ lat: l.lat(), lng: l.lng(), address: a, placeId: place.place_id || '', source: 'place' });
            });
            return true;
          }
        } catch (e2) { console.warn('[delivery] Autocomplete unavailable', e2); }
        return false;
      }
    };
  }

  function placesBounds() {
    try {
      var o = CFG.origin;
      var d = (UI.searchBiasKm || 25);
      var dLat = d / 111.32, dLng = d / (111.32 * Math.cos(o.lat * Math.PI / 180));
      return { north: o.lat + dLat, south: o.lat - dLat, east: o.lng + dLng, west: o.lng - dLng };
    } catch (e) { return undefined; }
  }

  /* ================= 4. Leaflet + OpenStreetMap 备用引擎 ================= */
  var leafletLoader = null;
  function loadLeaflet() {
    if (leafletLoader) return leafletLoader;
    leafletLoader = new Promise(function (resolve, reject) {
      if (!SUPPORTED) { reject(new Error('unsupported')); return; }
      if (global.L && global.L.map) { resolve(global.L); return; }
      // 主域名加载失败时自动换用 jsDelivr 镜像（同一个文件，同样的 SRI 校验）
      // 样式加载失败不阻塞地图（Leaflet 功能不依赖样式，只是外观差一点）：主站失败换镜像，两个都失败也继续
      var css = loadCss('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css');
      if (css && css.catch) css.catch(function () {
        return loadCss('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css').catch(function () {});
      });
      loadScript('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js', { integrity: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=' })
        .catch(function () {
          return loadScript('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js', { integrity: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=' });
        })
        .then(function () {
          if (global.L && global.L.map) resolve(global.L); else reject(new Error('leaflet incomplete'));
        }).catch(reject);
    });
    leafletLoader.catch(function () { leafletLoader = null; });
    return leafletLoader;
  }

  function addZoneLayers(L,map,origin) {
    var colors=['#376eaa','#8956a8','#327f8a','#a26e23','#297b58','#b85640'];
    var result=[];
    ZONES.forEach(function(z,i){
      var color=colors[i%colors.length];
      var style={color:color,weight:2,opacity:.8,fillColor:color,fillOpacity:0.015,interactive:false};
      if(z.poly&&z.poly.length>=3)result.push(L.polygon(z.poly,style).addTo(map));
      else if(!z.placeRe&&Number.isFinite(z.radiusKm))result.push(L.circle([origin.lat,origin.lng],Object.assign({radius:z.radiusKm*1000},style)).addTo(map));
    });
    return result;
  }

  function makeOsmApi(L) {
    var map = null, marker = null, hostEl = null;
    var layers = [];
    var store = {};
    var revSeq = 0, revDone = 0;
    var raf = 0;

    function drawZones() {
      layers.forEach(function (l) { map.removeLayer(l); });
      layers = [];
      var origin = CFG.origin;
      // Only draw configured shapes, not a misleading maximum-distance circle.
      addZoneLayers(L,map,origin).forEach(function(layer){layers.push(layer);});
      // 店里位置的小标记
      layers.push(L.circleMarker([origin.lat, origin.lng], {
        radius: 5, color: '#fff', weight: 2, fillColor: '#128c4a', fillOpacity: 1, interactive: false
      }).addTo(map));
    }

    var api = {
      kind: 'osm',
      attach: function (host) {
        hostEl = host;
        hostEl.classList.add('dm-osm');
        if (map) { try { map.remove(); } catch (e) {} map = null; }
        hostEl.innerHTML = '';
        map = L.map(hostEl, {
          center: [CFG.origin.lat, CFG.origin.lng], zoom: UI.defaultZoom || 15,
          zoomControl: true, maxZoom: 20, minZoom: 10, worldCopyJump: false
        });
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19, attribution: '&copy; OpenStreetMap contributors'
        }).addTo(map);
        marker = L.marker([CFG.origin.lat,CFG.origin.lng], {
          draggable:true,autoPan:true,title:'Delivery location',alt:'Drag to your door',
          icon:L.icon({iconUrl:PIN_IMG,iconSize:[44,44],iconAnchor:[22,44]})
        }).addTo(map);
        drawZones();
        marker.on('dragend',function(){var p=marker.getLatLng();fireShape({lat:p.lat,lng:p.lng});});
        map.on('click',function(e){marker.setLatLng(e.latlng);fireShape({lat:e.latlng.lat,lng:e.latlng.lng});});
      },
      show: function (loc, zoom) {
        if (!map || !marker) return;
        marker.setLatLng([loc.lat,loc.lng]);
        map.setView([loc.lat,loc.lng],zoom||16,{animate:false});
      },
      zoom: function (d) { if (map) map.setZoom((map.getZoom() || 16) + d); },
      // 连续拖动时只保留最后一次反查：结果带序号，调用方自己丢掉旧结果；这里只把过期的请求直接跳过
      reverse: function (loc) {
        var my = ++revSeq;
        var base = 'https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&accept-language=en-GB&lat=' +
          encodeURIComponent(loc.lat) + '&lon=' + encodeURIComponent(loc.lng);
        function one(zoom) { return nomFetch(base + '&zoom=' + zoom, { headers: NOM_HEADERS }); }
        return Promise.resolve().then(function () {
          if (my < revDone) return null;            // 已经有更新的请求发出去了，这个不用发了
          return one(18);
        }).then(function (j) {
          revDone = Math.max(revDone, my);
          if (!j || !j.address) return null;
          // Nominatim 偶尔返回的结果里没有任何地址字段（只有商家名 / 类别之类），这时改用 street 级别（zoom=16）再反查一次
          var a = osmAddress(j.address, j.display_name);
          // zoom=18 拿不到门牌号、也没有「街名 + 镇」时：再过一遍 zoom=17（门牌级）→ 16（街道级）找一份更全的地址
          // （已经有街名 + 镇就不再多查，少占 Nominatim 的 1 次/秒 配额）
          if (!a.line1 && !(a.street && a.town)) {
            return one(17).then(function (j2) {
              var a2 = j2 && j2.address ? osmAddress(j2.address, j2.display_name) : null;
              if (a2 && a2.line1) return { address: a2, placeId: '' };
              var better = a2 && a2.street && a2.town ? a2 : a;
              if (better.street && better.town) return { address: better, placeId: '' };
              return one(16).then(function (j3) {
                var a3 = j3 && j3.address ? osmAddress(j3.address, j3.display_name) : null;
                if (a3 && a3.line1) return { address: a3, placeId: '' };
                if (a3 && a3.street && a3.town && !(better.street && better.town)) better = a3;
                return { address: better, placeId: '' };
              });
            });
          }
          if (!a.line1 && !a.street && !a.town && !a.postcode) {
            return one(16).then(function (j2) {
              if (!j2 || !j2.address) return a.formatted ? { address: a, placeId: '' } : null;
              var a2 = osmAddress(j2.address, j2.display_name);
              return (a2.line1 || a2.street || a2.town) ? { address: a2, placeId: '' } : (a.formatted ? { address: a, placeId: '' } : null);
            });
          }
          return { address: a, placeId: '' };
        }).catch(function (e) { console.warn('[delivery] OSM reverse failed', e && e.message); return null; });
      },
      // q：候选查询用 | 分隔，按顺序尝试："32 Bedford Street, LE11 2DS, UK|LE11 2DS, UK"
      // opts.keepPc（默认开）：查询带邮编时只接受邮编对得上的结果，找不到就返回 null，不会拿外地同名的地址顶替
      geocode: function (q, opts) {
        // q 用逗号分隔的一串候选，例如 "32 Bedford Street, LE11 2DS, UK|LE11 2DS, UK"（最多试 2 个，免得被 Nominatim 限流）
        var list0 = String(q || '').split('|').map(function (s) { return s.trim(); }).filter(Boolean);
        var pcOnly = !!(opts && opts.pcOnly);         // 只要邮编中心（只做一次请求）
        var keepPc = pcOnly || !(opts && opts.keepPc === false);   // 默认：查询里有邮编就只接受同邮编的结果
        var wantPc = keepPc ? findPostcodeIn(list0.join(' ')) : '';
        function search(text) {
          var url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=3&countrycodes=gb&accept-language=en-GB&q=' + encodeURIComponent(text);
          return nomFetch(url, { headers: NOM_HEADERS }).then(function (list) {
            return (Array.isArray(list) ? list : []).filter(function (p) { return p && p.address && String(p.address.country_code || 'gb').toLowerCase() === 'gb'; });
          }, function () { return []; });
        }
        function pick(list, wantPc) {
          if (wantPc) {
            for (var j = 0; j < list.length; j++) {
              if (normalizePostcode((list[j].address || {}).postcode || '') === wantPc) return list[j];
            }
            return null;
          }
          return list[0] || null;
        }
        function attempt(i) {
          if (i >= list0.length) return Promise.resolve(null);
          var text = String(list0[i] || '');
          return search(text).then(function (list) {
            var p = pick(list, wantPc);
            if (p) return p;
            // 第一个候选（门牌 + 邮编）返回 0 条时（Nominatim 的常见结果：带门牌号的查询本来就查不到），
            // 立刻换下一个候选（纯邮编）。两个候选都没结果的话由调用方走「手动填写地址」兜底
            if (pcOnly) return null;
            if (list.length) {
              // 有结果但邮编对不上：若后面还有候选（纯邮编）就等等再试，避免被限流
              if (i + 1 < list0.length) return sleep(1100).then(function () { return attempt(i + 1); });
              return keepPc ? null : list[0];
            }
            return attempt(i + 1);
          });
        }
        function make(p) {
          if (!p) return null;
          var a = osmAddress(p.address || {}, p.display_name);
          return { lat: Number(p.lat), lng: Number(p.lon), address: a, placeId: String(p.place_id || ''), source: 'nominatim' };
        }
        return attempt(0).then(make);
      },
      suggest: function (q) {
        var url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&countrycodes=gb&accept-language=en-GB&q=' + encodeURIComponent(q);
        return nomFetch(url, { headers: NOM_HEADERS }).then(function (list) {
          return (Array.isArray(list) ? list : []).map(function (p) {
            var ad = p.address || {};
            var a = osmAddress(ad, p.display_name);
            var main = [a.line1, a.street].filter(Boolean).join(' ') || (p.name || String(p.display_name || '').split(', ')[0]);
            var rest = [a.town, a.postcode].filter(Boolean).join(', ');
            var id = String(p.place_id || (p.lat + ',' + p.lon));
            store[id] = { lat: Number(p.lat), lng: Number(p.lon), address: a };
            return { id: id, main: main, sub: rest, pc: a.postcode || '' };
          });
        }).catch(function () { return []; });
      },
      osmDetails: function (id) {
        var p = store[id];
        if (!p) return Promise.reject(new Error('not found'));
        return Promise.resolve({ lat: p.lat, lng: p.lng, address: p.address, placeId: id, source: 'nominatim' });
      }
    };
    return api;
  }

  /* ===== 4a. 只读地图（餐厅 Info 弹窗用：显示店的位置 + 配送范围圈） =====
     不用 Leaflet、不用任何 API Key：直接算好 OSM 瓦片编号，铺成一个「以餐厅为中心」的静态地图。
     瓦片按百分比定位，窗口大小怎么变都居中；Leaflet 脚本可用时再换成可拖动/缩放的交互地图。 */
  var infoLeaflet = null;
  // 地图矩形的宽高比（宽 / 高）：桌面 7:4，手机通过 CSS 变量 --info-ar 调成 3:2
  function infoAspect(host) {
    try {
      var v = global.getComputedStyle(host).getPropertyValue('--info-ar');
      var f = parseFloat(v);
      if (f > 1 && f < 3) return f;
      if (host.parentNode) {
        f = parseFloat(global.getComputedStyle(host.parentNode).getPropertyValue('--info-ar'));
        if (f > 1 && f < 3) return f;
      }
    } catch (e) {}
    return 1.75;
  }
  // 以 OSM 瓦片像素为单位的「世界地图」（缩放 0 时 256px 宽，南极北极约 ±85.05°）
  function llToWorld(lat, lng, z) {
    var n = 256 * Math.pow(2, z);
    var r = lat * Math.PI / 180;
    return {
      x: (lng + 180) / 360 * n,
      y: (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n
    };
  }
  // 选一个缩放级别：让最远配送半径在窄边方向上占一半的 65%
  function infoZoomFor(host, radiusKm) {
    var w = host.clientWidth || 760, h = Math.max(120, w / infoAspect(host));
    var kmPerPx0 = 40075 * Math.cos(CFG.origin.lat * Math.PI / 180) / 256;   // z=0 时每像素公里数
    var z = Math.log(kmPerPx0 * (radiusKm || 11) / (0.65 * Math.min(w, h) / 2)) / Math.LN2;
    return Math.max(10, Math.min(15, Math.round(z)));
  }
  function showStaticInfoMap(host, origin, cfg) {
    var radiusKm = cfg.maxRadiusKm || cfg.radiusKm || 11;
    var W = host.clientWidth || 760;
    var AR = infoAspect(host);
    var H = Math.max(120, W / AR);
    var Z = infoZoomFor(host, radiusKm);
    var k = llToWorld(origin.lat, origin.lng, Z);
    var n = Math.pow(2, Z);
    var DS = 1.3;                                  // 2 倍图瓦片：1 个 CSS px 对应的世界像素放大 1.3 倍（更清晰）
    var halfW = W * DS / 2, halfH = H * DS / 2;    // 视口半宽/半高（世界像素）
    var minX = Math.floor((k.x - halfW) / 256), maxX = Math.floor((k.x + halfW) / 256);
    var minY = Math.floor((k.y - halfH) / 256), maxY = Math.floor((k.y + halfH) / 256);
    var kmPx = 40075 * Math.cos(origin.lat * Math.PI / 180) / (256 * n);    // 每个 CSS px 的公里数
    var circleRadius = Math.max.apply(null,[0].concat(ZONES.filter(function(z){return !z.placeRe&&!(z.poly&&z.poly.length>=3);}).map(function(z){return z.radiusKm||0;})));
    var R = circleRadius / kmPx / DS;                       // 半径（CSS px）
    var tileWpct = 256 / (2 * halfW) * 100;        // 一张瓦片的宽度占地图宽度的 %
    var tileHpct = 256 / (2 * halfH) * 100;        // 一张瓦片的高度占地图高度的 %
    var html = '<div class="info-static-map">';
    for (var yy = minY; yy <= maxY; yy++) {
      if (yy < 0 || yy >= n) continue;
      for (var xx = minX; xx <= maxX; xx++) {
        var wx = ((xx % n) + n) % n;
        var left = 50 + (xx * 256 + 128 - k.x) / (2 * halfW) * 100;   // 瓦片中心的位置（百分比）
        var top = 50 + (yy * 256 + 128 - k.y) / (2 * halfH) * 100;
        html += '<img class="info-tile" alt="" draggable="false" src="https://tile.openstreetmap.org/' + Z + '/' + wx + '/' + yy + '.png" onerror="this.onerror=null;this.src=\'https://a.basemaps.cartocdn.com/rastertiles/voyager/' + Z + '/' + wx + '/' + yy + '.png\'" style="left:' + left.toFixed(3) + '%;top:' + top.toFixed(3) + '%;width:' + tileWpct.toFixed(3) + '%;height:' + tileHpct.toFixed(3) + '%">';
      }
    }
    // 范围圈：宽度百分比 = 2R / W；高度百分比 = 2R / H
    html += '<span class="info-ring" style="left:' + (50 - R / W * 100).toFixed(3) + '%;top:' + (50 - R / H * 100).toFixed(3) + '%;width:' + (R * 2 / W * 100).toFixed(3) + '%;height:' + (R * 2 / H * 100).toFixed(3) + '%"></span>';
    html += '<span class="info-static-pin" title="White Horse &amp; Noodle Bar"></span>';
    html += '<span class="info-static-attr">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors</span>';
    html += '<span class="info-static-badge">Our kitchen</span></div>';
    host.innerHTML = html;
    host.classList.add('dm-osm', 'info-static');
    host.style.aspectRatio = String(AR);
  }
  function showInfoMap(host, cfg) {
    if (!host) return Promise.resolve(null);
    cfg = cfg || {};
    var origin = cfg.origin || CFG.origin;
    var radiusKm = cfg.maxRadiusKm || cfg.radiusKm || 11;
    showStaticInfoMap(host, origin, cfg);
    // Leaflet 能用就换成可拖动、可缩放的交互地图（同一个中心/缩放级别）；加载失败也不影响静态地图
    // 先等这一帧把静态地图画出来（用户立即看到地图），再加载 Leaflet 换成可拖动、可缩放的交互地图
    return new Promise(function (r) { setTimeout(r, 120); }).then(loadLeaflet).then(function (L) {
      if (!host.isConnected) return host;
      host.classList.remove('info-static', 'dm-osm');
      host.removeAttribute('style');
      host.innerHTML = '';
      var zoom = infoZoomFor(host, radiusKm);
      var map = L.map(host, { center: [origin.lat, origin.lng], zoom: zoom, zoomControl: true, maxZoom: 18, minZoom: 9, scrollWheelZoom: false });
      // OSM 官方瓦片加载失败时自动改用 CARTO 的 OSM 路况图（同一个 OSM 数据）
      var osmLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
      var cartoLayer = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors &copy; CARTO' });
      var osmFail = 0, cartoOn = false;
      osmLayer.on('tileerror', function () {
        osmFail++;
        if (!cartoOn && osmFail >= 2) {
          cartoOn = true;
          try { map.removeLayer(osmLayer); } catch (e) {}
          if (!map.hasLayer(cartoLayer)) cartoLayer.addTo(map);
          try { cartoLayer.bringToBack(); } catch (e) {}
        }
      });
      addZoneLayers(L,map,origin);
      var pin = L.divIcon({
        className: 'info-pin-wrap',
        html: '<div class="info-pin"><span></span></div>',
        iconSize: [28, 40], iconAnchor: [14, 40]
      });
      L.marker([origin.lat, origin.lng], { icon: pin, keyboard: false, title: 'White Horse & Noodle Bar' }).addTo(map);
      infoLeaflet = map;
      setTimeout(function () { try { map.invalidateSize(); } catch (e) {} }, 60);
      return map;
    }).catch(function (e) { console.warn('[delivery] info map interactive layer skipped:', e && e.message); return host; });
  }
  function refreshInfoMap() { try { if (infoLeaflet) infoLeaflet.invalidateSize(); } catch (e) {} }

  /* ===== 4b. 本地邮编库 + Nominatim 的地址解析工具（不需要地图/Leaflet，随时可用） =====
     resolveManual(text, postcode, pcLoc)：手动填写「门牌 + 街道 + 邮编」时，用 Nominatim 把门牌/街道翻译成坐标；
       查不到（或者只有街道没有门牌）就退回 ONS 邮编质心（fromDb=true），地址用用户填的 + 邮编。」
     geocodeText(q)：给 openMapPickerByText 用：先用本地邮编库解析查询里的邮编，再在线查街道。 */
  function geocodeNominatim(q, opts) {
    var list0 = String(q || '').split('|').map(function (s) { return s.trim(); }).filter(Boolean);
    var keepPc = !(opts && opts.keepPc === false);
    var wantPc = keepPc ? findPostcodeIn(list0.join(' ')) : '';
    function search(text) {
      var url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=3&countrycodes=gb&accept-language=en-GB&q=' + encodeURIComponent(text);
      return nomFetch(url, { headers: NOM_HEADERS }).then(function (list) {
        return (Array.isArray(list) ? list : []).filter(function (p) { return p && p.address && String(p.address.country_code || 'gb').toLowerCase() === 'gb'; });
      }, function () { return []; });
    }
    function pickPc(list, want) {
      if (!want) return list[0] || null;
      for (var j = 0; j < list.length; j++) if (normalizePostcode((list[j].address || {}).postcode || '') === want) return list[j];
      return null;
    }
    function attempt(i) {
      if (i >= list0.length) return Promise.resolve(null);
      return search(list0[i]).then(function (list) {
        var p = pickPc(list, wantPc);
        if (p) return p;
        if (!list.length || keepPc) return attempt(i + 1);
        return list[0];
      });
    }
    return attempt(0).then(function (p) {
      if (!p) return null;
      var a = osmAddress(p.address || {}, p.display_name);
      return { lat: Number(p.lat), lng: Number(p.lon), address: a, placeId: String(p.place_id || ''), source: 'nominatim' };
    });
  }

  // Nominatim 最多等 8 秒；超时 / 被限流就先用 ONS 质心开地图（图钉拖到门口），不让用户干等
  function withTimeout(p) {
    return new Promise(function (resolve) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; resolve(null); } }, 8000);
      Promise.resolve(p).then(function (v) { if (!done) { done = true; clearTimeout(t); resolve(v); } },
        function () { if (!done) { done = true; clearTimeout(t); resolve(null); } });
    });
  }

  function resolveManual(text, pc, pcLoc) {
    var a = String(text || '').trim();
    if (!pcLoc) return Promise.resolve(null);
    return withTimeout(geocodeNominatim(a + ', ' + pc + ', UK', { keepPc: true })).then(function (r) {
      // 只有「门牌 + 街道」查到了、邮编对得上、并且离邮编质心不超过 300 米（同一个街区）才采用真正的门牌坐标；
      // 否则用 ONS 质心（更可靠：用户填的门牌 + 邮编就在图钉附近，到了地图上再微调）
      if (r && r.address && (r.address.line1 || r.address.street) && haversineKm(r.lat, r.lng, pcLoc.lat, pcLoc.lng) <= 0.3) {
        r.fromDb = false;
        return r;
      }
      return dbFallback();
    });
    function dbFallback() {
      var out = { line1: a, street: '', town: postcodeOutcode(pc), postcode: pc, country: 'GB', formatted: '', enteredHouse: a };
      out.formatted = [a, postcodeOutcode(pc), pc].join(', ');
      return { lat: pcLoc.lat, lng: pcLoc.lng, address: out, placeId: 'pc:' + pc.replace(/\s+/g, ''), source: 'postcode-db', fromDb: true };
    }
  }

  // 文字 → 坐标：查询里带邮编且本地邮编库有 → 用 ONS 质心；否则在线查
  function geocodeText(q, opts) {
    var list0 = String(q || '').split('|').map(function (s) { return s.trim(); }).filter(Boolean);
    var text = list0[0] || '';
    var pc = findPostcodeIn(text);
    var pcLoc = pc ? pcLookup(pc) : null;
    if (pcLoc && !(opts && opts.pcOnly === false)) {
      var out = { line1: '', street: '', town: postcodeOutcode(pc), postcode: pc, country: 'GB', formatted: '' };
      return Promise.resolve({ lat: pcLoc.lat, lng: pcLoc.lng, address: out, placeId: 'pc:' + pc.replace(/\s+/g, ''), source: 'postcode-db' });
    }
    return geocodeNominatim(list0.join('|'), { keepPc: !(opts && opts.keepPc === false) });
  }

  global.DeliveryMapOSM = {
    geocodeText: geocodeText,
    resolveManual: resolveManual,
    geocodeNominatim: geocodeNominatim
  };

  /* ================= 5. 统一入口：只加载一次引擎，自动选择 Google / OSM ================= */
  var loaded = null;

  function load(opts) {
    injectBaseCss();
    if (opts && typeof opts.onShapeChange === 'function') cbRef.fn = opts.onShapeChange;
    if (loaded) return Promise.resolve(loaded);
    var failed = false;
    try { failed = global.localStorage.getItem('wh_maps_google_failed') === '1'; } catch (e) {}

    function finish(kind, api) {
      loaded = { kind: kind, api: api, _setCb: function (fn) { cbRef.fn = fn; } };
      return loaded;
    }
    if (!wantGoogle() || failed) {
      return loadLeaflet().then(function (L) { return finish('osm', makeOsmApi(L)); });
    }
    return loadGoogle().then(function (gm) {
      return finish('google', makeGoogleApi(gm));
    }).catch(function (err) {
      console.warn('[delivery] Google 地图不可用，切换到 OpenStreetMap：', err && err.message);
      try { global.localStorage.removeItem('wh_maps_google_failed'); } catch (e) {}
      return loadLeaflet().then(function (L) { return finish('osm', makeOsmApi(L)); });
    });
  }

  global.DeliveryMap = {
    load: load,
    hasKey: validKey,
    isDead: isDead,
    showInfoMap: showInfoMap,
    refreshInfoMap: refreshInfoMap
  };
})(window);
