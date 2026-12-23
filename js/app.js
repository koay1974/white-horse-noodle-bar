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
  var DMOM = window.DeliveryMapOSM || null;   // OpenStreetMap 引擎（本地邮编库 + Nominatim 的解析工具，可选）
  var MAPS_CFG = window.MAPS_CONFIG || {};
  var MAPS_UNIT = (window.DELIVERY_UI && window.DELIVERY_UI.unit) || (DM && DM.config.unit) || 'miles';

  var orderType = 'pickup';
  // 已确认的配送地址：完整地址 + 经纬度 + 区域（下单时整个发给后台）
  var delivery = null;
  // 还没确认的表单草稿（重建结账弹窗时保留）
  var draft = { postcode: '', house: '', address: '', manualOpen: false };
  // 地址自动完成的状态
  var placesKey = '';
  var googleAcReady = false;   // 地图引擎已加载完毕
  var googleAcTried = false;   // 已经给输入框绑过一次地址自动完成
  var osmAcTimer = null;
  var osmAcSeq = 0;
  var OSM_SUGGEST_KEY = 'wh_osm_ac';
  // 地图引擎（整个页面只加载一次）：{ kind: 'google'|'osm', api }
  var engine = null;
  var mapState = null;         // 当前打开的地图选点器状态

  function feeMoney(n) { return Number(n || 0) > 0 ? money(n) : 'Free'; }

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
      '    <div class="addr-start-head"><span class="addr-start-title">Delivery address *</span><span class="addr-step">Step 1 · Postcode &amp; house number</span></div>' +
      '    <div class="addr-row">' +
      '      <input type="text" id="custPostcode" autocomplete="postal-code" placeholder="Postcode * e.g. LE11 2DS" value="' + esc(draft.postcode) + '">' +
      '      <input type="text" id="custHouse" autocomplete="address-line1" placeholder="House number and street *" value="' + esc(draft.house) + '">' +
      '    </div>' +
      '    <button type="button" class="btn btn-primary btn-block addr-find" id="addrFindBtn">Find my address →</button>' +
      '    <p class="addr-hint">Type your postcode, pick a suggestion or tap <b>Find</b>. On the next screen drag the map to put the red pin on your door — we use it to check you are inside our delivery area and to work out the delivery fee.</p>' +
      '    <button type="button" class="link-btn" id="manualToggle">Address not recognised? Enter it manually</button>' +
      '  </div>' +
      '  <div id="addrManual" class="addr-manual hidden">' +
      '    <label class="field"><span>House no. and street *</span><input type="text" id="custAddress" placeholder="House no. &amp; street" value="' + esc(draft.address) + '"></label>' +
      '    <label class="field"><span>Postcode *</span><input type="text" id="custPostcodeManual" placeholder="e.g. LE11 2DS" value="' + esc(draft.postcode) + '"></label>' +
      '    <button type="button" class="btn btn-ghost btn-block" id="manualFindBtn">Find on map</button>' +
      '    <button type="button" class="link-btn" id="manualBack">← I\'ll search by postcode instead</button>' +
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

  // 根据当前状态（已确认 / 手动填写 / 输入邮编）显示对应的地址区块
  function syncAddressUI() {
    var d = delivery;
    var start = $('#addrStart');
    var manual = $('#addrManual');
    var result = $('#addrResult');
    if (!start) return;
    start.classList.toggle('hidden', !!d || !!draft.manualOpen);
    if (manual) manual.classList.toggle('hidden', !!d || !draft.manualOpen);
    if (result) {
      result.classList.toggle('hidden', !d);
      if (d) renderAddressResult();
    }
    if (!d && !draft.manualOpen) setupPlacesAutocomplete();
    updateFindBtnState();
  }

  function renderAddressResult() {
    var el = $('#addrResult');
    if (!el || !delivery) return;
    var d = delivery;
    var z = d.zone;
    var status;
    if (d.deliverable) {
      status = z
        ? '<b>✓ We deliver here</b> — ' + esc(z.name) + ' · fee <b>' + esc(feeMoney(z.fee)) + '</b>' +
          (z.min > 0 ? ' · minimum order ' + money(z.min) : '') +
          (d.distanceKm != null ? ' · ' + esc(DM.fmtDist(d.distanceKm, MAPS_UNIT)) + ' away' : '')
        : '<b>✓ Address saved</b> — delivery area and fee will be confirmed by the restaurant.';
    } else {
      status = '<b>✗ Out of our delivery area</b> — ' + esc(d.outMsg || 'this address is outside our delivery area.') +
        ' Please choose <b>Collection</b> or call ' + esc(R.phoneDisplay) + '.';
    }
    var mapLink = '';
    if (d.deliverable && d.lat != null && d.lng != null) {
      mapLink = '<div class="addr-map-row"><a class="addr-map-link" id="addrOpenMaps" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' +
        encodeURIComponent(Number(d.lat).toFixed(6) + ',' + Number(d.lng).toFixed(6)) + '">Open your location in Google Maps ↗</a></div>';
    }
    el.className = 'addr-result ' + (d.deliverable ? 'ok' : 'bad');
    el.innerHTML =
      '<div class="addr-result-main">' +
      '  <div class="addr-result-text">' +
      '    <div class="addr-result-line">' + esc(d.formatted || d.text) + '</div>' +
      (d.deliverable && d.lat != null ? '    <div class="addr-result-meta">Postcode ' + esc(d.postcode || '—') + ' · Lat ' + Number(d.lat).toFixed(5) + ', Lng ' + Number(d.lng).toFixed(5) + '</div>' : '') +
      (d.manualFallback ? '    <div class="addr-result-warn">⚠ We could not put this address on the map automatically (' + esc(d.lookupError || 'not found') + '). Please check the full address, or call ' + esc(R.phoneDisplay) + ' if unsure.</div>' : '') +
      '    <div class="addr-result-status">' + status + '</div>' +
      '  </div>' +
      '  <div class="addr-result-actions">' +
      '    <button type="button" class="link-btn" id="addrChangeBtn">' + (d.manualFallback ? 'Re-enter' : 'Change') + '</button>' +
      (d.deliverable ? '    <button type="button" class="link-btn" id="addrMapBtn">' + (d.lat == null ? 'Pin on map' : 'Adjust on map') + '</button>' : '') +
      '  </div>' +
      '</div>' + mapLink;

    $('#addrChangeBtn').onclick = function () {
      delivery = null;
      draft.house = d.line1 || draft.house;
      draft.postcode = d.postcode || draft.postcode;
      draft.manualOpen = !!d.manualFallback;
      if (draft.manualOpen && !draft.address) draft.address = d.line1 || '';
      syncAddressUI(); updateSummary();
      var f = draft.manualOpen ? $('#custAddress') : $('#custPostcode');
      if (f) { f.value = draft.manualOpen ? draft.address : draft.postcode; f.focus(); }
    };
    var mb = $('#addrMapBtn');
    if (mb) mb.onclick = function () {
      if (d.lat != null && d.lng != null) openMapPicker(d.lat, d.lng, d, { enteredHouse: d.line1 || '' });
      else openMapPickerByText(d.formatted || d.text, d.postcode);
    };
  }

  function updateFindBtnState() {
    var pc = $('#custPostcode');
    var btn = $('#addrFindBtn');
    if (!btn) return;
    var v = pc ? pc.value.trim() : draft.postcode;
    var valid = DM.isValidPostcode(v);
    btn.disabled = !valid;
    btn.textContent = valid ? 'Find my address →' : 'Find my address → (enter postcode first)';
  }

  /* ---------- 地址自动完成：Google Places API (New) → 旧版 Autocomplete → OSM（OpenStreetMap） ---------- */
  function placesBounds() {
    try {
      var o = DM.config.origin;
      var d = (window.DELIVERY_UI && window.DELIVERY_UI.searchBiasKm) || 25;
      var dLat = d / 111.32, dLng = d / (111.32 * Math.cos(o.lat * Math.PI / 180));
      return { north: o.lat + dLat, south: o.lat - dLat, east: o.lng + dLng, west: o.lng - dLng };
    } catch (e) { return undefined; }
  }

  function setupPlacesAutocomplete() {
    var input = $('#custPostcode');
    if (!input || !$('#addrStart') || $('#addrStart').classList.contains('hidden')) return;
    var key = MAPS_CFG.apiKey || '';
    if (placesKey !== key) {
      placesKey = key;
      googleAcReady = false;
      googleAcTried = false;
      osmAcSeq++;
      clearTimeout(osmAcTimer);
    }
    if (!DMAP || !DMAP.load) return;

    if (googleAcReady) { input._whAcMode = 'osm'; bindOsmSuggest(input); return; }
    if (googleAcTried) { input._whAcMode = 'osm'; bindOsmSuggest(input); return; }
    if (DMAP.hasKey()) {
      googleAcTried = true;
      input._whAcMode = 'google';
      getMapEngine().then(function (res) {
        googleAcReady = true;
        var cur = $('#custPostcode');
        if (res.kind === 'google' && cur && cur.isConnected && res.api.bindAutocomplete) {
          var ok = res.api.bindAutocomplete(cur, function (r) {
            draft.postcode = (r.address && r.address.postcode) || draft.postcode;
            openMapPicker(r.lat, r.lng, null, { placeId: r.placeId, address: r.address, source: 'place' });
          });
          if (ok) return;
        }
        if (cur && cur.isConnected) { cur._whAcMode = 'osm'; bindOsmSuggest(cur); }
      }).catch(function () {
        googleAcReady = true;
        var cur = $('#custPostcode');
        if (cur && cur.isConnected) { cur._whAcMode = 'osm'; bindOsmSuggest(cur); }
      });
      return;
    }
    googleAcTried = true;
    input._whAcMode = 'osm';
    bindOsmSuggest(input);
  }

  // OpenStreetMap（Nominatim）地址建议 —— 没有 Google Key（或 Key 无效）时的自动完成
  function bindOsmSuggest(input) {
    if (input._osmBound) return;
    input._osmBound = true;
    var host = document.createElement('div');
    host.id = 'acSuggestList';
    host.className = 'ac-suggest hidden';
    host.setAttribute('role', 'listbox');
    var wrap = input.parentNode;
    wrap.classList.add('addr-pc-wrap');
    wrap.appendChild(host);
    var items = [], idx = -1, seq = 0;

    function hide() { host.classList.add('hidden'); }
    function paint() {
      if (!items.length) { hide(); return; }
      host.classList.remove('hidden');
      // 先列本地邮编（ukpostcodes.csv 的 ONS 质心，断网也有），中间一条小标题，再列在线地址建议
      var localShown = false, onlineShown = false;
      host.innerHTML = items.map(function (it, i) {
        var head = '';
        if (it.localPc && !localShown) { localShown = true; head = '<div class="ac-head">Postcodes — tap one to locate instantly</div>'; }
        else if (!it.localPc && !onlineShown) { onlineShown = true; if (localShown) head = '<div class="ac-head">Street / house addresses (online)</div>'; }
        return head + '<div class="ac-item ' + (it.localPc ? 'pc-item' : 'place-item') + (i === idx ? ' active' : '') + '" role="option" data-i="' + i + '">' +
          '<span class="ac-main">' + esc(it.main) + '</span>' +
          (it.sub ? '<span class="ac-sub">' + esc(it.sub) + '</span>' : '') + '</div>';
      }).join('');
    }
    // 本地邮编库（ukpostcodes.csv）里按前缀猜出来的邮编，排在在线建议前面：秒出、不断网
    function localPcItems(v) {
      if (!DM.postcodePrefix) return [];
      var raw = v.replace(/\s+/g, '');
      if (!/^[A-Za-z]{1,2}\d[A-Za-z\d]?\d[A-Za-z]{0,2}$/.test(raw)) return [];
      var list = DM.postcodePrefix(v, 6) || [];
      return list.map(function (pc) {
        return { main: pc, sub: 'Postcode · ONS location', pc: pc, localPc: pc };
      });
    }
    function showLocalOnly() {
      var v = input.value.trim();
      var loc = localPcItems(v);
      if (loc.length) { items = loc; idx = 0; paint(); }
    }
    function choose(i) {
      var it = items[i];
      if (!it) return;
      hide();
      var my = ++seq;
      var house = String(($('#custHouse') && $('#custHouse').value) || draft.house || '').trim();
      if (it.localPc) {
        // 选了本地邮编库里的邮编：直接按邮编定位（ONS 质心）并打开地图选点
        var pcl = DM.postcodeLoc(it.localPc);
        if (pcl) {
          draft.postcode = it.localPc; draft.house = house;
          var pcv = $('#custPostcode'); if (pcv) pcv.value = it.localPc;
          var la = { line1: house || '', street: '', town: DM.postcodeOutcode(it.localPc), postcode: it.localPc, country: 'GB', formatted: '' };
          la.formatted = [house, DM.postcodeOutcode(it.localPc), it.localPc].filter(Boolean).join(', ');
          if (house) la.enteredHouse = house;
          openMapPicker(pcl.lat, pcl.lng, null, { placeId: 'pc:' + it.localPc.replace(/\s+/g, ''), address: la, source: 'postcode-db', houseOnly: house, enteredHouse: house, stepped: false, fromPostcodeDb: true });
          return;
        }
      }
      if (it.place) {
        draft.postcode = (it.place.address && it.place.address.postcode) || draft.postcode;
        openMapPicker(it.place.lat, it.place.lng, null, { placeId: it.id, address: it.place.address, source: 'nominatim', enteredHouse: house });
        return;
      }
      getMapEngine().then(function (res) { return res.api.osmDetails(it.id); }).then(function (r) {
        if (!r || my !== seq) return;
        draft.postcode = (r.address && r.address.postcode) || draft.postcode;
        openMapPicker(r.lat, r.lng, null, { placeId: it.id, address: r.address, source: 'nominatim', enteredHouse: house });
      }).catch(function () { toast('Could not load that address, please try again'); });
    }
    // 用 click 而不是 mousedown：鼠标按下后拖出去松开 / 触摸屏点按 / 键盘回车都算选择，且不会在输入框失焦隐藏前被吞掉
    host.addEventListener('click', function (e) {
      var el = e.target.closest('.ac-item');
      if (el) { e.preventDefault(); choose(Number(el.getAttribute('data-i'))); }
    });
    host.addEventListener('mousedown', function (e) { e.preventDefault(); });
    input.addEventListener('input', function () {
      var v = input.value.trim();
      clearTimeout(osmAcTimer);
      if (v.length < 3) { items = []; idx = -1; paint(); return; }
      // 本地邮编库先给出邮编猜测（不用等网络）
      var loc = localPcItems(v);
      if (loc.length) { items = loc; idx = 0; paint(); } else if (items.length && items[0].localPc) { items = []; idx = -1; paint(); }
      osmAcTimer = setTimeout(function () {
        var my = ++osmAcSeq;
        // 地址建议只针对英国：已经写了 UK / United Kingdom 的话不用再追加
        var q = /uk\b|united kingdom/i.test(v) ? v : v + ', UK';
        var typedPc = DM.findPostcodeIn(v);
        var fullPc = typedPc && DM.isValidPostcode(typedPc);
        // 已经输入完整可配送邮编：本地库直接对得上，不用再问 Nominatim（少一次请求、不被限流）
        if (fullPc && DM.postcodeLoc && DM.postcodeLoc(typedPc) && loc.length) return;
        getMapEngine().then(function (res) { return res.api.suggest(q); }).then(function (list) {
          if (my !== osmAcSeq) return;
          // 用户打的邮编已经在本地库里：地址建议只要跟这个邮编对得上的（公用的 Nominatim 爱把同名外地地址排前面）
          var online = list || [];
          if (typedPc) online = online.filter(function (it) { return it.pc === typedPc; });
          var loc2 = localPcItems(input.value.trim()) || [];
          var merged = loc2.concat(online);
          items = merged; idx = items.length ? 0 : -1; paint();
        }).catch(function () { showLocalOnly(); });
      }, 300);
    });
    input.addEventListener('keydown', function (e) {
      if (host.classList.contains('hidden') || !items.length) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); idx = (idx + 1) % items.length; paint(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); idx = (idx - 1 + items.length) % items.length; paint(); }
      else if (e.key === 'Enter') { e.preventDefault(); choose(idx); }
      else if (e.key === 'Escape') { e.stopPropagation(); hide(); }
    });
    input.addEventListener('blur', function () { setTimeout(hide, 250); });
    // 测试/调试用：当前建议
    input._acItems = function () { return items; };
    input._acHide = hide;
  }

  /* ---------- 第一步：按邮编找地址 → 打开地图选点 ---------- */
  function restoreFindBtn(btn) {
    btn = btn || $('#addrFindBtn');
    if (!btn) return;
    btn.textContent = 'Find my address →';
    updateFindBtnState();
  }

  function outOfPostcode(pc, text) {
    delivery = {
      text: text, formatted: text, postcode: pc, line1: draft.house || '', street: '', town: '',
      lat: null, lng: null, deliverable: false, zone: null, distanceKm: null,
      outMsg: 'postcode ' + DM.postcodeOutcode(pc) + ' is outside our delivery area (we deliver to ' + DM.config.allowedOutcodes.join(', ') + ' postcodes only).'
    };
    syncAddressUI(); updateSummary();
    toast('Sorry — we do not deliver to ' + DM.postcodeOutcode(pc));
  }

  function startFind() {
    var pcEl = $('#custPostcode');
    var pc = DM.normalizePostcode(pcEl ? pcEl.value : draft.postcode);
    var house = ($('#custHouse') && $('#custHouse').value || '').trim();
    if (!pc) { toast('Please enter your postcode first'); if (pcEl) pcEl.focus(); return; }
    if (!DM.isValidPostcode(pc)) { toast('That does not look like a UK postcode — e.g. LE11 2DS'); if (pcEl) pcEl.focus(); return; }
    draft.postcode = pc; draft.house = house;
    if (pcEl) pcEl.value = pc;
    if (!DM.postcodeAllowed(pc)) { outOfPostcode(pc, [house, pc].filter(Boolean).join(', ')); return; }
    var btn = $('#addrFindBtn');
    // 本地邮编库（ukpostcodes.csv → postcode-data.js）里有这个邮编：直接用 ONS 质心，秒开地图，不依赖 Nominatim
    var localPc = DM.postcodeLoc ? DM.postcodeLoc(pc) : null;
    if (localPc) {
      var shortPc = DM.postcodeOutcode(pc);
      var locAddr = { line1: house || '', street: '', town: shortPc, postcode: pc, country: 'GB', formatted: '' };
      locAddr.formatted = [house, shortPc, pc].filter(Boolean).join(', ');
      if (house) locAddr.enteredHouse = house;
      openMapPicker(localPc.lat, localPc.lng, null, {
        placeId: 'pc:' + pc.replace(/\s+/g, ''), address: locAddr, source: 'postcode-db',
        houseOnly: house, enteredHouse: house, stepped: false, fromPostcodeDb: true
      });
      return;
    }
    // 邮编不在本地库里（或者没加载）：在线查
    // 门牌号 / 街道和邮编之间加逗号，搜索更准；没有门牌号时只搜邮编
    var q = pc + ', UK';
    if (house) q = house + ', ' + pc + ', UK|' + pc + ', UK';
    if (btn) { btn.disabled = true; btn.textContent = 'Looking up your address…'; }
    getMapEngine().then(function (res) { return res.api.geocode(q); }).then(function (r) {
      restoreFindBtn(btn);
      if (r) {
        var foundAddr = r.address || {};
        // Nominatim 不认识具体门牌时会退回街道 / 邮编中心：定位照常用，地址里保留用户填的门牌号
        var houseInAddr = !house || (foundAddr.line1 || '').toLowerCase().indexOf(house.toLowerCase()) !== -1 || (foundAddr.formatted || '').toLowerCase().indexOf(house.toLowerCase()) !== -1;
        if (house && !houseInAddr) {
          foundAddr.line1 = house;
          foundAddr.formatted = mergeDetail(foundAddr.formatted || DM.formatAddressFromComponents(foundAddr), '', house);
          foundAddr.enteredHouse = house;
        }
        // stepped：先用「门牌 + 邮编」命中的位置，地图加载好后若该邮编中心明显不同则把图钉挪过去
        openMapPicker(r.lat, r.lng, null, { placeId: r.placeId, address: foundAddr, source: r.source, houseOnly: house, enteredHouse: house, stepped: true });
      } else {
        // 找不到：展开手动填写，让用户补全街道
        draft.manualOpen = true;
        if (!draft.address) draft.address = house;
        syncAddressUI();
        var ca = $('#custAddress'); if (ca) { ca.focus(); if (ca.select) ca.select(); }
        toast('We could not find that postcode/address — please type your full address below.');
      }
    }).catch(function (e) {
      restoreFindBtn(btn);
      console.warn('[delivery] geocode failed', e);
      draft.manualOpen = true;
      syncAddressUI();
      toast('Address lookup is unavailable right now — please enter your address manually.');
    });
  }

  function startManualFind() {
    var a = ($('#custAddress') && $('#custAddress').value || '').trim();
    var pc = DM.normalizePostcode($('#custPostcodeManual') && $('#custPostcodeManual').value || '');
    if (!a) { toast('Please enter your house number and street'); var ca = $('#custAddress'); if (ca) ca.focus(); return; }
    if (!pc || !DM.isValidPostcode(pc)) { toast('Please enter a valid UK postcode — e.g. LE11 2DS'); var cm = $('#custPostcodeManual'); if (cm) cm.focus(); return; }
    draft.address = a; draft.postcode = pc;
    if (!DM.postcodeAllowed(pc)) { outOfPostcode(pc, a + ', ' + pc); return; }
    // 本地邮编库有该邮编：先按邮编质心打开地图，再让 Nominatim 把「门牌 + 街道」翻译成坐标（查不到就用邮编质心 + 用户填的地址）
    var localPc2 = DM.postcodeLoc ? DM.postcodeLoc(pc) : null;
    if (localPc2 && DMOM) {
      var btnL = $('#manualFindBtn');
      if (btnL) { btnL.disabled = true; btnL.textContent = 'Looking up…'; }
      getMapEngine().then(function () {
        return DMOM.resolveManual(a, pc, localPc2).then(function (r) {
          draft.address = a; draft.postcode = pc;
          if (r.fromDb) r.address.enteredHouse = a;
          // manualText：用户原话（门牌 + 街道）—— 地图面板上显示「用户原话 + 街道/镇 + 邮编」
          openMapPicker(r.lat, r.lng, null, { placeId: r.placeId || ('pc:' + pc.replace(/\s+/g, '')), address: r.address, source: r.source, manualText: a, enteredHouse: a, fromPostcodeDb: !!r.fromDb });
        });
      }).catch(function () {
        var fa0 = { line1: a, street: '', town: DM.postcodeOutcode(pc), postcode: pc, country: 'GB', formatted: [a, DM.postcodeOutcode(pc), pc].join(', '), enteredHouse: a };
        openMapPicker(localPc2.lat, localPc2.lng, null, { placeId: 'pc:' + pc.replace(/\s+/g, ''), address: fa0, source: 'postcode-db', manualText: a, enteredHouse: a, fromPostcodeDb: true });
      }).then(function () { if (btnL) { btnL.disabled = false; btnL.textContent = 'Find on map'; } });
      return;
    }
    var q = a + ', ' + pc + ', UK|' + pc + ', UK';
    var btn = $('#manualFindBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'Looking up…'; }
    getMapEngine().then(function (res) { return res.api.geocode(q); }).then(function (r) {
      if (btn) { btn.disabled = false; btn.textContent = 'Find on map'; }
      if (r) {
        var fa = r.address || {};
        // 手动填写的完整地址：门牌那一行用用户原话，街道/镇/邮编用地图的
        fa.line1 = a; fa.enteredHouse = a;
        fa.formatted = mergeDetail(fa.formatted || DM.formatAddressFromComponents(fa), '', a);
        openMapPicker(r.lat, r.lng, null, { placeId: r.placeId, address: fa, source: r.source, manualText: a });
      } else {
        acceptManualAddress(a, pc, 'not found on the map');
      }
    }).catch(function () {
      if (btn) { btn.disabled = false; btn.textContent = 'Find on map'; }
      acceptManualAddress(a, pc, 'map service unavailable');
    });
  }

  // 最后的兜底：不经过地图，把地址原样记下来，交给店里人工确认配送范围和费用
  function acceptManualAddress(a, pc, why) {
    var full = [a, pc].filter(Boolean).join(', ');
    delivery = {
      text: full, formatted: full, postcode: pc, line1: a, town: '', street: '',
      lat: null, lng: null, deliverable: true, zone: null, distanceKm: null,
      fee: 0, min: 0, manualFallback: true, lookupError: why || ''
    };
    draft.manualOpen = false;
    syncAddressUI(); updateSummary();
    toast('Address saved — the restaurant will confirm your delivery area and fee.');
  }

  /* ---------- 地图选点器 ---------- */
  function getMapEngine() {
    if (engine) return engine;
    engine = DMAP.load({
      onShapeChange: function (pick) { onMapShapeChange(pick); }
    }).catch(function (e) {
      engine = null;
      throw e;
    });
    return engine;
  }

  function openMapPickerByText(text, postcode) {
    var full = (text || '') + (postcode && text && text.toUpperCase().indexOf(postcode.toUpperCase()) === -1 ? ', ' + postcode : '');
    if (postcode) full += ', UK';
    var q = full + (postcode ? '|' + postcode + ', UK' : '');
    // 本地邮编库能解析这个邮编 → 直接打开地图（不用等网络）
    var pcFromText = DM.findPostcodeIn(full) || postcode || '';
    var loc = pcFromText && DM.postcodeLoc ? DM.postcodeLoc(pcFromText) : null;
    if (loc && DMOM) {
      DMOM.geocodeText(q).then(function (r) {
        if (r) openMapPicker(r.lat, r.lng, null, { address: r.address, source: r.source, placeId: r.placeId });
        else toast('The map could not find that address');
      }).catch(function () { toast('The map is not available right now'); });
      return;
    }
    getMapEngine().then(function (res) { return res.api.geocode(q); }).then(function (r) {
      if (r) openMapPicker(r.lat, r.lng, null, { address: r.address, source: r.source });
      else toast('The map could not find that address');
    }).catch(function () { toast('The map is not available right now'); });
  }

  function openMapPicker(lat, lng, reuse, info) {
    info = info || {};
    closeMapModal();
    if (!(isFinite(lat) && isFinite(lng)) || DMAP.isDead(lat, lng)) { lat = DM.config.origin.lat; lng = DM.config.origin.lng; }
    // 邮编质心就在门口：打开时图钉就停在质心上（不听在线反查把图钉挪去别的邮编中心），用户拖图钉后再反查
    if (info.fromPostcodeDb) info.stepped = false;
    var shell = ensureMapHost();
    var a0 = info.address || (reuse && reuse.address) || null;
    var hasAddr = !!(a0 && (a0.formatted || a0.line1 || a0.street));
    var entered = (a0 && a0.enteredHouse) || info.houseOnly || info.enteredHouse || '';
    var detailVal = entered || (a0 && a0.line1) || '';
    // 用户填了门牌号、但地图结果只认出街道（Nominatim 不认门牌）：地址里用用户填的门牌号
    if (a0 && info.houseOnly && !(a0.line1 || '').length) {
      a0 = Object.assign({}, a0);
      a0.line1 = entered;
      a0.formatted = mergeDetail(a0.formatted || DM.formatAddressFromComponents(a0), '', entered);
      if (a0.postcode && !endsWithPostcode(a0.formatted, a0.postcode)) a0.formatted += ', ' + a0.postcode;
    }
    if (a0 && info.manualText) {
      // 手动填写（门牌 + 街道）：面板显示「用户原话, 镇, 邮编」，去掉重复的段
      a0 = Object.assign({}, a0);
      var segs = [], addSeg = function (s) { s = String(s || '').trim(); if (!s) return; for (var k = 0; k < segs.length; k++) if (segs[k].toLowerCase().indexOf(s.toLowerCase()) !== -1) return; segs.push(s); };
      addSeg(info.manualText); addSeg(a0.town); addSeg(a0.postcode);
      a0.formatted = segs.join(', ');
      a0.line1 = info.manualText;
    }
    shell.innerHTML =
      '<div class="modal map-modal" role="dialog" aria-modal="true" aria-label="Choose your delivery location">' +
      '  <div class="map-head">' +
      '    <div><h2>Confirm your delivery location</h2>' +
      '    <p class="map-sub">Step 2 · Drag the map or tap a spot so the red pin is on your door, then tap <b>Confirm this location</b>.</p></div>' +
      '    <button type="button" class="modal-close map-close" id="mapClose" aria-label="Close">×</button>' +
      '  </div>' +
      '  <div class="map-wrap" id="mapWrap">' +
      '    <div id="dmMap" class="map-canvas"><div class="dm-loading"><span class="dm-spinner"></span><span>Loading map…</span></div></div>' +
      '    <button type="button" class="dm-ctl dm-ctl-left" id="dmLocate" title="Use my current location (GPS)" aria-label="Use my current location">◎</button>' +
      '    <button type="button" class="dm-ctl dm-ctl-left dm-ctl-zoom-in" id="dmZoomIn" title="Zoom in" aria-label="Zoom in">+</button>' +
      '    <button type="button" class="dm-ctl dm-ctl-left dm-ctl-zoom-out" id="dmZoomOut" title="Zoom out" aria-label="Zoom out">−</button>' +
      '    <div class="map-legend"><span class="lg lg-ok"></span>Inside delivery area <span class="lg lg-out"></span>Outside area</div>' +
      '  </div>' +
      '  <div class="map-foot">' +
      '    <div class="map-addr">' +
      '      <div class="map-addr-main" id="mapAddrMain">' + esc(hasAddr ? (a0.formatted || DM.formatAddressFromComponents(a0)) : 'Finding address…') + '</div>' +
      '      <div class="map-addr-sub" id="mapAddrSub">Lat ' + Number(lat).toFixed(5) + ', Lng ' + Number(lng).toFixed(5) + '</div>' +
      '    </div>' +
      '    <div class="map-zone loading" id="mapZone">Checking delivery area…</div>' +
      '    <div class="map-zone-note" id="mapZoneNote"></div>' +
      '    <label class="map-detail" id="mapDetail"><span>House number / flat / building detail</span>' +
      '      <input type="text" id="mapDetailInput" autocomplete="off" placeholder="e.g. 15 or Flat 2, 15" value="' + esc(detailVal) + '">' +
      '      <small>The pin gives your exact location. Type your house number or flat here so the driver can find you.</small>' +
      '    </label>' +
      '    <div class="map-actions">' +
      '      <button type="button" class="btn btn-ghost" id="mapBack">Cancel</button>' +
      '      <button type="button" class="btn btn-primary btn-lg" id="mapConfirm">Confirm this location ✓</button>' +
      '    </div>' +
      '    <p class="map-footnote" id="mapModeNote"></p>' +
      '  </div>' +
      '</div>';
    shell.classList.add('show');
    shell.scrollTop = 0;
    document.documentElement.classList.add('map-open');
    document.body.classList.add('map-open');

    // 地图位置：来源（选中的地址 / 修改地址 / 搜索）
    var src = info.source || (reuse && reuse.source) || '';
    var typedHouse = detailVal;

    mapState = {
      lat: Number(lat), lng: Number(lng), pick: { lat: Number(lat), lng: Number(lng) },
      base: reuse || null, geoText: '', geo: null,
      ready: false, closed: false, kind: '',
      source: src, placeId: info.placeId || (reuse && reuse.placeId) || '', stepped: !!info.stepped,
      typedHouse: typedHouse || '', autoFilled: typedHouse || '', userEntered: !!entered,
      addrFrom: '',
      ev: null, geoSeq: 0, busy: false, geoToken: 0, geoTimer: null,
      relocating: false, shown: ''
    };

    $('#mapClose').onclick = function () { closeMapModal(); };
    $('#mapBack').onclick = function () { closeMapModal(); };
    shell.onmousedown = function (e) { if (e.target === shell) closeMapModal(); };
    $('#mapConfirm').onclick = confirmMapPick;
    $('#dmLocate').onclick = locateMe;
    if (!navigator.geolocation) {
      $('#dmLocate').onclick = function () { toast('GPS is not supported on this device — drag the map instead'); };
    }
    // 地图上有了新反查地址后，如果用户还没改过「门牌/楼层」，就自动填上门牌号
    $('#mapDetailInput').addEventListener('input', function () {
      if (mapState) mapState.detailEdited = true;
    });

    if (hasAddr) {
      mapState.geo = a0; mapState.geoText = a0.formatted || DM.formatAddressFromComponents(a0); mapState.addrFrom = 'source';
      mapState.ev = evaluatePick(mapState.pick, a0, detailVal);
      renderMapZone();
    } else {
      mapState.typedHouse = typedHouse || '';
      mapState.ev = DM.evaluate(mapState.pick, '');
      renderMapZone();
    }
    updateMapAddrText();

    getMapEngine().then(function (res) {
      if (!mapState || mapState.closed) return;
      var host = $('#dmMap');
      res.api.attach(host);
      mapState.ready = true;
      mapState.kind = res.kind;
      // 打开时地图初始化 / 居中会触发一次 move 事件（坐标跟图钉一致）：不能当成用户拖了地图，
      // 否则会把 ONS 邮编质心 / 本地地址误换成附近商家之类的地址
      mapState.relocating = true;
      res.api.show(mapState.pick, res.kind === 'google' ? 17 : 16);
      setTimeout(function () { if (mapState) mapState.relocating = false; }, 400);
      bindZoomButtons(res);
      if (hasAddr) {
        afterAddrSettled(mapState.geo, { snap: !!info.stepped });
        showEnteredHouse(mapState.geo);
      } else {
        reverseGeocode();
      }
      var note = $('#mapModeNote');
      if (note) {
        note.textContent = res.kind === 'google'
          ? 'Map & search © Google · distances are straight-line from our kitchen.'
          : 'Map & address search © OpenStreetMap contributors · distances are straight-line from our kitchen.';
      }
    }).catch(function (e) {
      console.warn('[delivery] map failed', e);
      if (!mapState || mapState.closed) return;
      var wrap = $('#mapWrap');
      if (wrap) {
        var old = wrap.querySelector('.dm-fallback');
        if (old) old.parentNode.removeChild(old);
        var fb = document.createElement('div');
        fb.className = 'dm-fallback';
        fb.innerHTML = '<b>Map could not be loaded</b><span>Please check your internet connection and try again.</span><small>You can still confirm your address — we will call you if we need directions.</small>';
        wrap.appendChild(fb);
      }
      mapState.ready = true;
      mapState.kind = '';
      mapState.offline = true;
      // 地图挂了：保留已经知道 / 用户填写的地址，不要一直显示「找不到地址」
      if (hasAddr && mapState.geo) {
        var t = $('#mapAddrMain'), sub = $('#mapAddrSub');
        if (t) t.textContent = mapState.geo.formatted || DM.formatAddressFromComponents(mapState.geo) || 'Address confirmed';
        if (sub) sub.textContent = 'Lat ' + Number(lat).toFixed(5) + ', Lng ' + Number(lng).toFixed(5);
      } else {
        var t2 = $('#mapAddrMain');
        if (t2) t2.textContent = 'Map unavailable — you can still confirm to use the address you entered';
      }
    });
  }

  // 地图宿主元素：整个页面只创建一次，开/关地图都用它
  function ensureMapHost() {
    var shell = document.getElementById('mapModal');
    if (!shell) {
      shell = document.createElement('div');
      shell.id = 'mapModal';
      shell.className = 'modal-overlay map-overlay';
      document.body.appendChild(shell);
    }
    return shell;
  }

  // 「门牌/楼层」框的当前值（用户改过就用改过的，否则用自动填入的）
  function detailValue() {
    var el = $('#mapDetailInput');
    if (!el) return '';
    return String(el.value || '').trim();
  }

  // 把地址从「地图/搜索/选择」写进地图面板（不改变区域计算）
  function setMapAddress(a, from, quiet) {
    if (!mapState) return;
    var st = mapState;
    var formatted = (a && (a.formatted || DM.formatAddressFromComponents(a))) || '';
    st.geo = a || null;
    st.geoText = formatted;
    if (!quiet && from) {
      var inp = $('#mapDetailInput');
      if (inp) {
        // 用户自己填过门牌号 → 一直保留用户的；否则用新反查到的门牌号填进去
        var h = (a && a.line1) || '';
        if (!st.detailEdited && !st.userEntered && h) {
          inp.value = h;
          st.autoFilled = h;
        }
      }
    }
    var main = $('#mapAddrMain');
    if (main) {
      var text = formatted || (from === 'geo-error' ? 'Address lookup failed — move the pin to try again' : 'Finding address…');
      if (from === 'geo' && formatted) text = shownAddress(a, enteredHouseFor(st)) || text;
      main.textContent = text;
      main.setAttribute('data-shown', formatted ? '1' : '');
      st.shown = formatted ? text : '';
    }
    updateMapAddrText();
    void from;
  }

  // 用户一开始在结账页填的门牌号（地图面板显示地址时优先用它，而不是地图猜到的别家门牌）
  function enteredHouseFor(st) {
    var h = String((st && (st.enteredHouse || (st.base && st.base.enteredHouse))) || '').trim();
    if (!h) h = String((draft.house || draft.address || '').trim());
    return h;
  }

  // 地址确定后：重新算区域（带上地名/邮编信息），刷新面板
  function afterAddrSettled(a, opts) {
    if (!mapState) return;
    var st = mapState;
    var hadShown = !!st.shown;
    st.addrFrom = opts && opts.from || st.addrFrom || 'geo';
    st.ev = evaluatePick(st.pick, a || st.geo, detailValue());
    renderMapZone(a || st.geo);
    // 重新算区域时不能把面板上显示的地址（带用户门牌的）覆盖回地图的原始地址
    if (hadShown && st.shown && a && st.geo === a) {
      var main = $('#mapAddrMain');
      if (main && main.textContent !== st.shown) main.textContent = st.shown;
    }
    updateMapAddrText();
    // 如果地址里的邮编不允许配送、或位置上没有邮编，区域用最新结果
    if (opts && opts.final) st.addrFrom = opts.from;
  }

  // 综合计算当前图钉所在区域：
  //  - 坐标 → 半径 / 多边形
  //  - 地址文字（街道、镇、邮编）→ 村镇区域
  //  - 用户填的邮编/门牌 → 邮编限制
  function evaluatePick(pick, addr, detail) {
    var a = addr || {};
    var text = [a.line1, a.street, a.town, a.postcode, a.formatted, detail, draft.house, draft.postcode].join(' ');
    var ev = DM.evaluate(pick, text);
    if (ev.deliverable && a.postcode && !DM.postcodeAllowed(a.postcode)) {
      return { deliverable: false, zone: null, distanceKm: ev.distanceKm, reason: 'postcode' };
    }
    return ev;
  }

  function closeMapModal() {
    if (mapState) {
      mapState.closed = true;
      clearTimeout(mapState.geoTimer);
    }
    var shell = document.getElementById('mapModal');
    if (shell) {
      shell.classList.remove('show');
      var mm = shell.querySelector('.modal');
      if (mm) mm.innerHTML = '';
    }
    document.documentElement.classList.remove('map-open');
    document.body.classList.remove('map-open');
    mapState = null;
  }

  function renderMapZone(addr) {
    var zEl = $('#mapZone');
    if (!zEl || !mapState) return;
    var ev = mapState.ev || {};
    var a = addr || mapState.geo || {};
    var note = $('#mapZoneNote');
    if (ev.deliverable && ev.zone) {
      var z = ev.zone;
      zEl.className = 'map-zone ok';
      zEl.innerHTML = '✓ Inside delivery area — <b>' + esc(z.name) + '</b> · fee <b>' + esc(feeMoney(z.fee)) + '</b>' +
        (z.min ? ' · minimum order ' + money(z.min) : '') +
        (ev.distanceKm != null ? ' · ' + esc(DM.fmtDist(ev.distanceKm, MAPS_UNIT)) + ' from us' : '');
      if (note) {
        var short = z.min && subtotal() < z.min;
        note.textContent = short
          ? 'Your basket is ' + money(round2(z.min - subtotal())) + ' below this zone\'s minimum order (' + money(z.min) + ').'
          : 'We deliver up to ' + DM.fmtDist(DM.config.maxRadiusKm, MAPS_UNIT) + ' from our kitchen (32 Bedford Street).';
        note.className = 'map-zone-note' + (short ? ' bad' : '');
      }
    } else {
      var why = '';
      if (ev.reason === 'postcode' && a.postcode) why = ' (postcode ' + DM.postcodeOutcode(a.postcode) + ' is outside our delivery area)';
      zEl.className = 'map-zone out';
      zEl.innerHTML = '✗ Outside our delivery area' + why + (ev.distanceKm != null ? ' — ' + esc(DM.fmtDist(ev.distanceKm, MAPS_UNIT)) + ' from us' : '') +
        '. Drag the pin closer, or switch to <b>Collection</b>.';
      if (note) {
        note.textContent = 'We deliver up to ' + DM.fmtDist(DM.config.maxRadiusKm, MAPS_UNIT) + ' from 32 Bedford Street.';
        note.className = 'map-zone-note';
      }
    }
  }

  function updateMapAddrText() {
    if (!mapState || !$('#mapAddrSub')) return;
    $('#mapAddrSub').textContent = 'Lat ' + mapState.pick.lat.toFixed(5) + ', Lng ' + mapState.pick.lng.toFixed(5) +
      (mapState.busy ? ' · looking up address…' : '');
  }

  // 地图中心/图钉变了（拖动 / 点击 / GPS）→ 立即重算区域，停手后再反查地址
  function onMapShapeChange(pick) {
    if (!mapState || mapState.closed) return;
    if (mapState.snap) { mapState.snap = false; mapState.pick = { lat: pick.lat, lng: pick.lng }; return; }
    if (mapState.relocating) return;   // 地图刚打开/程序居中（show / zoom）触发的 move，不是用户拖的
    // 注意：Leaflet 的拖拽惯性可能让中心只动了几微米（< 1e-7 度），所以这里不能用「差多少」来过滤——
    // 只要不是程序居中引起的 move，就当成用户真的挪了图钉（哪怕最后坐标几乎没变，也以新位置的反查结果为准）
    mapState.pick = { lat: pick.lat, lng: pick.lng };
    mapState.geoSeq++;          // 让旧的反查结果作废
    mapState.busy = false;
    mapState.addrFrom = 'moved';
    mapState.geo = null;
    mapState.geoText = '';
    mapState.ev = DM.evaluate(pick, '');
    var main = $('#mapAddrMain');
    if (main) {
      main.textContent = 'Move the pin, then stop — looking up this spot…';
      main.setAttribute('data-shown', '');
    }
    updateMapAddrText();
    renderMapZone();
    if (mapState.ready && !mapState.offline) {
      clearTimeout(mapState.geoTimer);
      mapState.geoTimer = setTimeout(function () {
        if (!mapState || mapState.closed) return;
        reverseGeocode();
      }, 350);
    }
  }

  function reverseGeocode(opts) {
    if (!mapState || mapState.closed) return;
    var st = mapState;
    var token = ++st.geoToken;
    var pick = { lat: st.pick.lat, lng: st.pick.lng };
    st.busy = true;
    var main0 = $('#mapAddrMain');
    if (main0) main0.textContent = 'Looking up address…';
    updateMapAddrText();
    getMapEngine().then(function (res) {
      if (!mapState || mapState.closed || token !== st.geoToken) return null;
      return res.api.reverse(pick).then(function (r) { return { r: r, kind: res.kind, api: res.api }; });
    }).then(function (out) {
      if (!mapState || mapState.closed || token !== st.geoToken || !out) return;
      st.busy = false;
      if (!out.r && !st.debugReverse) console.log('[delivery] reverse geocode returned nothing for', pick.lat, pick.lng, '(', out.kind, ')');
      var a = out.r && out.r.address ? out.r.address : null;
      // 注意：用户拖图钉后「图钉 = 用户指的门口」，不要自己把图钉挪到别处（邮编质心等），
      // 只按本地邮编库修正地址里的邮编（见下方 2.5 km 核对）；把图钉挪走的逻辑只用于下面「图钉离邮编质心太远」的纠错。
      if (!a || !(a.formatted || a.line1 || a.street)) {
        st.geo = null; st.geoText = ''; st.geoFailed = true;
        st.addrFrom = 'geo-error';
        st.ev = DM.evaluate(pick, [st.typedHouse, draft.postcode].join(' '));
        var main = $('#mapAddrMain');
        if (main) { main.textContent = 'Could not find an address for this exact spot — drag the pin slightly, or confirm to use the address you typed'; main.setAttribute('data-shown', ''); }
        afterAddrSettled(st.geo, { from: 'geo-error' });
        return;
      }
      // 地址里没邮编 / 邮编不在配送范围时，用本地邮编库（ONS 质心）补一个：图钉 60 米内最近的邮编
      var auto = DM.nearestPostcode ? DM.nearestPostcode(pick.lat, pick.lng) : null;
      if (auto && auto.km <= 0.06 && auto.code && (!a.postcode || !DM.postcodeAllowed(a.postcode))) {
        a.postcode = auto.code;
        // 只换掉末尾的邮编段，前面的门牌 / 路名 / 镇原样保留
        a.formatted = swapPostcodeIn(a.formatted || DM.formatAddressFromComponents(a), a.postcode);
      }
      // 反查到地址后，核对图钉是否真的在这个邮编的 ONS 质心附近：
      //  - 正常（图钉在用户选的门牌处）：门口离邮编质心 0.1~0.3 km，不用动
      //  - 图钉离反查到的邮编质心超过 2.5 km（Nominatim 给的邮编错了，或者图钉被甩到别处）：以本地邮编库为准，
      //    把图钉放到「用户填的邮编」（LE11/LE12 且在配送范围）的 ONS 质心；没有就放图钉 80 米内最近的邮编
      if (a && a.postcode && st.ready) {
        var pLoc = DM.postcodeLoc ? DM.postcodeLoc(a.postcode) : null;
        if (pLoc) {
          var pd = DM.haversineKm(pick.lat, pick.lng, pLoc.lat, pLoc.lng);
          if (pd > 2.5 || pd < 0.012) {
            var wantPc = DM.normalizePostcode(($('#custPostcode') && $('#custPostcode').value) || draft.postcode || '');
            var wantLoc = wantPc && DM.postcodeAllowed(wantPc) && DM.postcodeLoc ? DM.postcodeLoc(wantPc) : null;
            var near2 = DM.nearestPostcode ? DM.nearestPostcode(pick.lat, pick.lng) : null;
            var nearLoc = near2 && near2.km <= 0.08 && DM.postcodeAllowed(near2.code) ? near2 : null;
            var target = wantLoc || nearLoc;
            var targetPc = wantLoc ? wantPc : (nearLoc ? nearLoc.code : '');
            if (target) {
              var targetLoc = { lat: target.lat, lng: target.lng };
              // 图钉挪到正确的邮编质心（用户的邮编优先）
              pick = targetLoc;
              st.pick = targetLoc; st.lat = targetLoc.lat; st.lng = targetLoc.lng;
              st.relocating = true; st.snap = true; st.shown = '';
              getMapEngine().then(function (r) { if (mapState === st && !st.closed) r.api.show(targetLoc, 16); }).catch(function () {})
                .then(function () { setTimeout(function () { if (mapState === st) { st.relocating = false; st.snap = false; } }, 300); });
              // 地址里的路名/镇可能是错的邮编那边反查来的：用正确邮编重新反查一次；查不到就只保留用户门牌 + 正确邮编
              var reToken = ++st.geoToken;
              st.busy = true;
              getMapEngine().then(function (r) { return r.api.reverse(targetLoc); }).then(function (r2) {
                if (!mapState || mapState.closed || mapState !== st || st.geoToken !== reToken) return;
                st.busy = false;
                var a2 = r2 && r2.address && (r2.address.formatted || r2.address.line1 || r2.address.street) ? r2.address : null;
                if (a2) {
                  a2.postcode = targetPc;
                  a2.formatted = swapPostcodeIn(a2.formatted || DM.formatAddressFromComponents(a2), targetPc);
                  if (a2.line1 && /^\s*[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}\s*$/i.test(a2.line1)) a2.line1 = '';
                } else {
                  a2 = { line1: '', street: '', town: DM.postcodeOutcode(targetPc), postcode: targetPc, country: 'GB', formatted: [DM.postcodeOutcode(targetPc), targetPc].join(', ') };
                }
                st.geo = a2; st.geoFailed = false;
                st.geoText = a2.formatted;
                setMapAddress(a2, 'geo', false);
                st.addrFrom = 'geo';
                afterAddrSettled(a2, { from: 'geo' });
              }).catch(function () {
                if (!mapState || mapState !== st || st.geoToken !== reToken) return;
                st.busy = false;
                var a3 = { line1: '', street: '', town: DM.postcodeOutcode(targetPc), postcode: targetPc, country: 'GB', formatted: [DM.postcodeOutcode(targetPc), targetPc].join(', ') };
                st.geo = a3; st.geoText = a3.formatted;
                setMapAddress(a3, 'geo', false);
                st.addrFrom = 'geo';
                afterAddrSettled(a3, { from: 'geo' });
              });
              return;
            }
          }
        }
      }
      st.geo = a; st.geoFailed = false;
      st.geoText = a.formatted || DM.formatAddressFromComponents(a);
      setMapAddress(a, 'geo', false);
      st.addrFrom = 'geo';
      afterAddrSettled(a, { from: 'geo' });
    }).catch(function (err) {
      if (!mapState || mapState.closed || token !== st.geoToken) return;
      console.warn('[delivery] reverseGeocode chain threw', err && (err.stack || err.message || err));
      // 反查失败（断网 / 服务出错）：保留打开地图时已知的地址（如果有），否则提示用户
      st.busy = false; st.geoFailed = true;
      var keep = st.base && st.base.address;
      st.geo = keep || null;
      st.addrFrom = keep ? 'source' : 'geo-error';
      st.snap = true;    // 兜底这条链也要更新图钉位置
      st.pick = pick; st.lat = pick.lat; st.lng = pick.lng;
      st.ev = evaluatePick(pick, st.geo, detailValue());
      var mainF = $('#mapAddrMain');
      if (mainF && token === st.geoToken) {
        var keepText = keep ? (keep.formatted || DM.formatAddressFromComponents(keep)) : '';
        mainF.textContent = keepText
          ? (shownAddress(keep, enteredHouseFor(st)) || keepText)
          : 'Could not look up this spot right now — you can still confirm, or drag the pin slightly';
        mainF.setAttribute('data-shown', '');
        st.shown = keepText ? mainF.textContent : '';
      }
      renderMapZone();
    });
  }

  function bindZoomButtons(res) {
    var zi = $('#dmZoomIn'), zo = $('#dmZoomOut');
    if (!zi || !zo) return;
    if (res.kind === 'google') { zi.classList.add('hidden'); zo.classList.add('hidden'); return; }
    zi.classList.remove('hidden'); zo.classList.remove('hidden');
    // 缩放会让地图中心不变（只是视野变了），但也可能触发 move：缩放不算用户挪图钉
    zi.onclick = function () { if (mapState) { mapState.relocating = true; setTimeout(function () { if (mapState) mapState.relocating = false; }, 400); } res.api.zoom(1); };
    zo.onclick = function () { if (mapState) { mapState.relocating = true; setTimeout(function () { if (mapState) mapState.relocating = false; }, 400); } res.api.zoom(-1); };
  }

  function locateMe() {
    if (!navigator.geolocation) { toast('GPS is not supported on this device'); return; }
    var btn = $('#dmLocate');
    if (btn) btn.classList.add('busy');
    toast('Finding your location…');
    navigator.geolocation.getCurrentPosition(function (pos) {
      if (btn) btn.classList.remove('busy');
      if (!mapState || mapState.closed) return;
      var c = pos.coords;
      var loc = { lat: c.latitude, lng: c.longitude };
      toast('Pin moved to your current location — adjust if needed');
      // 先更新位置（即使地图还没加载完），再让地图居中；地图移动后 onMapShapeChange 会自动反查地址
      clearTimeout(mapState.geoTimer);
      mapState.geoToken++;       // 作废排队中的旧反查
      mapState.pick = loc;
      mapState.geo = null; mapState.geoText = ''; mapState.addrFrom = 'moved';
      mapState.ev = DM.evaluate(loc, '');
      renderMapZone();
      updateMapAddrText();
      var main = $('#mapAddrMain');
      if (main) main.textContent = 'Looking up address…';
      getMapEngine().then(function (res) {
        if (!mapState || mapState.closed) return;
        if (mapState.ready) {
          // 程序把地图移到 GPS 位置：先屏蔽 move 事件，再直接反查一次（避免 move 事件把刚反查到的地址又作废）
          var locToken = ++mapState.geoToken;
          mapState.busy = true;
          mapState.relocating = true;
          res.api.show(loc, 17);
          setTimeout(function () {
            if (mapState) mapState.relocating = false;
            if (!mapState || mapState.closed || mapState.geoToken !== locToken || mapState.addrFrom !== 'moved') return;
            reverseGeocode();
          }, 450);
          return;
        }
        mapState.relocating = false;
        if (mapState.offline) reverseGeocode();
      });
    }, function (err) {
      if (btn) btn.classList.remove('busy');
      toast(err && err.code === 1 ? 'Location permission denied — please drag the map instead' : 'Could not get your location — please drag the map instead');
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  }

  function endsWithPostcode(text, postcode) {
    var pc = String(postcode || '').toUpperCase().replace(/\s+/g, '');
    var tail = String(text || '').toUpperCase().replace(/[\s,]+$/, '').split(',').pop().replace(/\s+/g, '');
    return tail === pc;
  }

  // 把地址字符串里的邮编换成新的（保留前面的门牌 / 路名 / 镇；没有邮编就补在末尾）
  function swapPostcodeIn(formatted, newPc) {
    var f = String(formatted || '');
    if (!f) return newPc || '';
    if (endsWithPostcode(f, newPc)) return f;
    var re = /[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}/i;
    if (re.test(f)) return f.replace(re, newPc);
    return f + ', ' + newPc;
  }

  // 地图面板上显示地址时：用户一开始填了门牌号 → 用用户的门牌号（不把地图猜的别家门牌 / 街道名当作用户的门牌）
  function showEnteredHouse(a) {
    if (!mapState || !a) return;
    // 只有「用户在地图面板里的门牌框 / 结账页门牌框」里的门牌可以用；没有门牌就显示地址本身
    var entered = (mapState.typedHouse || '').trim() || enteredHouseFor(mapState);
    var mEl = $('#mapAddrMain');
    var shown = shownAddress(a, entered) || (a.formatted || DM.formatAddressFromComponents(a) || '');
    if (mEl && shown) mEl.textContent = shown;
    mapState.shown = shown || '';
  }

  // 把用户的门牌号放进地址字符串：地图那份门牌（或街道中心名）跟用户填的不一样时，换成用户填的
  function shownAddress(a, house) {
    var f = (a.formatted || DM.formatAddressFromComponents(a) || '').trim();
    var h = String(house || '').trim();
    if (!h) return f;
    if (a.line1 && sameText(a.line1, h)) return f;
    if (a.line1 && h.toLowerCase().indexOf(a.line1.toLowerCase()) !== -1) return mergeDetail(f, a.line1, h);  // 「Flat 2, 32」 vs 「32」
    if (a.line1 && a.line1.toLowerCase().indexOf(h.toLowerCase()) !== -1) return mergeDetail(f, a.line1, h);  // 用户只填了门牌「32」，地图是「Flat 2, 32」→ 保留地图的那份
    if (addrHasText(f, h)) return f;
    // 换掉第一段（地图猜的门牌 / 街道中心名），保留后面的路名、镇、邮编
    var parts = f.split(', ');
    if (parts.length > 1 && !/^\s*[A-Z]{1,2}\d/i.test(parts[0])) parts.shift();
    var rest = parts.join(', ');
    if (rest) f = rest;
    else return h;
    return h + ', ' + f;
  }

  // 地址里完全找不到路名/门牌/邮编关键词时，判断它多半只是一个商家名
  function formattedLooksLikeName(fmt) {
    var f = String(fmt || '').trim();
    if (!f) return true;
    if (/\d/.test(f)) return false;                                    // 有门牌 / 邮编
    if (/\b(road|rd|street|st|lane|ln|avenue|ave|close|drive|dr|way|place|pl|gardens|grove|walk|court|crescent|park|hill|row|terrace|square|mews|green|bridge|end)\b/i.test(f)) return false;
    return true;
  }

  function sameText(x, y) {
    return String(x || '').trim().toLowerCase() === String(y || '').trim().toLowerCase();
  }
  // hay 里是否完整包含 needle（按英文单词边界，避免「2」匹配到「12」或「Flat 2」匹配到「Flat 22」）
  function addrHasText(hay, needle) {
    var n = String(needle || '').trim().toLowerCase();
    if (!n) return false;
    var h = String(hay || '').toLowerCase();
    var re = new RegExp('(^|[^0-9a-z])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^0-9a-z])');
    return re.test(h);
  }

  // 把用户填的「门牌/楼层」合并进地址字符串
  function mergeDetail(formatted, line1, detail) {
    if (!detail) return formatted;
    var f = formatted || '';
    if (line1 && f.toLowerCase().indexOf(line1.toLowerCase()) === 0) {
      if (detail.toLowerCase() === line1.toLowerCase()) return f;
      var rest = f.slice(line1.length).replace(/^[\s,]+/, '');
      return rest ? detail + ', ' + rest : detail;
    }
    if (f.toLowerCase().indexOf(detail.toLowerCase()) === -1) {
      return f ? detail + ', ' + f : detail;
    }
    return f;
  }

  function confirmMapPick() {
    if (!mapState || mapState.closed) return;
    var st = mapState;
    if (!st.ready) { toast('The map is still loading — one moment…'); return; }
    // 不要求等反查完成：图钉位置（坐标）+ 用户填的门牌才是最关键的；地址反查慢 / 被限流时用已知地址 + 门牌 + 邮编照样能确认
    if (st.busy) st.busy = false;
    var pick = st.pick;
    var a = st.geo || {};
    var detail = detailValue();

    // 用户没动地图、也没反查到新地址：沿用打开地图时的地址（来自自动完成或上次确认）
    var thin = !a.formatted && !a.line1 && !a.street;
    if (thin && st.base && st.addrFrom !== 'geo-error') {
      a = st.base.address || {};
    }

    // 门牌（「门牌 / 楼层」框）是用户确认门牌位置的依据：
    //  - 地址里门牌跟框里一致 / 框里写得更全（"Flat 2, 32" vs "32"）→ 用框里的
    //  - 地图反查到的是另外的门牌（如用户填 32、地图给 24-25）或没给门牌 → 用框里的门牌 + 图钉处反查到的路名/镇/邮编
    //  - 只有当地址里已经包含框里的内容（如手动填写时框里是整条「Flat 3, 99 Lane」）→ 原样保留
    var geoLine1 = a.line1 || '';
    var rawFmt = (a.formatted || DM.formatAddressFromComponents(a) || '').trim();
    var d = String(detail || '').trim();
    var userLine = '';
    if (d && !addrHasText(rawFmt, d)) userLine = d;
    var postcode = a.postcode || DM.findPostcodeIn(a.formatted || '') || draft.postcode || '';
    var line1 = userLine || geoLine1;
    // OSM/Nominatim 偶尔只给商家名不给路名（比如池塘边的取景点）：这种没路名的地址不用，退回用户填的地址
    if (!userLine && !geoLine1 && !(a.street || '').trim() && formattedLooksLikeName(rawFmt)) formatted = '';
    var formatted = rawFmt;
    if (!formatted && (userLine || draft.house || draft.address)) formatted = userLine || draft.house || draft.address;
    if (userLine) {
      if (geoLine1 && !sameText(userLine, geoLine1)) {
        // 换掉地图那份门牌，其余（街道、镇、邮编）保留
        var parts = formatted.split(', ');
        if (parts.length > 1 && (sameText(parts[0], geoLine1) || !/\d/.test(parts[0] || ''))) parts.shift();
        formatted = parts.join(', ');
      }
      if (!addrHasText(formatted, userLine)) formatted = formatted ? userLine + ', ' + formatted : userLine;
    }
    // 实在没有地址（地图挂了 / 反查失败）：用表单里的地址兜底
    if (!formatted || (!a.line1 && !a.street && !a.formatted)) {
      formatted = ($('#custAddress') && $('#custAddress').value || '').trim() || draft.house || '';
    }
    // 地址最后还没有这个邮编就补上完整的；已经有了就不重复
    if (formatted && postcode && !endsWithPostcode(formatted, postcode)) formatted += ', ' + postcode;
    if (!formatted) { toast('Please wait for the address to load, then try again'); return; }

    // 最终判定：坐标 + 新地址 + 用户填的门牌/邮编
    var placeText = [a.line1, a.street, a.town, a.postcode, a.formatted, detail, postcode].join(' ');
    var ev = DM.evaluate(pick, placeText);

    var finalLine1 = detail || line1 || draft.house || '';
    delivery = {
      lat: Math.round(pick.lat * 1e6) / 1e6, lng: Math.round(pick.lng * 1e6) / 1e6,
      line1: finalLine1, street: a.street || '', town: a.town || '',
      postcode: postcode, formatted: formatted, text: formatted,
      zone: ev.deliverable ? ev.zone : null,
      zoneId: ev.deliverable && ev.zone ? (ev.zone.id || ev.zone.name) : '',
      zoneName: ev.deliverable && ev.zone ? ev.zone.name : '',
      fee: ev.deliverable && ev.zone ? Number(ev.zone.fee || 0) : 0,
      min: ev.deliverable && ev.zone ? Number(ev.zone.min || 0) : 0,
      distanceKm: ev.distanceKm != null ? Math.round(ev.distanceKm * 1000) / 1000 : null,
      deliverable: !!ev.deliverable,
      outMsg: ev.deliverable ? '' : ((ev.reason === 'postcode' && postcode ? 'postcode ' + DM.postcodeOutcode(postcode) + ' is outside our delivery area. ' : '') +
        (ev.distanceKm != null ? 'about ' + DM.fmtDist(ev.distanceKm, MAPS_UNIT) + ' from us; we deliver up to ' + DM.fmtDist(DM.config.maxRadiusKm, MAPS_UNIT) + '.' : '')),
      placeId: st.placeId || '', source: st.source || st.addrFrom || 'map',
      manualFallback: false, verified: true
    };
    if (delivery.postcode) { draft.postcode = delivery.postcode; }
    if (delivery.line1) { draft.house = delivery.line1; }
    draft.manualOpen = false;
    closeMapModal();
    syncAddressUI();
    updateSummary();
    // 图钉拖到别处后就放最上面：确认过的地址 + 费用一眼能看到
    try {
      var m = $('#modalOverlay .checkout-content') || $('#modalOverlay'); if (m && m.scrollTo) m.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) { /* ignore */ }
    if (delivery.deliverable) toast('Location confirmed — ' + (delivery.zone ? delivery.zone.name : 'within delivery area'));
    else toast('Sorry — this location is outside our delivery area');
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
          if (pcNow && pcOld && pcNow !== pcOld) { delivery = null; draft.manualOpen = false; }
        }
        if (orderType === 'delivery') syncAddressUI();
        updateSummary();
      };
    });

    var pc = $('#custPostcode');
    if (pc) {
      pc.addEventListener('input', function () { draft.postcode = pc.value; updateFindBtnState(); });
      pc.addEventListener('change', function () {
        var n = DM.normalizePostcode(pc.value);
        if (n && DM.isValidPostcode(n)) pc.value = n;
        draft.postcode = pc.value;
        updateFindBtnState();
      });
      pc.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); startFind(); } });
    }
    var hs = $('#custHouse');
    if (hs) {
      hs.addEventListener('input', function () { draft.house = hs.value; });
      hs.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); startFind(); } });
    }
    $('#addrFindBtn').onclick = startFind;
    $('#manualToggle').onclick = function () {
      draft.manualOpen = true;
      if (!draft.address && draft.house) draft.address = draft.house;
      syncAddressUI();
      var ca = $('#custAddress'); if (ca) { ca.focus(); }
    };
    $('#manualBack').onclick = function () {
      draft.manualOpen = false;
      syncAddressUI();
      var p = $('#custPostcode'); if (p) p.focus();
    };
    var caInput = $('#custAddress');
    if (caInput) caInput.addEventListener('input', function () { draft.address = caInput.value; });
    var cpInput = $('#custPostcodeManual');
    if (cpInput) cpInput.addEventListener('input', function () { draft.postcode = cpInput.value; });
    $('#manualFindBtn').onclick = startManualFind;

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
          toast(pcVal ? 'Tap "Find my address" and confirm your door location on the map first' : 'Please enter your postcode and tap "Find my address"');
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
            source: delivery.manualFallback ? 'manual' : (delivery.source || 'map'),
            placeId: delivery.placeId || '',
            verified: !delivery.manualFallback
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
      if (!delivery) html += '<div class="sum-note">Enter your postcode and confirm your door on the map to see the delivery fee.</div>';
      else if (!delivery.deliverable) html += '<div class="sum-note bad">Outside our delivery area — please choose <b>Collection</b> or call ' + esc(R.phoneDisplay) + '. You cannot place a delivery order to this address.</div>';
      else if (minShortfall() > 0) html += '<div class="sum-note bad">Minimum order for ' + esc(delivery.zone.name) + ' delivery is ' + money(delivery.zone.min) + ' — add ' + money(minShortfall()) + ' more.</div>';
      else if (delivery.manualFallback) html += '<div class="sum-note warn">Address not on map — the delivery fee will be confirmed by the restaurant.</div>';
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
      if (e.key === 'Escape') { if (mapState) { closeMapModal(); return; } closeModal(); closeDrawer(); closeInfo(); }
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
