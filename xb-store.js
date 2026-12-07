/* 岫本 APP：共用資料（存在這支手機的 localStorage）
   商品目錄、購物車、訂單。每一頁都讀同一份，所以商店加的東西購物車看得到，結帳後訂單也查得到。
   原型：不連任何伺服器、不會真的扣款。 */
(function () {
  var KEY = 'xiuben.store.v1';
  var BOTTLES = [
    { no: 'No.01', name: '清嵐', eff: '宣竅清息', img: 'img/bottle1.webp' },
    { no: 'No.02', name: '玉容', eff: '養榮潤色', img: 'img/bottle2.webp' },
    { no: 'No.03', name: '潤金', eff: '潤肺生津', img: 'img/bottle3.webp' },
    { no: 'No.04', name: '棲月', eff: '寧心安神', img: 'img/bottle4.webp' }
  ];
  // 商品：id → 名稱、規格、單價、圖
  var CAT = {};
  BOTTLES.forEach(function (b, i) {
    CAT['b' + i] = { name: b.name + '補充瓶', sub: b.no + '・一瓶', price: 240, img: b.img, page: 'Single.html?i=' + i };
    CAT['b' + i + 'x4'] = { name: b.name + '補充瓶', sub: b.no + '・同款四瓶', price: 880, img: b.img, page: 'Single.html?i=' + i };
  });
  CAT.box = { name: '四瓶綜合盒', sub: '單次購買', price: 880, img: 'img/box.webp', page: 'Box.html' };
  CAT.boxSub = { name: '四瓶綜合盒', sub: '定期配送・每 4 週', price: 792, img: 'img/box.webp', page: 'Box.html' };
  CAT.wick = { name: '棉芯替換包', sub: '30 支', price: 180, img: '', icon: 'wick', page: 'Product.html?p=wick' };
  CAT.devG = { name: '岫本主機', sub: '綠色款', price: 4980, img: 'img/device.webp', page: 'Product.html?p=device&c=0' };
  CAT.devK = { name: '岫本主機', sub: '黑色款', price: 4980, img: 'img/device_k.webp', page: 'Product.html?p=device&c=1' };

  var FIRST = { cart: [{ id: 'box', q: 1 }, { id: 'b0', q: 1 }], coupon: true, orders: [], addr: null };
  function load() { try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && s.cart) return s; } catch (e) {} return JSON.parse(JSON.stringify(FIRST)); }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function fmt(n) { return 'NT$' + n.toLocaleString('en-US'); }

  var S = {
    BOTTLES: BOTTLES, CAT: CAT, fmt: fmt,
    get: load,
    count: function () { return load().cart.reduce(function (a, l) { return a + l.q; }, 0); },
    add: function (id, q) { var s = load(); var l = s.cart.filter(function (x) { return x.id === id; })[0]; if (l) l.q = Math.min(9, l.q + (q || 1)); else s.cart.push({ id: id, q: q || 1 }); save(s); return s; },
    setQ: function (id, q) { var s = load(); s.cart = s.cart.map(function (l) { return l.id === id ? { id: id, q: Math.max(0, Math.min(9, q)) } : l; }).filter(function (l) { return l.q > 0; }); save(s); return s; },
    setCoupon: function (on) { var s = load(); s.coupon = on; save(s); },
    // 金額：小計、9 折券只折藥瓶與綜合盒、滿 1,000 免運
    totals: function (s, shipWay) {
      s = s || load();
      var sub = 0, herb = 0;
      s.cart.forEach(function (l) { var c = CAT[l.id]; if (!c) return; sub += c.price * l.q; if (/^b\d|^box/.test(l.id)) herb += c.price * l.q; });
      var disc = s.coupon ? Math.round(herb * 0.1) : 0;
      var ship = sub === 0 || sub - disc >= 1000 ? 0 : (shipWay === 'store' ? 60 : 80);
      return { sub: sub, disc: disc, ship: ship, total: sub - disc + ship };
    },
    lines: function (s) { s = s || load(); return s.cart.map(function (l) { var c = CAT[l.id] || {}; return { id: l.id, q: l.q, name: c.name, sub: c.sub, price: c.price, img: c.img, icon: c.icon, page: c.page }; }); },
    placeOrder: function (info) {
      var s = load(), t = S.totals(s, info.ship);
      var no = 'XB' + new Date().toISOString().slice(2, 10).replace(/-/g, '') + String(Math.floor(Math.random() * 9000) + 1000);
      var o = { no: no, at: Date.now(), lines: S.lines(s), totals: t, info: info };
      s.orders.unshift(o); s.cart = []; s.addr = { name: info.name, phone: info.phone, city: info.city, addr: info.addr, ship: info.ship, store: info.store };
      save(s); return o;
    },
    order: function (no) { return load().orders.filter(function (o) { return o.no === no; })[0]; },
    reset: function () { save(JSON.parse(JSON.stringify(FIRST))); }
  };
  // ---------- 帳號：一個帳號＝大人本人＋最多綁定一位小孩；畫面一次只顯示一個人 ----------
  var PK = 'xiuben.profile', KK = 'xiuben.kid';
  function userName() { try { return (JSON.parse(localStorage.getItem('xiuben.user') || '{}').name || '').trim(); } catch (e) { return ''; } }
  S.kidBound = function () { try { return localStorage.getItem(KK) !== '0'; } catch (e) { return true; } };
  S.setKidBound = function (on) { try { localStorage.setItem(KK, on ? '1' : '0'); if (!on) localStorage.setItem(PK, 'me'); } catch (e) {} };
  // 展示用：網址加 ?as=kid 或 ?as=me 直接切到那個人
  try { var as = new URLSearchParams(location.search).get('as'); if (as === 'kid' || as === 'me') localStorage.setItem(PK, as); } catch (e) {}
  S.profile = function () { var p = 'me'; try { p = localStorage.getItem(PK) || 'me'; } catch (e) {} return p === 'kid' && S.kidBound() ? 'kid' : 'me'; };
  S.setProfile = function (p) { try { localStorage.setItem(PK, p); } catch (e) {} };
  // 示範資料（原型）：每個人自己的雲點、這週、今天
  S.person = function (p) {
    p = p || S.profile();
    var me = userName();
    return p === 'kid'
      ? { id: 'kid', name: '孩子', who: '孩子', ini: '孩', pts: 120, week: [1, 1, 1, 0, 0, 0, 0], usedToday: false, today: '今天還沒用', todaySub: '上次：No.01 清嵐・昨晚 20:28', height: '機身收合 250 mm', meta: '7 歲・機身收合 250 mm', bg: '#E3EBDC', fg: '#3B4D33' }
      : { id: 'me', name: me || '我', who: '我', ini: me ? me.slice(0, 1) : '我', pts: 200, week: [1, 0, 1, 1, 0, 0, 0], usedToday: true, today: '早上 7:40 用過', todaySub: 'No.04 棲月・10 分鐘', height: '機身拉高 50 mm', meta: '帳號本人・機身拉高 50 mm', bg: '#F1E6D6', fg: '#6B4E25' };
  };
  window.XBS = S;
})();
