/* White Horse & Noodle Bar - ordering app */
(function () {
  'use strict';

  var D = RESTAURANT_DATA;
  var R = D.restaurant;
  var CURRENCY = D.meta.currencySymbol;
  var CATEGORIES = D.categories;
  var ZONES = D.delivery_zones || [];

  // Explicit item -> category mapping (by index). Reliable even if category/item ids
  // are stored as numbers or strings in the data.
  // Categories (by index): 0 Starters, 1 Soups, 2 Stir Fry Dishes, 3 Stir Fried Rice,
  // 4 Stir Fried Noodles, 5 Big Bowls of Noodle Soup, 6 Sides, 7 Drinks.
  var COMBO_CAT_IDS = [1274474];
  var EXTRAS_ONLY_CAT_IDS = [1274775, 1274796, 1274860];
  // [categoryIndex, categoryId, itemId] — matches the current js/menu-data.js
  var ITEM_CAT_INDEX = [
    [0, 1274586, 7145706], [0, 1274586, 7145708], [0, 1274586, 7145712], [0, 1274586, 7145746], [0, 1274586, 7145757], [0, 1274586, 7145774], [0, 1274586, 7145811], [0, 1274586, 8569627], [0, 1274586, 7145820], [0, 1274586, 7145843], [0, 1274586, 7145854], [0, 1274586, 7145857], [0, 1274586, 7145858], [0, 1274586, 7145861], [0, 1274586, 7145866], [0, 1274586, 7145878], [0, 1274586, 7145882], [0, 1274586, 7145884], [0, 1274586, 7145890], [0, 1274586, 7145905],
    [1, 1274641, 7145923], [1, 1274641, 7145928], [1, 1274641, 7145931], [1, 1274641, 7145934], [1, 1274641, 7145941], [1, 1274641, 7145944],
    [2, 1274474, 9727561], [2, 1274474, 9727609], [2, 1274474, 10109288], [2, 1274474, 9727565], [2, 1274474, 9727658], [2, 1274474, 7146389], [2, 1274474, 7146398], [2, 1274474, 7146401], [2, 1274474, 7146405], [2, 1274474, 7146410], [2, 1274474, 7146415], [2, 1274474, 7146417], [2, 1274474, 7146423], [2, 1274474, 7146426], [2, 1274474, 7146443], [2, 1274474, 7146444], [2, 1274474, 7146447], [2, 1274474, 7146506], [2, 1274474, 7146509], [2, 1274474, 7146512], [2, 1274474, 7146518], [2, 1274474, 7146532], [2, 1274474, 7146535], [2, 1274474, 7146538], [2, 1274474, 7146545], [2, 1274474, 7146659], [2, 1274474, 7146565], [2, 1274474, 11181517],
    [3, 1274775, 7146637], [3, 1274775, 7146645], [3, 1274775, 12912891], [3, 1274775, 7146662], [3, 1274775, 7146684], [3, 1274775, 7146681],
    [4, 1274796, 7146716], [4, 1274796, 7146717], [4, 1274796, 7146720], [4, 1274796, 7146724], [4, 1274796, 7146733], [4, 1274796, 7146743], [4, 1274796, 7146744], [4, 1274796, 7146748], [4, 1274796, 7146751], [4, 1274796, 7146752], [4, 1274796, 7146754],
    [5, 1274860, 7147092], [5, 1274860, 7147091], [5, 1274860, 7147082], [5, 1274860, 7147081], [5, 1274860, 7147079], [5, 1274860, 7147078], [5, 1274860, 9478567],
    [6, 1274475, 7146968], [6, 1274475, 7146970], [6, 1274475, 7146971], [6, 1274475, 7146973], [6, 1274475, 7146981], [6, 1274475, 8773717], [6, 1274475, 7146985], [6, 1274475, 7146988], [6, 1274475, 7146999], [6, 1274475, 9478560], [6, 1274475, 12912886], [6, 1274475, 23305276], [6, 1274475, 23305302],
    [7, 1274476, 23305161], [7, 1274476, 7787738], [7, 1274476, 7787760], [7, 1274476, 7787759], [7, 1274476, 7787770], [7, 1274476, 9056340]
  ];
  var BASE_OPTIONS = EXTRAS_DATA.baseOptions;
  var EXTRA_OPTIONS = EXTRAS_DATA.extras;

  var cart = loadCart();
  var sendingOrder = false, sendingBooking = false, checkingPrices = false;
  var originalPrices = {};
  CATEGORIES.forEach(function(c){c.items.forEach(function(i){originalPrices[String(i.id)]=i.price;});});
  function refreshOnlinePrices(){
    return fetch(FB_CONFIG.databaseURL.replace(/\/$/,'')+'/menuPrices.json',{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error('menu prices unavailable');return r.json();}).then(function(p){
      p=p||{}; var changed=false;
      CATEGORIES.forEach(function(c){c.items.forEach(function(i){var v=p[String(i.id)];i.price=typeof v==='number'&&v>=0.01&&v<=500?v:originalPrices[String(i.id)];});});
      cartKeys().forEach(function(k){
        var line=cart[k],it=findItem(line.id);if(!it)return;
        var sizePrice=0;if(line.size && it.sizes){var size=it.sizes.find(function(x){return x.name===line.size||x.en===line.size||x.label===line.size;});if(size)sizePrice=Number(size.price)||0;}
        var next=round2(it.price+sizePrice+(line.base?Number(line.base.price)||0:0)+(line.extras||[]).reduce(function(a,x){return a+(Number(x.price)||0);},0));
        if(next!==line.unit){line.unit=next;changed=true;}
      });
      if(changed){saveCart();refreshCartUI();updateSummary();}
      document.querySelectorAll("[data-detail]").forEach(function(btn){var item=findItem(btn.getAttribute("data-detail"));var label=btn.parentElement.querySelector(".item-price");if(item&&label)label.textContent=money(item.price);});return changed;
    });
  }

  /* ---------- helpers ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function money(n) {
    n = Number(n || 0);
    return CURRENCY + n.toFixed(2);
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function loadCart() {
    try {
      var raw = localStorage.getItem('noodlebar_cart');
      return raw ? JSON.parse(raw) : {};
    } catch (e) { return {}; }
  }

  function saveCart() {
    try { localStorage.setItem('noodlebar_cart', JSON.stringify(cart)); } catch (e) {}
  }

  function cartKeys() { return Object.keys(cart); }

  function cartCount() {
    return cartKeys().reduce(function (s, k) { return s + (cart[k].qty || 0); }, 0);
  }

  function subtotal() {
    var tot = 0;
    cartKeys().forEach(function (k) {
      var line = cart[k];
      tot += line.unit * (line.qty || 0);
    });
    return round2(tot);
  }

  function round2(n) { return Math.round(n * 100) / 100; }

  /* ---------- find item ---------- */
  function findItem(itemId) {
    for (var i = 0; i < CATEGORIES.length; i++) {
      var items = CATEGORIES[i].items;
      for (var j = 0; j < items.length; j++) {
        if (normalizeId(items[j].id) === normalizeId(itemId)) return items[j];
      }
    }
    return null;
  }

  function normalizeId(id) { return id == null ? null : Number(id); }

  // Returns the category of an item: { index, id, name } or null. Uses the explicit map first.
  function itemCategory(itemId) {
    var want = String(itemId);
    var i;
    for (i = 0; i < ITEM_CAT_INDEX.length; i++) {
      if (String(ITEM_CAT_INDEX[i][2]) === want) {
        var ci = ITEM_CAT_INDEX[i][0];
        var cat = CATEGORIES[ci];
        if (cat) return { index: ci, id: cat.id, name: cat.name };
      }
    }
    for (i = 0; i < CATEGORIES.length; i++) {
      var items = CATEGORIES[i].items || [];
      for (var j = 0; j < items.length; j++) {
        if (String(items[j].id) === want) return { index: i, id: CATEGORIES[i].id, name: CATEGORIES[i].name };
      }
    }
    return null;
  }

  function isComboItem(itemId) {
    var c = itemCategory(itemId);
    return !!c && c.index === 2; // Stir Fry Dishes
  }

  function isExtrasOnlyItem(itemId) {
    var c = itemCategory(itemId);
    return !!c && (c.index === 3 || c.index === 4); // Stir Fried Rice / Stir Fried Noodles (Chow Mien)
  }

  function isInstructionsItem(itemId) {
    // every category gets the Special Instructions box
    return !!itemCategory(itemId);
  }

  /* ---------- toast ---------- */
  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  /* ---------- render menu ---------- */
  function renderMenu() {
    var menuHtml = '';
    CATEGORIES.forEach(function (cat, ci) {
      var pic = cat.picture
        ? '<img class="category-pic" src="' + esc(cat.picture) + '" alt="" loading="lazy">'
        : '';
      var desc = cat.description ? '<p class="category-desc">' + esc(cat.description) + '</p>' : '';
      var cards = cat.items.map(function (item) {
        return itemCard(cat, item);
      }).join('');
      menuHtml +=
        '<section class="category" id="cat-' + cat.id + '" data-cat="' + ci + '">' +
        '  <div class="category-head">' + pic +
        '    <div><h2 class="category-title">' + esc(cat.name) + '</h2>' + desc + '</div>' +
        '  </div>' +
        '  <div class="items-grid">' + cards + '</div>' +
        '</section>';
    });
    $('#menuContent').innerHTML = menuHtml;

    var pills = CATEGORIES.map(function (cat, ci) {
      return '<button type="button" class="catpill" data-pill="' + ci + '">' + esc(cat.name) + '</button>';
    }).join('');
    $('#catnavList').innerHTML = pills;
  }

  function itemCard(cat, item) {
    var price = money(item.price);
    var combo = isComboItem(item.id);
    var size = item.sizes && item.sizes.length > 0;
    var extraOnly = isExtrasOnlyItem(item.id);
    var label = combo ? 'View & Customise' : (extraOnly ? 'View & Add-ons' : (size ? 'View & Choose' : 'View & Add'));
    var control = '<button type="button" class="item-add-btn" data-detail="' + item.id + '">' + label + '</button>';
    var desc = item.description ? '<p class="item-desc">' + esc(item.description) + '</p>' : '';
    var tag = combo ? '<p class="item-tag">Comes with fried rice · choose noodles / chips 配炒饭</p>' : '';
    return '' +
      '<div class="item-card">' +
      '  <div class="item-foot"><span class="item-price">' + price + '</span>' + control + '</div>' +
      '  <h3 class="item-name">' + esc(item.name) + '</h3>' +
      tag +
      desc +
      '</div>';
  }

  /* ---------- category nav + scroll spy ---------- */
  function setupNav() {
    var pills = $all('.catpill');
    var sections = $all('.category');
    function stickyOffset() {
      var header = $('#topbar'), nav = $('.catnav');
      return (header ? header.offsetHeight : 0) + (nav ? nav.offsetHeight : 0) + 12;
    }

    pills.forEach(function (pill) {
      pill.addEventListener('click', function () {
        var ci = Number(pill.getAttribute('data-pill'));
        var sec = sections[ci];
        if (sec) {
          var top = sec.getBoundingClientRect().top + window.pageYOffset - stickyOffset();
          window.scrollTo({ top: top, behavior: 'smooth' });
        }
      });
    });

    var ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        var y = window.pageYOffset + stickyOffset() + 20;
        var active = 0;
        sections.forEach(function (sec, i) {
          if (sec.offsetTop <= y) active = i;
        });
        pills.forEach(function (p, i) {
          p.classList.toggle('active', i === active);
        });
        ticking = false;
      });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- cart ops ---------- */
  function addToCart(item, opts) {
    opts = opts || {};
    var extras = opts.extras || [];
    var base = opts.base || null;
    var qty = Math.max(1, Number(opts.qty) || 1);
    var unit = round2(
      item.price
      + (opts.sizePrice || 0)
      + (base ? base.price : 0)
      + extras.reduce(function (s, e) { return s + e.price; }, 0)
    );
    var extraKey = extras.map(function (e) { return e.code; }).sort().join(',');
    var instructions = String(opts.instructions || '').trim();
    var key = String(item.id)
      + (opts.size ? '|S:' + opts.size : '')
      + (base ? '|B:' + base.id : '')
      + (extraKey ? '|E:' + extraKey : '')
      + (instructions ? '|N:' + instructions : '');

    if (!cart[key]) {
      cart[key] = {
        id: item.id,
        size: opts.size || null,
        base: base,
        extras: extras,
        instructions: instructions,
        qty: qty,
        unit: unit,
        name: item.name
      };
    } else {
      cart[key].qty += qty;
    }
    saveCart();
    refreshCartUI();
    var label = item.name
      + (opts.size ? ' (' + opts.size + ')' : '')
      + (base ? ' (' + base.en + ')' : '')
      + (extras.length ? ' +' + extras.length + ' add-on' + (extras.length > 1 ? 's' : '') : '');
    toast('Added: ' + label);
  }

  function changeQty(key, delta) {
    if (!cart[key]) return;
    cart[key].qty += delta;
    if (cart[key].qty <= 0) delete cart[key];
    saveCart();
    refreshCartUI();
  }

  function removeLine(key) {
    delete cart[key];
    saveCart();
    refreshCartUI();
  }

  function linePrice(key) {
    return round2(cart[key].unit * cart[key].qty);
  }

  /* ---------- cart UI ---------- */
  function refreshCartUI() {
    var count = cartCount();
    $('#cartCount').textContent = count;
    $('#cartFabCount').textContent = count;
    $('#cartFab').style.display = count > 0 ? 'grid' : 'none';

    var body = $('#drawerBody');
    if (count === 0) {
      body.innerHTML = '<div class="cart-empty"><p>Your basket is empty.</p><p style="font-size:13px">Browse the menu and add some dishes!</p></div>';
      $('#cartSummary').innerHTML = '<p class="delivery-note">Subtotal £0.00 — delivery fee &amp; total shown at checkout.</p>';
      return;
    }

    var rows = cartKeys().map(function (k) {
      var line = cart[k];
      var details = '';
      if (line.size) details += '<div class="cart-line-detail">' + esc(line.size) + '</div>';
      if (line.base) details += '<div class="cart-line-detail">Base: ' + esc(line.base.cn) + ' ' + esc(line.base.en) + '</div>';
      if (line.extras && line.extras.length) {
        details += line.extras.map(function (x) {
          return '<div class="cart-line-detail">+ ' + esc(x.cn) + ' ' + esc(x.en) +
            (x.price ? ' <span class="cart-line-detail-price">+' + money(x.price) + '</span>' : '') +
            '</div>';
        }).join('');
      }
      if (line.instructions) details += '<div class="cart-line-detail">Note: ' + esc(line.instructions) + '</div>';
      return '' +
        '<div class="cart-item">' +
        '  <div class="cart-item-info">' +
        '    <div class="cart-item-name">' + esc(line.name) + '</div>' +
        details +
        '    <div class="cart-item-price">' + money(line.unit) + ' each</div>' +
        '  </div>' +
        '  <div class="cart-item-controls">' +
        '    <button type="button" class="ctl-btn" data-dec="' + k + '" aria-label="Decrease">−</button>' +
        '    <span class="cart-item-amt">' + line.qty + '</span>' +
        '    <button type="button" class="ctl-btn" data-inc="' + k + '" aria-label="Increase">+</button>' +
        '    <button type="button" class="ctl-btn remove" data-del="' + k + '" aria-label="Remove">🗑</button>' +
        '  </div>' +
        '</div>';
    }).join('');

    body.innerHTML = rows;

    var sub = subtotal();
    $('#cartSummary').innerHTML =
      '<div class="sum-row"><span>Subtotal</span><span>' + money(sub) + '</span></div>' +
      '<div class="sum-row"><span>Delivery / collection</span><span>at checkout</span></div>' +
      '<div class="sum-row total"><span>Total</span><span>' + money(sub) + '</span></div>';

    $all('.ctl-btn[data-inc]', body).forEach(function (b) { b.onclick = function () { changeQty(b.getAttribute('data-inc'), 1); }; });
    $all('.ctl-btn[data-dec]', body).forEach(function (b) { b.onclick = function () { changeQty(b.getAttribute('data-dec'), -1); }; });
    $all('.ctl-btn[data-del]', body).forEach(function (b) { b.onclick = function () { removeLine(b.getAttribute('data-del')); }; });

    $('#checkoutBtn').disabled = false;
  }

  /* ---------- drawer ---------- */
  function openDrawer() {
    if (cartCount() === 0) { toast('Your basket is empty'); return; }
    $('#cartDrawer').classList.add('open');
    $('#drawerOverlay').classList.add('show');
    $('#cartDrawer').setAttribute('aria-hidden', 'false');
  }
  function closeDrawer() {
    $('#cartDrawer').classList.remove('open');
    $('#drawerOverlay').classList.remove('show');
    $('#cartDrawer').setAttribute('aria-hidden', 'true');
  }

  /* ---------- options modal ---------- */
  function openOptions(itemId) {
    var item = findItem(itemId);
    if (!item) return;
    openDetailDialog(item);
  }

  /* unified detail dialog: shows what's in the dish + qty (+ combo base/extras/sizes) */
  function openDetailDialog(item) {
    var itemId = normalizeId(item.id);
    var html = '<h2>' + esc(item.name) + '</h2>';
    if (item.description) {
      html += '<p class="item-desc dialog-desc">' + esc(item.description) + '</p>';
    }
    html += '<div class="dialog-price-line">' + money(item.price) + '</div>';

    var addOn = isComboItem(itemId) ? comboAddonHtml()
      : isExtrasOnlyItem(itemId) ? extrasOnlyAddonHtml()
      : (item.sizes && item.sizes.length ? sizeAddonHtml(item) : '');
    html += addOn;

    if (isInstructionsItem(itemId)) {
      html += '<label class="field dialog-note">' +
        '<span>Special Instructions / 特殊要求</span>' +
        '<textarea id="optNotes" rows="2" placeholder="Example: No pepper / sugar / salt please."></textarea>' +
        '</label>';
    }

    // quantity stepper
    html += '<div class="qty-row">' +
      '<span class="qty-label">Quantity</span>' +
      '<div class="qty-stepper">' +
      '<button type="button" class="ctl-btn" data-qty="-1" aria-label="Decrease">−</button>' +
      '<span class="cart-item-amt" id="qtyVal">1</span>' +
      '<button type="button" class="ctl-btn" data-qty="1" aria-label="Increase">+</button>' +
      '</div>' +
      '</div>';

    html += '<div class="option-actions">' +
      '<div class="combo-total">Total <span id="comboTotal">' + money(item.price) + '</span></div>' +
      '<button type="button" class="btn btn-primary" id="optAdd">Add to basket</button>' +
      '</div>';
    showModalHtml(html);

    var totalEl = $('#comboTotal');
    // bind listeners
    var baseRadios = $all('#modalOverlay [name="base"]');
    var extraBoxes = $all('#modalOverlay .opt-chip input');
    var sizeRadios = $all('#modalOverlay [name="opt"]');
    var qtyEl = $('#qtyVal');

    function currentQty() { return Math.max(1, Number(qtyEl.textContent) || 1); }
    function addonSum() {
      var s = 0;
      if (baseRadios.length) {
        var b = $('input[name="base"]:checked');
        if (b) s += (BASE_OPTIONS[Number(b.value)].price || 0);
      }
      if (sizeRadios.length) {
        var sz = $('input[name="opt"]:checked');
        if (sz) s += (item.sizes[Number(sz.value)].price || 0);
      }
      extraBoxes.forEach(function (cb) { if (cb.checked) s += EXTRA_OPTIONS[Number(cb.value)].price; });
      return s;
    }
    function updateTotal() {
      totalEl.textContent = money(round2((item.price + addonSum()) * currentQty()));
    }
    baseRadios.forEach(function (r) { r.onchange = updateTotal; });
    sizeRadios.forEach(function (r) { r.onchange = updateTotal; });
    extraBoxes.forEach(function (cb) { cb.onchange = updateTotal; });
    $all('#modalOverlay [data-qty]').forEach(function (b) {
      b.onclick = function () {
        var v = currentQty() + Number(b.getAttribute('data-qty'));
        qtyEl.textContent = Math.max(1, v);
        updateTotal();
      };
    });

    $('#optAdd').onclick = function () {
      var opts = { qty: currentQty() };
      if (baseRadios.length) {
        opts.base = BASE_OPTIONS[Number($('input[name="base"]:checked').value)];
      }
      if (baseRadios.length || extraBoxes.length) {
        opts.extras = extraBoxes.filter(function (cb) { return cb.checked; }).map(function (cb) {
          return EXTRA_OPTIONS[Number(cb.value)];
        });
      }
      var notesEl = $('#optNotes');
      if (notesEl) opts.instructions = notesEl.value;
      if (sizeRadios.length) {
        var sz = item.sizes[Number($('input[name="opt"]:checked').value)];
        opts.size = sz.name;
        opts.sizePrice = sz.price || 0;
      }
      addToCart(item, opts);
      closeModal();
    };
  }

  function comboAddonHtml() {
    var html = '<p class="dialog-sub">Base · 配饭/面 <small>— comes with fried rice by default</small></p>';
    html += '<div class="option-list">';
    BASE_OPTIONS.forEach(function (b, bi) {
      html +=
        '<label class="option">' +
        '  <input type="radio" name="base" value="' + bi + '"' + (b.def ? ' checked' : '') + '>' +
        '  <span>' + esc(b.en) + ' ' + esc(b.cn) + '</span>' +
        (b.price ? '<span class="option-price">+' + money(b.price) + '</span>' : '') +
        '</label>';
    });
    html += '</div>';
    html += extrasGridHtml();
    return html;
  }

  function extrasOnlyAddonHtml() {
    return extrasGridHtml();
  }

  function extrasGridHtml() {
    var html = '<p class="dialog-sub">Add-ons · 加料 <small>— optional, tick what you want</small></p>';
    html += '<div class="opt-grid">';
    EXTRA_OPTIONS.forEach(function (x, xi) {
      html +=
        '<label class="opt-chip">' +
        '  <input type="checkbox" value="' + xi + '">' +
        '  <span class="opt-chip-label">' + esc(x.en) +
        (x.price ? ' <b class="opt-chip-price">+' + money(x.price) + '</b>' : '') +
        '</span>' +
        '</label>';
    });
    html += '</div>';
    return html;
  }

  function sizeAddonHtml(item) {
    var html = '<p class="dialog-sub">Size</p>';
    html += '<div class="option-list">';
    item.sizes.forEach(function (s, si) {
      html +=
        '<label class="option">' +
        '  <input type="radio" name="opt" value="' + si + '"' + (si === 0 ? ' checked' : '') + '>' +
        '  <span>' + esc(s.name) + '</span>' +
        (s.price ? '<span class="option-price">+' + money(s.price) + '</span>' : '') +
        '</label>';
    });
    html += '</div>';
    return html;
  }

  function showModalHtml(html, extraClass) {
    var modal = $('#modalOverlay');
    modal.innerHTML = '<div class="modal' + (extraClass ? ' ' + extraClass : '') + '" role="dialog" aria-modal="true">'
      + '<button class="modal-close" data-close-modal type="button" aria-label="Close">×</button>'
      + html
      + '</div>';
    modal.classList.add('show');
    modal.scrollTop = 0;
    setTimeout(function () {
      var first = modal.querySelector('button, input');
      if (first) { try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); } }
    }, 50);
  }

  function closeModal() {
    if (sendingOrder || sendingBooking) { toast('Please wait for the server to respond.'); return; }
    $('#modalOverlay').classList.remove('show');
    document.documentElement.classList.remove('map-open');
    document.body.classList.remove('map-open');
  }

  /* ---------- checkout ---------- */
  var DM = window.Delivery;        // 配送规则引擎（js/delivery-map.js）
  var DMAP = window.DeliveryMap;   // 地图选点引擎（js/delivery-map.js）
  var MAPS_UNIT = (window.DELIVERY_UI && window.DELIVERY_UI.unit) || (DM && DM.config.unit) || 'miles';

  var orderType = 'pickup';
  // 已确认的配送地址：完整地址 + 经纬度 + 区域（下单时整个发给后台）
  var delivery = null;
  // 还没确认的表单草稿（重建结账弹窗时保留）
  var draft = { postcode: '', house: '', town: '', address: '' };
  // 地图引擎已加载完毕
  var googleAcTried = false;   // 已经给输入框绑过一次地址自动完成
  var osmAcTimer = null;
  var osmAcSeq = 0;
  var OSM_SUGGEST_KEY = 'wh_osm_ac';
  // 地图引擎（整个页面只加载一次）：{ kind: 'google'|'osm', api }
  var engine = null;
  var mapState = null;         // 当前打开的地图选点器状态


  // Fetch the member's saved details after Firebase restores the session.
  // Never replace an input the customer has already edited or a confirmed map point.
  var memberDraftUid = null;
  function clearCheckoutDraft() {
    delivery = null;
    draft = { postcode: '', house: '', address: '', town: '', manualOpen: false };
    memberDraftUid = null;
  }
  function activeMemberUid() {
    var a = window.CustomerAuth;
    return a && a.isVerified() && a.currentUser() ? a.currentUser().uid : null;
  }
  function loadSavedDetails(mode) {
    var a = window.CustomerAuth, overlay = $('#modalOverlay');
    if (!a || !a.getSavedProfile || !overlay) return;
    var form = mode === 'booking' ? $('#bookingForm') : $('#modalOverlay .checkout-modal');
    if (!form) return;
    var ids = mode === 'booking' ? ['bookName','bookPhone'] :
      ['custName','custPhone','custHouse','custTown','custPostcode','custAddress','custPostcodeManual'];
    var fields = {}, initial = {}, touched = {};
    ids.forEach(function(id){
      var el = $('#'+id); if(!el)return;
      fields[id]=el;initial[id]=el.value;
      ['input','change'].forEach(function(event){el.addEventListener(event,function(){touched[id]=true;});});
    });
    var addressIds = ['custHouse','custTown','custPostcode','custAddress','custPostcodeManual'];
    function untouched(id){return fields[id] && !touched[id] && fields[id].value===initial[id];}
    function fill(id,value){if(value && untouched(id))fields[id].value=value;}
    function stillOpen(){return overlay.classList.contains('show') && overlay.contains(form);}
    a.getSavedProfile().then(function(p){
      if(!p || activeMemberUid()!==p.uid || !stillOpen() || sendingOrder || checkingPrices || sendingBooking)return;
      if(mode==='booking'){
        // The display name may be present already; the saved profile takes precedence unless edited.
        fill('bookName',p.name);fill('bookPhone',p.phone);return;
      }
      memberDraftUid=p.uid;
      fill('custName',p.name);fill('custPhone',p.phone);
      if(delivery || mapState || addressIds.some(function(id){return fields[id] && !untouched(id);}))return;
      // Use profile fields plus a postcode embedded in the saved address, when available.
      // Do not mark this address as map-confirmed, and never infer a conflicting postcode.
      var address=String(p.address||'').trim().replace(/[\r\n]+/g,', ');
      var pc=DM.normalizePostcode(p.postcode||''), embedded=DM.findPostcodeIn(address);
      if(!DM.isValidPostcode(pc))pc=embedded;
      else if(embedded && pc!==embedded)pc='';
      if(embedded && pc===embedded){
        var escapedPc=embedded.replace(/\s+/g,'').split('').join('\\s*');
        address=address.replace(new RegExp('(?:,?\\s*)'+escapedPc+'(?:\\s*,?\\s*(?:United Kingdom|UK|GB))?\\s*$','i'),'').trim().replace(/[,\s]+$/,'');
      }
      var town=String(p.town||'').trim().slice(0,100);
      if(fields.custTown && address){
        var parts=address.split(',').map(function(x){return x.trim();}).filter(Boolean);
        // Only split an explicitly separated locality; never invent one from the postcode.
        if(!town && parts.length>1 && !/\d|\b(?:road|street|lane|avenue|close|drive|court|way|place|terrace|flat|floor)\b/i.test(parts[parts.length-1]))town=parts[parts.length-1];
        if(town && parts.length>1 && parts[parts.length-1].toLowerCase()===town.toLowerCase())address=parts.slice(0,-1).join(', ');
      }
      fill('custHouse',address);fill('custPostcode',pc);
      if(fields.custTown)fill('custTown',town);
      else {fill('custAddress',address);fill('custPostcodeManual',pc);}
      draft.house=fields.custHouse.value;draft.postcode=fields.custPostcode.value;
      if(fields.custTown)draft.town=fields.custTown.value;
      else draft.address=fields.custAddress.value;
      syncAddressUI();updateSummary();
      var hint=$('#savedDetailsNotice');
      if(hint && (p.name||p.phone||address||pc)){hint.hidden=false;hint.textContent='Saved details loaded. Please check or edit them before ordering.';}
    }).catch(function(){
      if(!stillOpen())return;
      var hint=$('#savedDetailsNotice');
      if(hint && activeMemberUid()){hint.hidden=false;hint.textContent='Saved details could not be loaded. You can enter them manually.';}
    });
  }

  function buildCheckoutModal() {
    var html =
      '<div class="checkout-content"><h2>Checkout</h2><p class="addr-hint" id="savedDetailsNotice" role="status" hidden></p>' +
      '<div class="field-row">' +
      '  <label class="field"><span>Full name *</span><input type="text" id="custName" autocomplete="name" maxlength="100" placeholder="Your name"></label>' +
      '  <label class="field"><span>Mobile number *</span><input type="tel" id="custPhone" autocomplete="tel" maxlength="30" placeholder="07xxx / +44..."></label>' +
      '</div>' +
      '<label class="field order-type"><span>Order type *</span>' +
      '  <div class="seg" id="orderTypeSeg">' +
      '    <button type="button" class="seg-btn' + (orderType === 'pickup' ? ' active' : '') + '" data-type="pickup">Collection</button>' +
      '    <button type="button" class="seg-btn' + (orderType === 'delivery' ? ' active' : '') + '" data-type="delivery">Delivery</button>' +
      '  </div>' +
      '</label>' +
      '<div id="deliveryFields"' + (orderType === 'delivery' ? '' : ' class="hidden"') + '>' +
      '  <div id="addrStart" class="addr-start">' +
      '    <div class="addr-start-head"><span class="addr-start-title">Delivery address *</span></div>' +
      '    <label class="field"><span>House number and street *</span><input id="custHouse" autocomplete="address-line1" maxlength="180" placeholder="e.g. 10 Sample Road" value="' + esc(draft.house) + '"></label>' +
      '    <label class="field"><span>Town / village *</span><input id="custTown" autocomplete="address-level2" maxlength="100" placeholder="e.g. Loughborough" value="' + esc(draft.town) + '"></label>' +
      '    <label class="field"><span>Postcode *</span><input id="custPostcode" autocomplete="postal-code" maxlength="9" placeholder="LE11 2DS" value="' + esc(draft.postcode) + '"></label>' +
      '    <label class="field"><span>Flat, entrance or parking (optional)</span><input id="custAddress" maxlength="100" value="' + esc(draft.address) + '"></label>' +
      '    <button type="button" class="btn btn-primary btn-block addr-find" id="addrFindBtn">Continue to map →</button>' +
      '    <p class="addr-hint">We start at your postcode location. Move the pin to your door, then confirm. Your typed address will be kept.</p>' +
      '  </div>' +
      '  <div id="addrResult" class="addr-result hidden"></div>' +
      '</div>' +
      '<label class="field"><span>Preferred time (optional)</span><input type="text" id="custTime" placeholder="e.g. 6:30pm, or leave blank for ASAP"></label>' +
      '<label class="field field-note"><span>Special Instructions (allergies, dietary, requests)</span><textarea id="custNotes" rows="3" placeholder="e.g. peanut / nut allergy, no MSG, no spring onion, extra chilli sauce..."></textarea></label>' +
      '<div class="checkout-summary" id="checkoutSummary"></div>' +
      '<p class="checkout-hint">No account required for food orders. Pay on collection or delivery. For enquiries call ' + esc(R.phoneDisplay) + '.</p></div>' +
      '<div class="checkout-submit"><button type="button" class="btn btn-order-confirm btn-xl" id="confirmBtn">Confirm Send Order</button>' +
      '<button type="button" class="btn btn-email btn-xl checkout-book" id="bookBtn">Book a Table</button><p class="checkout-hint booking-hint">A verified account is required for table reservations.</p></div>';
    showModalHtml(html, 'checkout-modal');
    wireCheckoutModal();
    syncAddressUI();
    updateSummary();
    loadSavedDetails('checkout');
  }

  // Keep the customer's typed address separate from the adjustable map point.
  // The bundled UK postcode database provides a centroid, not a building-level address.
  function syncAddressUI() {
    var start = $('#addrStart'), result = $('#addrResult');
    if (!start || !result) return;
    start.classList.toggle('hidden', !!delivery);
    result.classList.toggle('hidden', !delivery);
    if (!delivery) return;
    var d = delivery, z = d.zone;
    result.className = 'addr-result ' + (d.deliverable ? 'ok' : 'bad');
    result.innerHTML = '<div class="addr-result-line">' + esc(d.formatted) + '</div>' +
      '<div class="addr-result-status">' + (d.deliverable && z
        ? '<b>Delivery available</b> · ' + esc(z.name) + ' · ' + money(z.fee) + ' · Minimum ' + money(z.min)
        : '<b>Delivery unavailable at this location.</b> Please check your address or call ' + esc(R.phoneDisplay)) + '</div>' +
      '<p class="addr-hint">' + (d.verified ? 'Map location confirmed.' : 'Approximate postcode location — no exact pin confirmed.') + '</p>' +
      '<div class="addr-result-actions"><button type="button" class="link-btn" id="addrChangeBtn">Edit address</button><button type="button" class="link-btn" id="addrMapBtn">Adjust map pin</button></div>';
    $('#addrChangeBtn').onclick = function () {
      delivery = null; syncAddressUI(); updateSummary(); $('#custHouse').focus();
    };
    $('#addrMapBtn').onclick = function () { openMapPicker(d, { lat: d.lat, lng: d.lng }); };
  }

  function startFind() {
    var house = $('#custHouse').value.trim(), town = $('#custTown').value.trim(),
      pc = DM.normalizePostcode($('#custPostcode').value), extra = $('#custAddress').value.trim();
    if (!house || !town || !DM.isValidPostcode(pc)) {
      toast('Enter your house number, street, town and valid UK postcode.'); return;
    }
    if (!DM.postcodeAllowed(pc)) { toast('This postcode is outside our delivery area. Please call ' + R.phoneDisplay); return; }
    var loc = DM.postcodeLoc(pc);
    if (!loc || !loc.live || !Number.isFinite(loc.lat) || !Number.isFinite(loc.lng)) {
      toast('Postcode not found in our address database. Please check it or call ' + R.phoneDisplay); return;
    }
    draft = { house: house, town: town, postcode: pc, address: extra };
    $('#custPostcode').value = pc;
    var address = { line1: house, street: '', town: town, postcode: pc, extra: extra,
      formatted: [house, town, pc, extra].filter(Boolean).join(', '), centroid: {lat:loc.lat,lng:loc.lng} };
    openMapPicker(address, address.centroid);
  }

  function getMapEngine() {
    if (!engine) engine = DMAP.load({onShapeChange:function(pick){
      var st = mapState;
      if (!st || !st.ready || st.closed) return;
      if (!Number.isFinite(pick.lat) || !Number.isFinite(pick.lng)) return;
      st.pick = {lat:pick.lat,lng:pick.lng};
      renderMapQuote(st);
    }}).catch(function(e){engine=null;throw e;});
    return engine;
  }
  function quoteLocation(address,pick){
    return DM.evaluateAddress(address,pick);
  }
  function renderMapQuote(st) {
    if (mapState !== st) return;
    var q = quoteLocation(st.address,st.pick), z = q.zone, e = $('#mapZone');
    e.className = 'map-zone ' + (q.deliverable ? 'ok' : 'out');
    e.textContent = q.deliverable && z
      ? z.name + ' · Delivery ' + money(z.fee) + ' · Minimum ' + money(z.min)
      : q.reason === 'pin-mismatch' ? 'Pin is too far from your postcode. Move it back near the address or edit your postcode.'
      : 'This location is outside our current delivery zones. Please call ' + R.phoneDisplay + '.';
    $('#mapZoneNote').textContent = q.deliverable && z && subtotal() < z.min
      ? 'Add ' + money(round2(z.min - subtotal())) + ' to meet the minimum order.' : '';
    $('#mapConfirm').disabled = !st.ready || !q.deliverable;
  }
  function openMapPicker(address, pick) {
    closeMapModal();
    var shell = document.getElementById('mapModal');
    if (!shell) { shell=document.createElement('div');shell.id='mapModal';shell.className='modal-overlay map-overlay';document.body.appendChild(shell); }
    shell.innerHTML = '<div class="modal map-modal" role="dialog" aria-modal="true" aria-label="Delivery location">' +
      '<div class="map-head"><div><h2>Set your delivery point</h2><p class="map-sub">Move the marker to your entrance or tap the map to adjust it.</p></div><button type="button" class="modal-close map-close" id="mapClose" aria-label="Close">×</button></div>' +
      '<div class="map-wrap"><div class="map-canvas" id="dmMap"><div class="dm-loading">Loading map…</div></div></div>' +
      '<div class="map-foot"><div class="map-addr"><div class="map-addr-main">' + esc(address.formatted) + '</div><div class="map-addr-sub">Starting point is approximate: UK postcode centre.</div></div>' +
      '<div id="mapZone" class="map-zone loading" role="status"></div><div class="map-zone-note" id="mapZoneNote"></div>' +
      '<div class="map-actions"><button type="button" class="btn btn-ghost" id="mapBack">Back</button><button type="button" class="btn btn-primary btn-lg" id="mapConfirm" disabled>Confirm location</button></div>' +
      '<button type="button" class="link-btn" id="mapSkip">Use typed address without an exact pin</button></div></div>';
    shell.classList.add('show');shell.scrollTop=0;document.documentElement.classList.add('map-open');document.body.classList.add('map-open');
    var st={address:address,pick:{lat:pick.lat,lng:pick.lng},ready:false,closed:false};mapState=st;
    $('#mapClose').onclick=closeMapModal;$('#mapBack').onclick=closeMapModal;
    shell.onmousedown=function(e){if(e.target===shell)closeMapModal();};
    $('#mapConfirm').onclick=function(){finishMap(st,false);};
    $('#mapSkip').onclick=function(){finishMap(st,true);};
    renderMapQuote(st);
    getMapEngine().then(function(res){
      if(mapState!==st||st.closed)return;
      res.api.attach($('#dmMap'));res.api.show(st.pick,17);st.ready=true;renderMapQuote(st);
    }).catch(function(){
      if(mapState!==st||st.closed)return;
      $('#dmMap').textContent='Map unavailable. You can use the typed address and estimated postcode position, or return and try again.';
      renderMapQuote(st);
    });
  }
  function closeMapModal(){
    if(mapState)mapState.closed=true;
    mapState=null;var shell=document.getElementById('mapModal');
    if(shell)shell.classList.remove('show');
    document.documentElement.classList.remove('map-open');document.body.classList.remove('map-open');
  }
  function finishMap(st,skip){
    if(mapState!==st||st.closed||(!skip&&!st.ready))return;
    var a=st.address,point=skip?a.centroid:st.pick,q=quoteLocation(a,point);
    if(!q.deliverable){toast('Delivery cannot be confirmed for this address. Please call '+R.phoneDisplay+'.');return;}
    delivery=Object.assign({},a,{lat:Math.round(point.lat*1e6)/1e6,lng:Math.round(point.lng*1e6)/1e6,
      text:a.formatted,zone:q.zone,deliverable:true,distanceKm:q.distanceKm,verified:!skip,
      manualFallback:skip,source:skip?'postcode-db':'map',placeId:''});
    closeMapModal();syncAddressUI();updateSummary();
    var checkout = $('#modalOverlay .checkout-content'); if (checkout) checkout.scrollTop = 0;
    toast(skip?'Address saved using postcode location.':'Delivery location confirmed.');
  }

  /* ---------- 结账表单 ---------- */
  function wireCheckoutModal() {
    var segBtns = $all('#orderTypeSeg .seg-btn');
    segBtns.forEach(function (b) {
      b.onclick = function () {
        var prevType = orderType;
        orderType = b.getAttribute('data-type');
        segBtns.forEach(function (x) { x.classList.toggle('active', x === b); });
        $('#deliveryFields').classList.toggle('hidden', orderType !== 'delivery');
        // 切到 Delivery 时：如果首页已经填过一个跟现在不同的邮编，旧地址不再适用，重新确认一次
        if (orderType === 'delivery' && prevType !== 'delivery' && delivery) {
          var pcNow = DM.normalizePostcode($('#custPostcode') && $('#custPostcode').value || '');
          var pcOld = DM.normalizePostcode(delivery.postcode || '');
          if (pcNow && pcOld && pcNow !== pcOld) { delivery = null; }
        }
        if (orderType === 'delivery') syncAddressUI();
        updateSummary();
      };
    });

    $('#addrFindBtn').onclick=startFind;
    ['custHouse','custTown','custPostcode','custAddress'].forEach(function(id){
      $('#'+id).addEventListener('input',function(){
        draft.house=$('#custHouse').value;draft.town=$('#custTown').value;
        draft.postcode=$('#custPostcode').value;draft.address=$('#custAddress').value;
      });
    });

    $('#confirmBtn').onclick = submitOrder;
    $('#bookBtn').onclick = openBooking;

    function submitOrder() {
      if (sendingOrder || checkingPrices || !cartCount()) return;
      checkingPrices=true;
      refreshOnlinePrices().then(function(changed){checkingPrices=false;if(changed){toast('Prices updated. Please review your total and confirm again.');return;}submitCheckedOrder();}).catch(function(){checkingPrices=false;toast('Unable to check current prices. Please try again or call '+R.phoneDisplay+'.');});
    }
    function submitCheckedOrder(){
      if(sendingOrder||!cartCount())return;
      // Guest checkout is allowed. Authentication is acquired silently on submission.
      var name = ($('#custName').value || '').trim();
      var phone = ($('#custPhone').value || '').trim();
      var time = ($('#custTime').value || '').trim();
      var notes = ($('#custNotes').value || '').trim();
      var address = orderType === 'delivery' ? (delivery ? (delivery.formatted || delivery.text) : '') : '';

      var ok = true;
      if (!name || name.length > 100) { markInvalid('#custName', true); ok = false; } else markInvalid('#custName', false);
      if (!phone || phone.length > 30 || phone.replace(/[^0-9]/g,'').length < 7) { markInvalid('#custPhone', true); ok = false; } else markInvalid('#custPhone', false);
      if (!ok) { toast('Please enter a valid name and phone number'); return; }
      if(notes.length>1000 || time.length>100 || address.length>500){toast('Please shorten your notes, time or address.');return;}

      if (orderType === 'delivery') {
        if (!delivery) {
          var pcVal = $('#custPostcode') && $('#custPostcode').value.trim();
          toast(pcVal ? 'Tap "Continue to map" and confirm your delivery location first' : 'Please enter your complete delivery address');
          var el = $('#custPostcode'); if (el) el.focus();
          return;
        }
        if (!delivery.deliverable) {
          toast('Sorry — this address is outside our delivery area. Please switch to Collection or call ' + R.phoneDisplay + '.');
          return;
        }
        if (delivery.zone && subtotal() < delivery.zone.min) {
          toast('Minimum order for ' + delivery.zone.name + ' delivery is ' + money(delivery.zone.min) + ' — please add ' + money(round2(delivery.zone.min - subtotal())) + ' more');
          return;
        }
      }

      if(cartKeys().length>100 || cartKeys().some(function(k){return cart[k].qty>99;})){toast('For large orders please call '+R.phoneDisplay+'.');return;}
      var fee = deliveryFee();
      var ref = orderRef();

      var payload = {
        ref: ref,
        customerUid: '',
        customerEmail: '',
        ts: Date.now(),
        tsISO: new Date().toISOString(),
        type: orderType,
        items: cartKeys().map(function (k) {
          var line = cart[k];
          return {
            name: line.name,
            itemId: String(line.id),
            size: line.size || null,
            base: line.base,
            extras: line.extras || [],
            instructions: line.instructions || '',
            qty: line.qty,
            unit: line.unit,
            total: linePrice(k)
          };
        }),
        subtotal: subtotal(),
        fee: fee,
        total: round2(subtotal() + fee),
        customer: {
          name: name, phone: phone, address: address, time: time, notes: notes,
          delivery: orderType === 'delivery' && delivery ? {
            address: address,
            line1: delivery.line1 || '',
            street: delivery.street || '',
            town: delivery.town || '',
            postcode: delivery.postcode || '',
            lat: delivery.lat, lng: delivery.lng,
            zone: delivery.zone ? { id: delivery.zone.id || '', name: delivery.zone.name, fee: delivery.zone.fee, min: delivery.zone.min } : null,
            distanceKm: delivery.distanceKm,
            source: delivery.source || 'map',
            placeId: delivery.placeId || '',
            verified: delivery.verified === true
          } : null
        },
        status: 'new'
      };
      var btn = $('#confirmBtn'), book = $('#bookBtn');
      sendingOrder = true;
      btn.disabled = true; book.disabled = true; btn.textContent = 'Sending order…';
      submitToCloud(payload).then(function(){
        sendingOrder = false;
        cart = {}; saveCart(); refreshCartUI(); closeDrawer();
        showModalHtml('<h2>Order received</h2><p>Order reference: <strong>#'+esc(ref)+'</strong></p><p>Your order has been saved. Please wait for restaurant confirmation. Pay on collection or delivery.</p><p>For enquiries call <a href="tel:'+esc(R.phoneTel)+'">'+esc(R.phoneDisplay)+'</a>.</p><button class="btn btn-primary btn-block" type="button" data-close-modal>Done</button>');
      }).catch(function(err){
        sendingOrder = false;
        btn.disabled = false; book.disabled = false; btn.textContent = 'Confirm Send Order';
        toast('Unable to submit order. Please check your connection or call '+R.phoneDisplay+' before retrying.');
        console.warn('cloud order failed',err);
      });
    }
  }

  function markInvalid(sel, invalid) {
    var el = $(sel);
    if (el && el.closest('.field')) el.closest('.field').classList.toggle('invalid', invalid);
  }

  function deliveryFee() {
    if (orderType !== 'delivery') return 0;
    if (!delivery || !delivery.deliverable) return 0;
    return delivery.zone ? Number(delivery.zone.fee || 0) : 0;
  }

  function minShortfall() {
    if (orderType !== 'delivery' || !delivery || !delivery.deliverable || !delivery.zone) return 0;
    return Math.max(0, round2(delivery.zone.min - subtotal()));
  }

  function updateSummary() {
    var el = $('#checkoutSummary');
    if (!el) return;
    var sub = subtotal();
    var fee = deliveryFee();
    var total = round2(sub + fee);
    var html =
      '<div class="sum-row"><span>Subtotal</span><span>' + money(sub) + '</span></div>' +
      (orderType === 'delivery'
        ? '<div class="sum-row"><span>Delivery fee' + (delivery && delivery.zone ? ' · ' + esc(delivery.zone.name) : '') + '</span><span>' + (delivery && delivery.deliverable && delivery.zone ? money(fee) : '—') + '</span></div>'
        : '') +
      '<div class="sum-row total"><span>Total</span><span>' + money(total) + '</span></div>';
    if (orderType === 'delivery') {
      if (!delivery) html += '<div class="sum-note">Enter your full address and confirm your location to see the delivery fee.</div>';
      else if (!delivery.deliverable) html += '<div class="sum-note bad">Outside our delivery area — please choose <b>Collection</b> or call ' + esc(R.phoneDisplay) + '. You cannot place a delivery order to this address.</div>';
      else if (minShortfall() > 0) html += '<div class="sum-note bad">Minimum order for ' + esc(delivery.zone.name) + ' delivery is ' + money(delivery.zone.min) + ' — add ' + money(minShortfall()) + ' more.</div>';
      else if (delivery.manualFallback) html += '<div class="sum-note warn">Approximate postcode location — delivery fee is calculated from the postcode.</div>';
      else html += '<div class="sum-note ok">✓ Delivery to ' + esc(delivery.zone ? delivery.zone.name : 'your area') + ' · pin confirmed on map.</div>';
    }
    el.innerHTML = html;
  }

  function orderRef() {
    var t = Date.now().toString(36).toUpperCase().slice(-5);
    return t;
  }

  /* ---------- table reservations ---------- */
  function londonNow() {
    var parts = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());
    var v = {}; parts.forEach(function(p){v[p.type]=p.value;});
    return {date:v.year+'-'+v.month+'-'+v.day,time:v.hour+':'+v.minute};
  }
  function openBooking() {
    if(sendingBooking || sendingOrder) return;
    if(!window.CustomerAuth || !window.CustomerAuth.requireVerified()) return;
    var customer = window.CustomerAuth.currentUser();
    showModalHtml('<h2>Book a Table</h2><p>Request a table; your booking is not confirmed until the restaurant accepts it.</p>'+
      '<form id="bookingForm"><label class="field"><span>Full name *</span><input id="bookName" required maxlength="100" autocomplete="name" value="'+esc(customer.displayName||'')+'"></label>'+
      '<label class="field"><span>Phone *</span><input id="bookPhone" required type="tel" maxlength="30" autocomplete="tel"></label>'+
      '<div class="field-row"><label class="field"><span>Date *</span><input id="bookDate" type="date" required min="'+londonNow().date+'"></label>'+
      '<label class="field"><span>Time (UK) *</span><input id="bookTime" type="time" required></label></div>'+
      '<label class="field"><span>Number of guests *</span><input id="bookParty" type="number" min="1" max="99" step="1" required value="2"></label>'+
      '<label class="field"><span>Special requests (optional)</span><textarea id="bookNotes" rows="3" maxlength="1000"></textarea></label>'+
      '<p class="checkout-hint">Confirmation will appear in My Account → My Bookings. No online payment.</p>'+
      '<p id="bookingMessage" class="booking-message" role="status"></p><button class="btn btn-order-confirm btn-xl" type="submit" id="sendBooking">Request Booking</button></form>');
    loadSavedDetails('booking');
    $('#bookingForm').onsubmit = function(e) {
      e.preventDefault();
      if(sendingBooking || !window.CustomerAuth.requireVerified()) return;
      var u=window.CustomerAuth.currentUser(), name=$('#bookName').value.trim(), phone=$('#bookPhone').value.trim(), date=$('#bookDate').value, time=$('#bookTime').value, party=Number($('#bookParty').value), notes=$('#bookNotes').value.trim();
      var msg=$('#bookingMessage'), now=londonNow(), btn=$('#sendBooking');
      if(!name || !phone || !date || !time || !Number.isInteger(party) || party<1 || party>99 || date+'T'+time<=now.date+'T'+now.time) {
        msg.className='booking-message error';msg.textContent='Please enter valid details and a future date and time.';return;
      }
      var ref='B-'+orderRef()+'-'+Math.random().toString(36).slice(2,6).toUpperCase();
      var payload={ref:ref,customerUid:u.uid,customerEmail:u.email,name:name,phone:phone,date:date,time:time,partySize:party,notes:notes,ts:Date.now(),status:'pending'};
      sendingBooking=true;btn.disabled=true;msg.className='booking-message';msg.textContent='Sending booking request…';
      u.getIdToken(true).then(function(){return firebase.database().ref('reservations').push(payload);}).then(function(){
        sendingBooking=false;
        showModalHtml('<h2>Booking requested</h2><p>Reference: <strong>'+esc(ref)+'</strong></p><p>'+esc(date)+' at '+esc(time)+' (UK time) · '+party+' guests</p><p class="booking-status pending">Awaiting restaurant confirmation</p><p>Check My Bookings for the restaurant’s response. Your basket has not changed.</p><button type="button" class="btn btn-primary btn-block" id="viewBookings">My Bookings</button>');
        $('#viewBookings').onclick=function(){closeModal();window.CustomerAuth.openBookings();};
      }).catch(function(err){sendingBooking=false;btn.disabled=false;msg.className='booking-message error';msg.textContent='Could not save booking. Please check your connection or call '+R.phoneDisplay+'.';console.warn('booking failed',err);});
    };
  }

  /* ---------- cloud orders (Firebase) ---------- */
  function submitToCloud(payload) {
    if (!window.FB_CONFIG || !FB_CONFIG.apiKey || !FB_CONFIG.databaseURL || !window.firebase || !window.CustomerAuth) return Promise.reject(new Error('Firebase unavailable'));
    return window.CustomerAuth.orderIdentity().then(function(current){
      return current.getIdTokenResult(true).then(function(token){
        if(!firebase.auth().currentUser || firebase.auth().currentUser.uid!==current.uid)throw new Error('Account changed; please retry');
        payload.customerUid=current.uid;
        payload.customerEmail=token.signInProvider==='password' ? (current.email||'') : '';
        payload.customerType=token.signInProvider==='password'&&token.claims.email_verified===true?'member':'guest';
        payload.ts=firebase.database.ServerValue.TIMESTAMP;
        return firebase.database().ref('orders').push(payload);
      });
    });
  }

  /* ---------- Restaurant info modal (Info button next to Basket) ---------- */
  var infoMapDone = false;
  function infoHoursRows() {
    // 把 opening_hours（每天）合并成「同一时段的日子放在一起」：Tuesday – Sunday 12:00 - 14:30 这样
    var rows = D.opening_hours || [];
    var groups = [];
    function sigOf(r) { return r.sessions && r.sessions.length ? r.sessions.join('|') : 'closed'; }
    rows.forEach(function (r) {
      var sig = sigOf(r);
      var last = groups[groups.length - 1];
      if (last && last.sig === sig) last.days.push(r.day);
      else groups.push({ sig: sig, days: [r.day], sessions: r.sessions || [], note: r.note || '' });
    });
    return groups.map(function (g) {
      return {
        days: g.days.length > 1 ? g.days[0] + ' – ' + g.days[g.days.length - 1] : g.days[0],
        sessions: g.sessions.length ? g.sessions : [g.note || 'Closed']
      };
    });
  }
  function infoSection(icon, title, bodyHtml) {
    return '<section class="info-sec"><h3><span class="info-ico" aria-hidden="true">' + icon + '</span>' + esc(title) + '</h3>' + bodyHtml + '</section>';
  }
  var infoBodyBuilt = false;
  function renderInfoBody() {
    if (infoBodyBuilt) return;
    var host = $('#infoBody');
    if (!host) return;
    var dm = window.Delivery;
    var cfg = (dm && dm.config) || D.delivery_config || {};
    var unit = MAPS_UNIT || 'miles';
    // 配送费：按最低消费从低到高排，再把费用从低到高排（和 FoodBooking 的列表顺序一致）
    var zones = (ZONES || []).slice().sort(function (a, b) {
      return (Number(a.min) || 0) - (Number(b.min) || 0) || (Number(a.fee) || 0) - (Number(b.fee) || 0);
    });
    var colors = ['#c03fd6', '#8f3fb0', '#4bb3e6', '#f0a229', '#3fb894', '#f26a3d', '#55d6c2', '#ecd23d', '#59c8f0', '#63e8ee'];
    var feeRows = zones.map(function (z, i) {
      var max = dm && dm.fmtDist ? dm.fmtDist(z.radiusKm, unit) : '';
      // 村 镇 区 域：取 place 正则里各候选（| 分隔）里第一条能读懂的（去掉正则符号，如「Burton on the Wolds」）
      var place = '';
      if (z.place && typeof z.place === 'string') {
        // 直接拿正则里的第一条候选（| 之前），去掉转义符和「(可选)」分组，例：burton\s+on\s+(the\s+)?wolds → Burton on Wolds
        // 没有固定名字的区域（去掉分组后还带 ? 之类）就显示距离范围
        // 全部用字符分类拼出来，避免正则 / JS 字符串的层层转义打架
        // 例：burton\s+on\s+(the\s+)?wolds → 去掉 \、把 + 当空格、跳过 ( … )? 分组、把 "xs " 还原成 "x " → "burton on wolds"
        // 只用 indexOf / slice 做字符串处理，不写带反斜杠的正则
        var BS = String.fromCharCode(92);
        var raw = String(z.place).split('|')[0].split(BS).join('').split('+').join(' ');
        var first = '';
        var pos = 0;
        while (pos < raw.length) {
          var ch = raw.charAt(pos);
          if (ch === '(') {                       // 跳过整个 ( … ) 和后面的 ?
            var end = raw.indexOf(')', pos);
            if (end < 0) { first += raw.slice(pos); break; }
            pos = end + 1 + (raw.charAt(end + 1) === '?' ? 1 : 0);
            continue;
          }
          first += ch;
          pos++;
        }
        // 把 "burtons " 还原成 "burton "（这是正则里 \s 的转义残留）
        var res = '';
        for (var wi = 0; wi < first.length; wi++) {
          var cc = first.charAt(wi);
          if (cc === 's' && wi > 0 && first.charAt(wi + 1) === ' ' &&
              first.charAt(wi - 1) >= 'a' && first.charAt(wi - 1) <= 'z') continue;
          res += cc;
        }
        first = res.split(' ').filter(function (t) { return t !== ''; }).join(' ');
        if (first && first.indexOf('?') < 0 && first.indexOf('[') < 0 && first.indexOf(']') < 0) {
          place = first.charAt(0).toUpperCase() + first.slice(1);
        }
      }
      return '<li><span class="fee-dot" style="background:' + colors[i % colors.length] + '"></span>' +
        '<span class="fee-main">Min – ' + money(z.min || 0) + ', Fee – ' + money(z.fee || 0) + '</span>' +
        (place ? '<span class="fee-tag">' + esc(place) + '</span>' : (max ? '<span class="fee-tag">' + esc(max) + '</span>' : '')) + '</li>';
    }).join('');
    var hoursRows = infoHoursRows().map(function (g) {
      return '<li><span class="hr-days">' + esc(g.days) + '</span><span class="hr-times">' + g.sessions.map(esc).join('<br>') + '</span></li>';
    }).join('');
    var mapsDir = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(R.name + ', ' + R.address);
    host.innerHTML =
      '<div class="info-cols">' +
      infoSection('🚚', 'Delivery fees', '<ul class="info-list fee-list">' + feeRows + '</ul>') +
      infoSection('🕐', 'Opening Hours', '<ul class="info-list hours-info">' + hoursRows + '</ul>' + (D.note ? '<p class="info-fine">' + esc(D.note) + '</p>' : '')) +
      infoSection('🛵', 'Delivery', '<p>Same as opening hours · straight-line distance from our kitchen. We deliver to ' + esc((cfg.allowedOutcodes || []).join(', ').toUpperCase()) + ' postcodes.</p>') +
      infoSection('🛍', 'Pickup', '<p>Same as opening hours · collect from 32 Bedford Street, Loughborough, LE11 2DS.</p>') +
      infoSection('💳', 'Payment Method', '<ul class="info-list plain"><li>Cash (Pickup, Delivery)</li><li>Card at pickup counter (Pickup)</li></ul>') +
      infoSection('🌐', 'Languages', '<p>English · 中文</p>') +
      infoSection('📍', 'Address', '<p>' + esc(R.address) + '</p><p class="info-links"><a href="' + mapsDir + '" target="_blank" rel="noopener">Open in Google Maps / Get directions →</a></p>') +
      infoSection('📞', 'Phone', '<p><a href="tel:' + esc(R.phoneTel) + '">' + esc(R.phoneDisplay) + '</a></p>' +
        '<p class="info-links"><a href="mailto:' + esc(R.email) + '">' + esc(R.email) + '</a></p>') +
      '</div>';
    var md = $('#infoMaxDist');
    if (md) md.textContent = (dm && dm.fmtDist) ? dm.fmtDist(cfg.maxRadiusKm || 0, unit) : '';
    infoBodyBuilt = true;
  }
  function showInfoMap() {
    var stage = $('#infoStage');
    if (!stage || infoMapDone) return;
    var dm = window.Delivery;
    var cfg = (dm && dm.config) || D.delivery_config || {};
    var origin = cfg.origin || { lat: 52.7663, lng: -1.2062 };
    infoMapDone = true;
    if (!DMAP || !DMAP.showInfoMap) { stage.innerHTML = '<div class="dm-fallback"><b>Map unavailable</b></div>'; return; }
    // stage 里放一个不带 id 的容器：先同步生成静态 OSM 瓦片（不依赖 Leaflet / API Key），
    // Leaflet 加载完后再在同一容器里换成可拖动/缩放的交互地图。容器任何时候都只创建一次地图，不会乱序。
    stage.innerHTML = '<div class="info-map"></div>';
    DMAP.showInfoMap(stage.firstChild, { origin: origin, maxRadiusKm: cfg.maxRadiusKm || 11 });
  }
  function openInfo() {
    var ov = $('#infoOverlay');
    if (!ov) return;
    try { renderInfoBody(); } catch (e) { console.warn('[info] render failed', e); }
    ov.classList.add('show');
    ov.scrollTop = 0;
    ov.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('map-open');
    document.body.classList.add('map-open');
    infoMapDone = false;
    showInfoMap();
  }
  function closeInfo() {
    var ov = $('#infoOverlay');
    if (!ov) return;
    ov.classList.remove('show');
    ov.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('map-open');
    document.body.classList.remove('map-open');
  }

  /* ---------- footer hours ---------- */
  function renderFooter() {
    var list = $('#hoursList');
    list.innerHTML = D.opening_hours.map(function (row) {
      var sess = row.sessions.length
        ? row.sessions.join(' & ')
        : (row.note || 'Closed');
      return '<li class="' + (row.sessions.length ? '' : 'closed') + '"><span>' + esc(row.day) + '</span><span>' + esc(sess) + '</span></li>';
    }).join('');
    $('#hoursNote').textContent = (D.note || '') + ' · Closed Mondays.';
    $('#year').textContent = new Date().getFullYear();
  }

  /* ---------- events ---------- */
  function bindEvents() {
    window.addEventListener('customer-account-changed',function(){
      if(sendingOrder || sendingBooking)return;
      if(mapState)closeMapModal();
      var overlay=$('#modalOverlay');
      if(overlay && (overlay.querySelector('.checkout-modal') || overlay.querySelector('#bookingForm'))){
        closeModal();overlay.innerHTML='';
      }
      clearCheckoutDraft();
    });
    $('#cartBtn').onclick = openDrawer;
    $('#cartFab').onclick = openDrawer;
    $('#drawerClose').onclick = closeDrawer;
    $('#drawerOverlay').onclick = closeDrawer;
    $('#checkoutBtn').onclick = openCheckout;
    $('#infoBtn').onclick = openInfo;
    $('#infoClose').onclick = closeInfo;
    $('#infoOverlay').onclick = function (e) { if (e.target === $('#infoOverlay')) closeInfo(); };
    $('#modalOverlay').onclick = function (e) {
      if (e.target === $('#modalOverlay') || e.target.getAttribute('data-close-modal') !== null) closeModal();
    };
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { if(mapState){closeMapModal();return;} closeModal(); closeDrawer(); closeInfo(); }
    });

    $('#heroBook').onclick = openBooking;
    $('#footBook').onclick = function(e){e.preventDefault();openBooking();};

    $('#menuContent').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-detail]');
      if (btn) { openOptions(btn.getAttribute('data-detail')); return; }
    });
  }

  function openCheckout() {
    if (cartCount() === 0) { toast('Your basket is empty'); return; }
    closeDrawer();
    if(memberDraftUid || activeMemberUid())clearCheckoutDraft();
    memberDraftUid=activeMemberUid();
    buildCheckoutModal();
  }

  /* ---------- init ---------- */
  function init() {
    renderMenu();
    renderFooter();
    setupNav();
    bindEvents();
    refreshCartUI();
    refreshOnlinePrices().catch(function(){toast("Current menu prices could not be checked.");});
  }

  document.addEventListener('DOMContentLoaded', init);
})();
