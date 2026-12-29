'use strict';
(() => {
  const app = document.querySelector('#app'),
    basket = document.querySelector('#basket'),
    checkout = document.querySelector('#checkout'),
    viewer = document.querySelector('#viewer');
  const photos = {
    pasta: ['Pasta.jpg', 'Dkg', 'CC BY 2.5', 'Pasta assortment'],
    beans: ['Dry beans.jpg', 'QuimGil', 'CC BY-SA 3.0', 'Mixed dried beans'],
    banana: [
      'Bananas from a superstore.jpg',
      'Deborah Tjituka',
      'CC BY-SA 4.0',
      'Bananas in a supermarket',
    ],
    vegetables: [
      'Packaged fruits & vegetables Displayed in a supermarket.jpg',
      'Mothusi Sekhomba',
      'CC BY-SA 4.0',
      'Supermarket produce department',
    ],
    egusi: [
      'Egusi soup and Eba.jpg',
      'Chioma Mbakwe (Tinuke)',
      'CC BY-SA 4.0',
      'Egusi soup and eba',
    ],
    water: [
      'Bottled water in supermarket.JPG',
      'Ivy Main',
      'CC BY-SA 3.0',
      'Bottled water aisle',
    ],
    milk: [
      'Milk at supermarket.jpg',
      'ProjectManhattan',
      'CC0 1.0',
      'Milk aisle',
    ],
    spaghetti: [
      'Spaghetti top.jpg',
      'Popo le Chien',
      'CC0 1.0',
      'Spaghetti pasta',
    ],

    rice: [
      'Uncooked rice.jpg',
      'Daniel Paullll',
      'CC BY-SA 4.0',
      'Uncooked rice',
    ],
    oil: [
      'Cooking oil.jpg',
      'Corn cheese',
      'CC BY-SA 4.0',
      'Cooking oil in a bottle',
    ],
    bread: [
      'Loaves of bread.jpg',
      'Catherine Amia',
      'CC BY-SA 4.0',
      'Bread loaves',
    ],
    eggs: [
      'GroceryStoreEggs.JPG',
      'Raysonho',
      'CC0 1.0',
      'Eggs in a grocery store',
    ],
    drinks: [
      'Drinks in a supermarket fridge.jpg',
      'Wilfredor',
      'CC0 1.0',
      'Beverage department',
    ],
    garri: [
      'Cassava flakes.jpg',
      'Kingaustin07',
      'CC BY-SA 4.0',
      'Cassava flakes (garri)',
    ],

    meal: [
      'Nigerian jollof rice and coleslaw.jpg',
      'See linked file for author',
      'CC BY 4.0',
      'Jollof rice with chicken and coleslaw',
    ],
    grocery: [
      'Supermarket shelves.jpg',
      'Frankie Fouganthin',
      'CC BY-SA 4.0',
      'Supermarket shelves',
    ],
    phone: [
      'Samsung Galaxy (Onyx Black) - Front.jpg',
      'Beamish4',
      'CC BY-SA 4.0',
      'Example Samsung smartphone',
    ],
    repair: [
      'Phone Repair 01.jpg',
      'Amuzujoe',
      'CC BY-SA 4.0',
      'Phone repair work',
    ],
    charger: [
      'MobileUsbCharger.jpg',
      'Jan airon securata',
      'CC BY-SA 3.0',
      'USB charger',
    ],
    chicken: [
      'Raw chicken for sale.jpg',
      'ProjectManhattan',
      'CC BY-SA 3.0',
      'Raw chicken for sale',
    ],
    beef: ['Raw beef.jpg', 'Halima Waziri', 'CC BY-SA 4.0', 'Raw beef'],
    fish: [
      'Mackerel (Scomber scombrus).jpg',
      'Vincent van Zeijst',
      'CC BY-SA 3.0',
      'Mackerel at a market',
    ],
  };
  const stores = {
    bosal: {
      name: 'BOSAL Store',
      tag: 'Restaurant & supermarket',
      address: 'Hilltop Gate, University of Nigeria, Nsukka',
      sections: ['Supermarket', 'Restaurant'],
    },
  };
  const esc = (v) =>
    String(v ?? '').replace(
      /[&<>"']/g,
      (c) =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;',
        })[c],
    );
  const source = (p) =>
    'https://commons.wikimedia.org/wiki/File:' +
    encodeURIComponent(p[0].replaceAll(' ', '_'));
  const image = (p, w) =>
    'https://commons.wikimedia.org/wiki/Special:FilePath/' +
    encodeURIComponent(p[0].replaceAll(' ', '_')) +
    '?width=' +
    w;
  function photoHTML(k) {
    const p = photos[k];
    if (!p)
      return '<div class="photo-placeholder"><span class="placeholder-mark" aria-hidden="true">B</span><small>Photo coming soon</small></div>';
    return (
      '<button class="photo-button" data-photo="' +
      k +
      '" aria-label="Enlarge reference photo"><img class="photo" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="' +
      esc(image(p, 640)) +
      '" alt="' +
      esc(p[3]) +
      '"></button><a class="credit" href="' +
      esc(source(p)) +
      '" target="_blank" rel="noopener">Illustrative reference · ' +
      esc(p[1] + ' · ' + p[2]) +
      '</a>'
    );
  }
  const id='bosal';
  let section = id ? stores[id].sections[0] : '',
    category = 'All',
    query = '',
    sort = 'featured',
    limit = 24,
    items = [],
    cart = {},
    order = null,
    delivery = null,
    method = '',
    proofURL = null;
  async function openPhotoGallery(button, key) {
    const selected = photos[key];
    const fallback = () => {
      document.querySelector('#fullphoto').src = image(selected, 1280);
      document.querySelector('#fullphoto').alt = selected[3];
      document.querySelector('#credit').textContent =
        selected[3] +
        ' · ' +
        selected[1] +
        ' · ' +
        selected[2] +
        ' · reference only';
      document.querySelector('#source').href = source(selected);
      if (!viewer.open) viewer.showModal();
    };
    try {
      const clicked = button.querySelector('img');
      if (!clicked || !clicked.naturalWidth) {
        fallback();
        return;
      }
      const { default: PhotoSwipe } =
        await import('/vendor/photoswipe/photoswipe.esm.min.js');
      const gallery = button.closest('.grid') || app;
      const buttons = [
        ...gallery.querySelectorAll('button[data-photo]'),
      ].filter((b) => {
        const im = b.querySelector('img');
        return im && im.naturalWidth > 0;
      });
      const seen = new Set();
      const slides = buttons
        .filter((b) => {
          if (seen.has(b.dataset.photo)) return false;
          seen.add(b.dataset.photo);
          return true;
        })
        .map((b) => {
          const p = photos[b.dataset.photo],
            im = b.querySelector('img');
          return {
            key: b.dataset.photo,
            src: image(p, 1280),
            msrc: im.currentSrc || im.src,
            width: 1280,
            height: Math.max(
              1,
              Math.round((1280 * im.naturalHeight) / im.naturalWidth),
            ),
            alt: p[3],
            credit: p[1] + ' · ' + p[2],
            source: source(p),
          };
        });
      const index = slides.findIndex((s) => s.key === key);
      if (index < 0) {
        fallback();
        return;
      }
      const pswp = new PhotoSwipe({
        dataSource: slides,
        index,
        showHideAnimationType: 'none',
        loop: false,
      });
      pswp.on('uiRegister', () => {
        pswp.ui.registerElement({
          name: 'source-caption',
          order: 9,
          isButton: false,
          appendTo: 'root',
          onInit: (el, ps) => {
            el.className = 'pswp-source-caption';
            const update = () => {
              const d = ps.currSlide?.data;
              if (!d) return;
              el.replaceChildren();
              const link = document.createElement('a');
              link.href = d.source;
              link.target = '_blank';
              link.rel = 'noopener noreferrer';
              link.textContent =
                d.alt + ' · ' + d.credit + ' · illustrative reference';
              el.append(link);
            };
            ps.on('change', update);
            update();
          },
        });
      });
      pswp.init();
    } catch {
      fallback();
    }
  }
  function bosalPhoto(p) {
    const n = p.name.toLowerCase(),
      cat = p.category.toLowerCase();
    if (p.section === 'restaurant') {
      if (/jollof/.test(n)) return 'meal';
      if (/egusi soup/.test(n)) return 'egusi';
      if (/bottled water/.test(n)) return 'water';
      if (/cola|malt|drink|juice/.test(n)) return 'drinks';
      return null;
    }
    if (/^(long grain|parboiled) rice/.test(n)) return 'rice';
    if (/^(brown|white) beans/.test(n)) return 'beans';
    if (/garri/.test(n)) return 'garri';
    if (/spaghetti|macaroni/.test(n)) return 'pasta';
    if (/cooking oil/.test(n)) return 'oil';
    if (/bread loaf|sliced wheat bread|bread rolls/.test(n)) return 'bread';
    if (n === 'eggs') return 'eggs';
    if (/milk/.test(n)) return 'milk';
    if (/banana/.test(n)) return 'banana';
    if (cat === 'fresh produce') return 'vegetables';
    if (/water/.test(n)) return 'water';
    if (/^(drinks & water|soft drinks & treats)$/.test(cat)) return 'drinks';
    return null;
  }
  const departmentArt = {
    rice: '<svg viewBox="0 0 48 44" width="66" height="60" aria-hidden="true"><path d="M8 18h32l-3 15H11L8 18Z" fill="#e3c38e" stroke="#8a6039" stroke-width="1.5"/><path d="M11 18c2-8 10-10 13-10s11 2 13 10" fill="#faf2dc" stroke="#8a6039" stroke-width="1.5"/><path d="M18 14l3 1m6-3 3 2m-5 3 2 1" stroke="#ae854c" stroke-width="1.5" stroke-linecap="round"/></svg>',
    vegetables:
      '<svg viewBox="0 0 48 44" width="66" height="60" aria-hidden="true"><path d="M24 13c-8-8-19-1-17 11 1 8 7 15 17 13 10 2 16-5 17-13 2-12-9-19-17-11Z" fill="#b34443" stroke="#87302d" stroke-width="1.4"/><path d="M24 13q-2-9 2-12m-1 9q7-11 15-6-3 8-15 6" stroke="#456340" fill="#78975b" stroke-width="1.8"/></svg>',
    bread:
      '<svg viewBox="0 0 48 44" width="66" height="60" aria-hidden="true"><path d="M8 33V18c0-13 32-13 32 0v15Z" fill="#d1a063" stroke="#916339" stroke-width="1.5"/><path d="M15 16l5-3m4 3 5-3m4 3 3-2" stroke="#f5dfb5" stroke-width="3" stroke-linecap="round"/><path d="M13 30h22" stroke="#a77645" stroke-width="1.5"/></svg>',
    drinks:
      '<svg viewBox="0 0 48 44" width="66" height="60" aria-hidden="true"><path d="M13 9h8v7l4 5v16H9V21l4-5Z" fill="#91a56c" stroke="#496440" stroke-width="1.5"/><rect x="12" y="6" width="10" height="5" rx="1" fill="#456340"/><rect x="12" y="23" width="10" height="8" fill="#faf1d9"/><rect x="29" y="16" width="12" height="21" rx="3" fill="#bd5d54" stroke="#8c3836" stroke-width="1.5"/><path d="M31 19h8m-8 15h8" stroke="#f5d5c4" stroke-width="2"/></svg>',
    home: '<svg viewBox="0 0 48 44" width="66" height="60" aria-hidden="true"><path d="M7 23 24 8l17 15v15H7Z" fill="#dec4a4" stroke="#85624b" stroke-width="1.5"/><path d="M18 38V25h12v13" fill="#f9eddb" stroke="#85624b" stroke-width="1.5"/><path d="m4 24 20-18 20 18" stroke="#821c35" stroke-width="3" fill="none" stroke-linejoin="round"/></svg>',
    meal: '<svg viewBox="0 0 48 44" width="66" height="60" aria-hidden="true"><ellipse cx="24" cy="27" rx="20" ry="12" fill="#faf1db" stroke="#ae895d" stroke-width="1.5"/><ellipse cx="24" cy="27" rx="13" ry="7" fill="#cb854c"/><path d="M15 25l5-3 4 4 6-3 3 4" stroke="#f5cf93" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M17 15c-4-4 2-7 0-11m9 10c-4-4 2-7 0-11m9 12c-4-4 2-7 0-11" stroke="#8b6046" stroke-width="1.6" stroke-linecap="round" fill="none"/></svg>',
  };
  const featured = [
    ['Rice, Pasta & Grains', 'Pantry staples', 'rice', 'tone-gold'],
    ['Fresh Produce', 'Fruit & vegetables', 'vegetables', 'tone-green'],
    ['Breakfast & Dairy', 'Breakfast & dairy', 'bread', 'tone-cream'],
    ['Drinks & Water', 'Drinks & water', 'drinks', 'tone-sage'],
    ['Home & Cleaning', 'Home essentials', null, 'tone-rose'],
    ['Restaurant', 'Restaurant menu', 'meal', 'tone-wine'],
  ];
  const icon = {
    leaf: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14Z"/><path d="M5 19 13 11"/></svg>',
    pot: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10h16v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5v-5Z"/><path d="M2 10h20M9 6c0-2 2-2 2-4m3 4c0-2 2-2 2-4"/></svg>',
    bike: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5.5" cy="17" r="3.5"/><circle cx="18.5" cy="17" r="3.5"/><path d="M5.5 17 9 9h6l3.5 8M12 17l-3-8m6 0 1.5-3H19"/></svg>',
    card: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6 15h4"/></svg>',
    clock: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    pin: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    phone: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2"/></svg>',
  };
  function openNow() {
    const d = new Date(),
      m = d.getHours() * 60 + d.getMinutes();
    return m >= 450 && m < 1380;
  }
  function storePage() {
    document.title = 'BOSAL Store | Supermarket & Restaurant, Nsukka';
    basket.hidden = false;
    const storeCount = items.filter((p) => p.section === 'Supermarket').length,
      mealCount = items.filter((p) => p.section === 'Restaurant').length;
    const open = openNow();
    app.innerHTML =
      '<section class="hero"><div class="hero-copy"><span class="status-pill ' +
      (open ? 'is-open' : 'is-closed') +
      '"><span class="dot" aria-hidden="true"></span>' +
      (open ? 'Open now' : 'Closed now') +
      ' · 7:30 AM – 11:00 PM</span><h1>Good food.<br><em>Everyday essentials.</em></h1><p class="lead">From the kitchen to your cupboard. Fresh groceries, household favourites and hot Nigerian meals from BOSAL at Hilltop Gate, UNN.</p><div class="hero-actions"><a class="btn" href="#catalog" data-nav="Supermarket">Shop groceries <span aria-hidden="true">→</span></a><a class="btn secondary" href="#catalog" data-nav="Restaurant">Explore the menu</a></div><dl class="hero-stats"><div><dt>' +
      storeCount +
      '</dt><dd>supermarket items</dd></div><div><dt>' +
      mealCount +
      '</dt><dd>restaurant dishes</dd></div><div><dt>7 days</dt><dd>a week at Hilltop</dd></div></dl></div><div class="hero-art bosal-hero-brand"><figure class="hero-photo"><img src="/hero-meals.webp" width="1280" height="853" alt="Jollof rice with grilled chicken and plantain, egusi soup with eba and peppered beef" fetchpriority="high" decoding="async"><figcaption>Illustrative food styling · AI-generated image</figcaption></figure><div class="brand-panel"><img class="hero-official-logo" src="/bosal-logo.webp" alt="Official BOSAL Stores &amp; Restaurant logo" width="180" height="123" decoding="async"><div class="brand-rule"></div><p class="brand-slogan">Think quality.<br>Think BOSAL.</p><p class="brand-subtitle">Groceries • Restaurant • Delivery enquiries</p><a class="brand-phone" href="tel:+2349063866923">Call BOSAL: 09063866923</a></div></div></section>' +
      '<section class="perks" aria-label="Why shop at BOSAL"><div class="perk">' +
      icon.leaf +
      '<div><strong>Fresh every day</strong><span>Produce, bread and dairy</span></div></div><div class="perk">' +
      icon.pot +
      '<div><strong>Hot Nigerian meals</strong><span>Jollof, soups, grills</span></div></div><div class="perk">' +
      icon.bike +
      '<div><strong>Delivery enquiries</strong><span>Fees confirmed by BOSAL</span></div></div><div class="perk">' +
      icon.card +
      '<div><strong>Transfer, POS or cash</strong><span>Planned payment options</span></div></div></section>' +
      '<section class="department-block" aria-labelledby="dept-title"><div class="section-heading"><div><span class="eyebrow">Find what you need</span><h2 id="dept-title">Shop by department</h2></div><a class="text-link" href="#catalog" data-nav="Supermarket">View all groceries →</a></div><div class="departments" id="department-links"></div></section>' +
      '<section class="promo-pair" aria-label="Featured"><a class="promo promo-kitchen" href="#catalog" data-nav="Restaurant"><div class="promo-copy"><span class="eyebrow">From the BOSAL kitchen</span><h2>Hot meals, made the Nigerian way.</h2><p>Jollof and fried rice, soups and swallow, grills and breakfast pastries.</p><span class="btn light">See the menu →</span></div><img src="/hero-meals.webp" alt="" loading="lazy" decoding="async" width="1280" height="853"></a><a class="promo promo-pantry" href="#catalog" data-nav="Supermarket" data-cat="Rice, Pasta & Grains"><div class="promo-copy"><span class="eyebrow">Stock up the cupboard</span><h2>Rice, oil, beans &amp; more.</h2><p>Everyday pantry staples for the family and the hostel.</p><span class="btn">Shop pantry →</span></div><img src="/grocery-basket.webp" alt="" loading="lazy" decoding="async" width="800" height="800"></a></section>' +
      '<section id="catalog" aria-labelledby="catalog-heading"><div class="section-heading catalog-heading"><div><span class="eyebrow">The BOSAL market</span><h2 id="catalog-heading">Supermarket</h2></div><div class="tabs department-tabs" id="sections" aria-label="Departments"></div></div><div class="catalog-layout"><aside class="category-panel"><h3>Categories</h3><div class="tabs categories" id="categories" aria-label="Product categories"></div></aside><div class="catalog-content"><div class="tools catalog-tools"><label class="search-wrap"><span class="sr-only">Search the catalogue</span><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg><input id="query" type="search" placeholder="Search rice, drinks, meals…"></label><select id="sort" aria-label="Sort items"><option value="featured">Featured</option><option value="az">Name A–Z</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></div><p id="count" aria-live="polite"></p><div class="grid catalog" id="products"></div><div class="more-wrap"><button id="more" class="secondary action">Load more products</button></div></div></div></section>' +
      '<section class="delivery-strip"><div class="delivery-intro"><span class="eyebrow">From store to door</span><h2>See how delivery will work.</h2><p>Try the sample basket, rider dispatch and camera-based proof of delivery. This is a simulation — no real orders yet.</p><div class="delivery-actions"><button id="try-delivery" class="btn light">Open basket</button><a class="btn ghost" href="/delivery/">Delivery demo →</a></div><div id="delivery-zones" class="delivery-zones"></div></div><ol class="steps"><li><span>1</span><strong>Fill your basket</strong><small>Groceries and meals together</small></li><li><span>2</span><strong>BOSAL confirms</strong><small>Availability and delivery fee</small></li><li><span>3</span><strong>Rider delivers</strong><small>With photo proof at your door</small></li></ol></section>' +
      '<section class="visit" aria-labelledby="visit-title"><div><span class="eyebrow">Visit the store</span><h2 id="visit-title">Find us at Hilltop Gate.</h2><ul class="visit-list"><li>' +
      icon.pin +
      '<span>Hilltop Gate, University of Nigeria, Nsukka, Enugu State</span></li><li>' +
      icon.clock +
      '<span>Open daily, 7:30 AM – 11:00 PM</span></li><li>' +
      icon.phone +
      '<span><a href="tel:+2349063866923">09063866923</a> · <a href="tel:+2349046725725">09046725725</a></span></li></ul></div><div class="visit-card"><p class="brand-slogan">Think quality.<br>Think BOSAL.</p><a class="btn" href="tel:+2349063866923">Call the store</a></div></section>' +
      '<p class="catalog-note">Displayed prices are preview prices. Reference photos are labeled; merchant photographs will appear when uploaded. Availability and prices must be confirmed before launch.</p>';
    const dept = document.querySelector('#department-links');
    dept.innerHTML = featured
      .filter(([cat]) =>
        cat === 'Restaurant'
          ? items.some((p) => p.section === 'Restaurant')
          : items.some(
              (p) => p.section === 'Supermarket' && p.category === cat,
            ),
      )
      .map(([cat, label, key, tone]) => {
        const n =
          cat === 'Restaurant'
            ? mealCount
            : items.filter((p) => p.category === cat).length;
        return (
          '<a href="#catalog" class="department-tile ' +
          tone +
          '" data-nav="' +
          (cat === 'Restaurant' ? 'Restaurant' : 'Supermarket') +
          '" data-cat="' +
          esc(cat === 'Restaurant' ? 'All' : cat) +
          '"><span class="dept-photo">' +
          (departmentArt[key||'home'] || departmentArt.home) +
          '</span><strong>' +
          esc(label) +
          '</strong><small>' +
          n +
          ' items</small><span aria-hidden="true" class="dept-arrow">→</span></a>'
        );
      })
      .join('');
    document.querySelector('#query').addEventListener('input', (e) => {
      query = e.target.value;
      limit = 24;
      render();
    });
    document.querySelector('#sort').addEventListener('change', (e) => {
      sort = e.target.value;
      render();
    });
    document.querySelector('#more').onclick = () => {
      limit += 24;
      render();
    };
    document.querySelector('#try-delivery').onclick = openCart;
    render();
  }
  function productPhoto(p) {
    if (p.imageVersion)
      return (
        '<button class="photo-button" data-merchant-photo="' +
        esc(p.id) +
        '" aria-label="View ' +
        esc(p.name) +
        ' photograph"><img class="photo" loading="lazy" decoding="async" src="/api/image/' +
        encodeURIComponent(p.id) +
        '?v=' +
        encodeURIComponent(p.imageVersion) +
        '" alt="' +
        esc(p.name) +
        '"></button><span class="credit">Merchant photograph</span>'
      );
    if (p.photo) return photoHTML(p.photo);
    return (
      '<div class="photo-placeholder"><span class="placeholder-mark" aria-hidden="true">' +
      esc(p.icon || p.name.charAt(0).toUpperCase()) +
      '</span><small>Photo coming soon</small></div>'
    );
  }
  function render() {
    const s = stores[id],
      group = items.filter((p) => p.section === section),
      cats = ['All', ...new Set(group.map((p) => p.category))];
    if (!cats.includes(category)) category = 'All';
    document.querySelector('#catalog-heading').textContent =
      section === 'Restaurant' ? 'Restaurant menu' : 'Supermarket';
    document.querySelector('#sections').innerHTML = s.sections
      .map(
        (v) =>
          '<button class="' +
          (section === v ? 'active' : 'secondary') +
          '" data-section="' +
          esc(v) +
          '" aria-pressed="' +
          (section === v) +
          '">' +
          esc(v) +
          '</button>',
      )
      .join('');
    document.querySelector('#categories').innerHTML = cats
      .map(
        (v) =>
          '<button class="' +
          (category === v ? 'active' : 'secondary') +
          '" data-category="' +
          esc(v) +
          '" aria-pressed="' +
          (category === v) +
          '">' +
          esc(v === 'All' ? 'All products' : v) +
          '<span>' +
          (v === 'All'
            ? group.length
            : group.filter((p) => p.category === v).length) +
          '</span></button>',
      )
      .join('');
    let matched = group.filter(
      (p) =>
        (category === 'All' || p.category === category) &&
        (p.name + ' ' + p.category + ' ' + (p.description || ''))
          .toLowerCase()
          .includes(query.toLowerCase()),
    );
    if (sort === 'az') matched.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'low')
      matched.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    if (sort === 'high')
      matched.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    document.querySelector('#count').textContent =
      Math.min(matched.length, limit) +
      ' of ' +
      matched.length +
      ' products' +
      (category === 'All' ? '' : ' · ' + category);
    document.querySelector('#products').innerHTML =
      matched
        .slice(0, limit)
        .map(
          (p) =>
            '<article class="card"><div class="product-media">' +
            productPhoto(p) +
            (p.stock === 0
              ? '<span class="stock-tag">Out of stock</span>'
              : '') +
            '</div><div class="cardbody"><small class="product-category">' +
            esc(p.category) +
            '</small><h3>' +
            esc(p.name) +
            '</h3><small class="unit">' +
            esc(p.unit || 'per item') +
            '</small><div class="product-action"><p class="price">' +
            (p.price == null
              ? 'On request'
              : '₦' + Number(p.price).toLocaleString('en-NG')) +
            '</p><button class="add-btn' +
            (cart[p.id] ? ' in-cart' : '') +
            '" data-add="' +
            esc(p.id) +
            '" aria-label="Add ' +
            esc(p.name) +
            ' to basket" ' +
            (p.stock === 0 ? 'disabled' : '') +
            '>' +
            (p.stock === 0
              ? 'Unavailable'
              : cart[p.id]
                ? 'Add more (' + cart[p.id] + ')'
                : '+ Add') +
            '</button></div></div></article>',
        )
        .join('') ||
      '<div class="empty-state"><h3>No products found</h3><p>Try another search or category.</p><button id="clear-search" class="secondary">Clear filters</button></div>';
    document.querySelector('#more').hidden = matched.length <= limit;
    badge();
  }
  function badge() {
    const count = Object.values(cart).reduce((a, b) => a + b, 0);
    basket.innerHTML =
      '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2"/><circle cx="10" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/></svg><span class="basket-label">Basket</span><span class="basket-count">' +
      count +
      '</span>';
    basket.classList.toggle('has-items', count > 0);
    basket.setAttribute('aria-label', 'Open basket, ' + count + ' items');
    try {
      sessionStorage.setItem('bosal-retail-cart', JSON.stringify(cart));
    } catch {}
  }
  function resetProof() {
    if (proofURL) URL.revokeObjectURL(proofURL);
    proofURL = null;
  }
  function openCart() {
    if (!id) return;
    renderCart();
    if (!checkout.open) checkout.showModal();
  }

  const naira = (n) => '₦' + Number(n).toLocaleString('en-NG');
  // Delivery areas and fees come from the owner dashboard, never hardcoded here.
  function deliveryChoices() {
    const list = [];
    if (delivery && delivery.enabled !== false)
      for (const z of delivery.zones || [])
        list.push({
          label: 'Delivery — ' + z.name,
          hint: z.fee === null ? 'fee on enquiry' : naira(z.fee),
          fee: z.fee,
        });
    list.push({ label: 'Store pickup', hint: 'no fee', fee: 0 });
    return list;
  }
  function renderDeliveryZones() {
    const box = document.querySelector('#delivery-zones');
    if (!box) return;
    if (!delivery) {
      box.innerHTML = '';
      return;
    }
    if (delivery.enabled === false) {
      box.innerHTML =
        '<p class="delivery-zones-note">Delivery is paused at the moment — collect your order at the store.</p>';
      return;
    }
    const zones = delivery.zones || [];
    const extras = [];
    if (delivery.minOrder != null)
      extras.push('Smallest delivery order: ' + naira(delivery.minOrder));
    if (delivery.freeFrom != null)
      extras.push('Free delivery from ' + naira(delivery.freeFrom));
    if (delivery.prepNote) extras.push(esc(delivery.prepNote));
    if (delivery.note) extras.push(esc(delivery.note));
    box.innerHTML =
      (zones.length
        ? '<ul class="delivery-zone-list">' +
          zones
            .map(
              (z) =>
                '<li><span>' +
                esc(z.name) +
                '</span><strong>' +
                (z.fee === null ? 'On enquiry' : naira(z.fee)) +
                '</strong></li>',
            )
            .join('') +
          '</ul>'
        : '') +
      (extras.length
        ? '<p class="delivery-zones-note">' + extras.join(' · ') + '</p>'
        : '');
  }

  function renderCart() {
    const selected = items.filter((p) => cart[p.id]);
    const total = selected.reduce(
      (n, p) => n + (p.price == null ? 0 : p.price * cart[p.id]),
      0,
    );
    document.querySelector('#carttotal').textContent =
      'Estimated subtotal: ₦' +
      total.toLocaleString('en-NG') +
      (selected.some((p) => p.price == null) ? ' + unpriced items' : '');
    document.querySelector('#cartlines').innerHTML =
      selected
        .map(
          (p) =>
            '<div class="line"><span>' +
            esc(p.name) +
            '<br><small>' +
            esc(p.unit || '') +
            (p.price == null
              ? ' · Price on request'
              : ' · ₦' + Number(p.price).toLocaleString('en-NG') + ' each') +
            '</small></span><span><button data-minus="' +
            p.id +
            '">−</button> ' +
            cart[p.id] +
            ' <button data-plus="' +
            p.id +
            '">+</button></span></div>',
        )
        .join('') || '<p>Your sample basket is empty.</p>';
    const j = document.querySelector('#journey');
    const choices = deliveryChoices();
    const chosen = choices.find((c) => c.label === method) || choices[0];
    const freeApplied =
      chosen.fee !== null &&
      chosen.fee > 0 &&
      delivery &&
      delivery.freeFrom != null &&
      total >= delivery.freeFrom;
    const fee = chosen.fee === null ? null : freeApplied ? 0 : chosen.fee;
    const belowMinimum =
      chosen.fee !== 0 &&
      delivery &&
      delivery.minOrder != null &&
      total < delivery.minOrder;
    if (!order) {
      j.innerHTML =
        (id === 'bosal'
          ? '<p><button id="bosal-dispatch" ' +
            (!selected.length ? 'disabled' : '') +
            '>Send basket to delivery control centre</button></p>'
          : '') +
        '<p>Test data only. No contact details required.</p><div class="tools"><select id="method" aria-label="Delivery method">' +
        choices
          .map(
            (c, i) =>
              '<option value="' +
              i +
              '"' +
              (c === chosen ? ' selected' : '') +
              '>' +
              esc(c.label) +
              ' \u00b7 ' +
              esc(c.hint) +
              '</option>',
          )
          .join('') +
        '</select><button id="start-order" ' +
        (!selected.length ? 'disabled' : '') +
        '>Create sample order</button></div>' +
        '<p class="cart-fee">' +
        (fee === null
          ? 'Delivery fee for this area is agreed with you before the rider leaves.'
          : 'Delivery fee: ' +
            naira(fee) +
            (freeApplied ? ' (free at this order value)' : '') +
            ' \u00b7 Estimated total: \u20a6' +
            (total + fee).toLocaleString('en-NG')) +
        (belowMinimum
          ? '<br>Add ' +
            naira(delivery.minOrder - total) +
            ' more to reach the smallest delivery order.'
          : '') +
        '</p>';
      const picker = j.querySelector('#method');
      if (picker)
        picker.onchange = () => {
          method = choices[Number(picker.value)]?.label || '';
          renderCart();
        };
      return;
    }
    const steps = order.repair
      ? [
          'Order received',
          'Rider dispatched for collection',
          'Device collected',
          'Repair completed',
          'Out for return',
          'Delivered',
        ]
      : ['Order received', 'Preparing order', 'Out for delivery', 'Delivered'];
    const last = steps.length - 1;
    j.innerHTML =
      '<div class="step"><strong>' +
      esc(order.ref) +
      '</strong><p>' +
      esc(steps[order.stage]) +
      '</p><small>Simulation only · ' +
      esc(order.method) +
      '</small></div>' +
      steps
        .map(
          (s, i) =>
            '<div class="line"><span>' +
            esc(s) +
            '</span><small>' +
            (i <= order.stage ? '✓' : 'Pending') +
            '</small></div>',
        )
        .join('');
    if (order.stage < last - 1) {
      j.innerHTML +=
        '<button id="advance" class="action">Simulate next stage</button>';
      return;
    }
    if (order.stage === last) {
      j.innerHTML +=
        '<p>Sample delivery completed. Photo was kept only in this browser session.</p><button id="new-order">Start another demo</button>';
      return;
    }
    j.innerHTML +=
      '<p>Capture the package at the point of delivery. Do not photograph faces, IDs or private spaces.</p><label><input type="checkbox" id="consent"> I have permission to capture this sample package.</label><p><input id="camera" type="file" accept="image/*" capture="environment"></p><img id="proof" class="proof" alt="Local proof preview" hidden><p id="photo-status" role="status"></p><button id="complete" disabled>Complete sample delivery</button>';
    const camera = document.querySelector('#camera'),
      consent = document.querySelector('#consent'),
      complete = document.querySelector('#complete');
    const ready = () => (complete.disabled = !(consent.checked && proofURL));
    camera.onchange = () => {
      resetProof();
      const f = camera.files[0];
      if (f && f.type.startsWith('image/') && f.size <= 15 * 1024 * 1024) {
        proofURL = URL.createObjectURL(f);
        const im = document.querySelector('#proof');
        im.src = proofURL;
        im.hidden = false;
        document.querySelector('#photo-status').textContent =
          'Photo preview ready; nothing is uploaded.';
      } else {
        document.querySelector('#proof').hidden = true;
        document.querySelector('#photo-status').textContent =
          'Choose an image up to 15 MB.';
      }
      ready();
    };
    consent.onchange = ready;
  }
  document.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-nav]');
    if (nav && document.querySelector('#catalog')) {
      section = nav.dataset.nav;
      category = nav.dataset.cat || 'All';
      query = '';
      limit = 24;
      document.querySelector('#query').value = '';
      render();
      return;
    }
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.merchantPhoto) {
      const p = items.find((x) => x.id === d.merchantPhoto);
      if (!p) return;
      document.querySelector('#fullphoto').src =
        '/api/image/' +
        encodeURIComponent(p.id) +
        '?v=' +
        encodeURIComponent(p.imageVersion);
      document.querySelector('#fullphoto').alt = p.name;
      document.querySelector('#credit').textContent =
        'Merchant photograph · ' + p.name;
      document.querySelector('#source').hidden = true;
      viewer.showModal();
      return;
    }
    if (b.id === 'clear-search') {
      query = '';
      category = 'All';
      document.querySelector('#query').value = '';
      render();
      return;
    }
    if (d.photo) {
      document.querySelector('#source').hidden = false;
      openPhotoGallery(b, d.photo);
      return;
    }
    if (d.section) {
      section = d.section;
      category = 'All';
      limit = 24;
      render();
    } else if (d.category) {
      category = d.category;
      limit = 24;
      render();
    } else if (d.add !== undefined) {
      if (order) {
        openCart();
        return;
      }
      const p = items.find((x) => x.id === d.add);
      if (
        !p ||
        p.stock === 0 ||
        (p.stock !== null &&
          p.stock !== undefined &&
          (cart[d.add] || 0) >= p.stock)
      )
        return;
      cart[d.add] = (cart[d.add] || 0) + 1;
      b.textContent = 'Add more (' + cart[d.add] + ')';
      b.classList.add('in-cart');
      basket.classList.remove('bump');
      void basket.offsetWidth;
      basket.classList.add('bump');
      badge();
    } else if (d.plus !== undefined && !order) {
      const p = items.find((x) => x.id === d.plus);
      if (
        !p ||
        (p.stock !== null &&
          p.stock !== undefined &&
          (cart[d.plus] || 0) >= p.stock)
      )
        return;
      cart[d.plus] = (cart[d.plus] || 0) + 1;
      renderCart();
      render();
    } else if (d.minus !== undefined && !order) {
      cart[d.minus] = Math.max(0, (cart[d.minus] || 0) - 1);
      renderCart();
      render();
    } else if (b.id === 'bosal-dispatch') {
      const data = items
        .filter((p) => cart[p.id])
        .map((p) => ({ name: p.name, qty: cart[p.id], price: p.price }));
      if (data.length) {
        try {
          sessionStorage.setItem('bosal-demo-basket', JSON.stringify(data));
        } catch {}
        location.href = '/delivery/';
      }
    } else if (b.id === 'start-order') {
      order = {
        ref: 'DEMO-' + Math.random().toString(36).slice(2, 9).toUpperCase(),
        stage: 0,
        repair: items.some((p) => cart[p.id] && p.section === 'Phone Repairs'),
        method: method || deliveryChoices()[0].label,
      };
      renderCart();
    } else if (b.id === 'advance') {
      order.stage++;
      renderCart();
    } else if (
      b.id === 'complete' &&
      proofURL &&
      document.querySelector('#consent').checked
    ) {
      order.stage++;
      resetProof();
      renderCart();
    } else if (b.id === 'new-order') {
      order = null;
      cart = {};
      resetProof();
      renderCart();
      render();
    }
  });
  basket.onclick = openCart;
  const head = document.querySelector('header');
  const onScroll = () =>
    head && head.classList.toggle('scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  document.querySelector('#close-checkout').onclick = () => checkout.close();
  document.querySelector('#close-viewer').onclick = () => viewer.close();
  document.addEventListener(
    'error',
    (e) => {
      if (
        e.target instanceof HTMLImageElement &&
        e.target.classList.contains('photo')
      ) {
        const text = document.createElement('div');
        text.className = 'photo-placeholder';
        text.textContent = 'Photo unavailable';
        e.target.replaceWith(text);
      }
    },
    true,
  );
  async function init() {
    try {
      const r = await fetch('/api/catalog', { cache: 'no-store' });
      if (!r.ok) throw Error('Catalogue unavailable');
      const j = await r.json();
      if (!Array.isArray(j.offerings)) throw Error('Invalid catalogue');
      items = j.offerings.map((p) => ({
        ...p,
        section: p.section === 'restaurant' ? 'Restaurant' : 'Supermarket',
        photo: bosalPhoto(p),
      }));
      delivery = j.delivery || null;
      try {
        const saved = JSON.parse(
          sessionStorage.getItem('bosal-retail-cart') || '{}',
        );
        for (const p of items) {
          const q = saved[p.id];
          if (Number.isInteger(q) && q > 0 && p.stock !== 0)
            cart[p.id] = Math.min(q, p.stock ?? 999, 999);
        }
      } catch {}
      storePage();
      renderDeliveryZones();
    } catch {
      app.replaceChildren();
      const h = document.createElement('h1');
      h.textContent = 'BOSAL Store';
      const p = document.createElement('p');
      p.textContent =
        'The catalogue is temporarily unavailable. Please refresh to try again.';
      app.append(h, p);
    }
  }
  init();
})();
