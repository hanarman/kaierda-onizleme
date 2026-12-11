/* Kaierda Türkiye – site davranışları */
(function () {
  'use strict';
  var AYAR = window.KAIERDA_AYAR || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var EN = document.documentElement.lang === 'en';
  function T(tr, en) { return EN ? en : tr; }
  var KOK = window.KAIERDA_KOK || '';
  function kok(u) { return /^(https?:)?\/\//.test(u) || u.charAt(0) === '/' ? u : KOK + u; }
  var AYLAR = EN ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] : ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var GUNLER = EN ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] : ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  var ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var CAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="1"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function trTarih(s) { var p = s.split('-'); return parseInt(p[2], 10) + ' ' + AYLAR[parseInt(p[1], 10) - 1] + ' ' + p[0]; }
  function telIntl(x) { return EN ? '+90 ' + String(x).replace(/^0/, '') : x; }

  /* ---------- Başlık, menü ---------- */
  var hdr = $('.hdr');
  function onScroll() {
    var y = window.scrollY;
    if (hdr) hdr.classList.toggle('solid', y > 30 || document.body.classList.contains('inner'));
    var fab = $('.fab'); if (fab) fab.classList.toggle('on', y > 700);
  }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  var burger = $('.burger');
  if (burger) burger.addEventListener('click', function () {
    var o = document.documentElement.classList.toggle('menu-open');
    burger.setAttribute('aria-expanded', o ? 'true' : 'false');
  });
  $$('.mnav a').forEach(function (a) { a.addEventListener('click', function () { document.documentElement.classList.remove('menu-open'); }); });

  /* ---------- Görünme animasyonu ---------- */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    $$('.rv').forEach(function (el) { io.observe(el); });
  } else { $$('.rv').forEach(function (el) { el.classList.add('in'); }); }

  /* ---------- Sayaçlar ---------- */
  $$('[data-count]').forEach(function (el) {
    var end = parseFloat(el.getAttribute('data-count')), dec = (el.getAttribute('data-count').split('.')[1] || '').length;
    var pre = el.getAttribute('data-pre') || '', done = false;
    function run() {
      if (done) return; done = true; var t0 = performance.now();
      (function f(t) { var k = Math.min(1, (t - t0) / 1400); k = 1 - Math.pow(1 - k, 3); el.textContent = pre + (EN ? (end * k).toFixed(dec) : (end * k).toFixed(dec).replace('.', ',')); if (k < 1) requestAnimationFrame(f); })(t0);
    }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (en, o) { if (en[0].isIntersecting) { run(); o.disconnect(); } }).observe(el); else run();
  });

  /* ---------- Arka plan videoları: yalnızca görünürken oynat ---------- */
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  $$('video[data-bg]').forEach(function (v) {
    if (reduce) { v.removeAttribute('autoplay'); v.pause(); return; }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { if (en[0].isIntersecting) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause(); }).observe(v);
  });

  /* ---------- Video penceresi ---------- */
  var modal = $('#vmodal');
  function openVideo(src, poster, title) {
    if (!modal) return;
    var v = $('video', modal); v.classList.remove('dikey'); v.onloadedmetadata = function () { v.classList.toggle('dikey', v.videoHeight > v.videoWidth); }; v.src = src; v.poster = poster || ''; v.setAttribute('aria-label', title || 'Video');
    modal.classList.add('on'); modal.setAttribute('aria-hidden', 'false'); $('.x', modal).focus();
    var p = v.play(); if (p && p.catch) p.catch(function () {});
  }
  function closeVideo() { if (!modal) return; var v = $('video', modal); v.pause(); v.removeAttribute('src'); v.load(); modal.classList.remove('on'); modal.setAttribute('aria-hidden', 'true'); }
  $$('[data-video]').forEach(function (el) {
    el.addEventListener('click', function (e) { e.preventDefault(); openVideo(el.getAttribute('data-video'), el.getAttribute('data-poster'), el.getAttribute('data-title')); });
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); } });
  });
  if (modal) { $('.x', modal).addEventListener('click', closeVideo); modal.addEventListener('click', function (e) { if (e.target === modal) closeVideo(); }); }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeVideo(); closeDlg(); } });

  /* ---------- Uygulama videoları: filtre + daha fazla ---------- */
  var vgal = $('[data-vgal]');
  if (vgal) {
    var vcards = $$('.vg', vgal), ilk = +vgal.getAttribute('data-ilk') || 9, acik = false, kat = 'tumu';
    var mBtn = $('[data-vmore]'), mWrap = mBtn && mBtn.parentNode;
    var vtabs = $$('.vfilt .tab');
    function vgDraw() {
      var eslesen = vcards.filter(function (c) { return kat === 'tumu' || c.getAttribute('data-cat') === kat; });
      vcards.forEach(function (c) { c.hidden = true; });
      eslesen.forEach(function (c, i) { c.hidden = !acik && i >= ilk; });
      if (mWrap) { mWrap.hidden = acik || eslesen.length <= ilk; $('[data-vn]', mWrap).textContent = '(' + eslesen.length + ')'; }
    }
    vtabs.forEach(function (b) {
      b.addEventListener('click', function () {
        kat = b.getAttribute('data-k'); acik = false;
        vtabs.forEach(function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
        vgDraw();
      });
    });
    if (mBtn) mBtn.addEventListener('click', function () { acik = true; vgDraw(); });
    vgDraw();
  }

  /* ---------- Robot ---------- */
  var rc = $('#robot');
  if (rc && window.KaierdaWeldRobot) {
    var R = new window.KaierdaWeldRobot(rc, { hud: $('#hud') });
    var ab = $('#autoBtn'), cb = $('#clearBtn');
    if (ab) { ab.setAttribute('aria-pressed', R.auto ? 'true' : 'false'); ab.addEventListener('click', function () { var on = ab.getAttribute('aria-pressed') !== 'true'; R.setAuto(on); ab.setAttribute('aria-pressed', on ? 'true' : 'false'); }); }
    if (cb) cb.addEventListener('click', function () { R.clear(); });
  }

  /* ---------- Gönderim ---------- */
  function gonder(veri) {
    veri.kaynak = location.href; veri.zaman = new Date().toISOString(); veri.dil = EN ? 'en' : 'tr';
    var oniz = !AYAR.endpoint || (AYAR.onizlemeAlanlari || []).some(function (a) { return location.hostname.slice(-a.length) === a; }) || location.protocol === 'file:';
    if (oniz) {
      if (window.console) console.info('[Kaierda] Önizleme modu – gönderilecek veri:', veri);
      return new Promise(function (res) { setTimeout(function () { res({ ok: true, onizleme: true }); }, 700); });
    }
    return fetch(kok(AYAR.endpoint), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(veri) })
      .then(function (r) { return r.text().then(function (t) { var j = {}; try { j = JSON.parse(t); } catch (_) {} if (!r.ok || j.ok !== true) { var e = new Error(j.hata || T('Gönderilemedi', 'Could not send')); e.kod = r.status; e.hata = j.hata; throw e; } return { ok: true, sonuc: j }; }); });
  }
  function formVeri(f) { var o = {}; $$('input, select, textarea', f).forEach(function (el) { if (!el.name) return; if (el.type === 'checkbox') o[el.name] = el.checked; else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; } else o[el.name] = el.value.trim(); }); return o; }
  function mesaj(el, tur, html) { el.className = 'fmsg ' + tur; el.innerHTML = html; }
  var onizNot = ' <span style="opacity:.7">' + T('(Önizleme: form henüz e-posta altyapısına bağlı değil.)', '(Preview: this form is not connected to email yet.)') + '</span>';

  $$('form[data-form]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var m = $('.fmsg', f), btn = $('button[type=submit]', f);
      if (!f.checkValidity()) { f.reportValidity(); return; }
      if (f.website && f.website.value) return; // bot tuzağı
      var veri = formVeri(f); veri.tur = f.getAttribute('data-form');
      btn.disabled = true; var eski = btn.innerHTML; btn.innerHTML = T('Gönderiliyor…', 'Sending…');
      gonder(veri).then(function (r) {
        mesaj(m, 'ok', (veri.tur === 'bulten' ? T('Kaydınız alındı. Bilgilendirmelerimiz e-posta adresinize gelecek.', 'You’re subscribed. Our updates will arrive in your inbox.') : T('Mesajınız alındı. En geç bir iş günü içinde dönüş yapacağız.', 'Message received. We’ll get back to you within one business day.')) + (r.onizleme ? onizNot : ''));
        f.reset();
      }).catch(function () {
        mesaj(m, 'err', T('Gönderim sırasında bir sorun oluştu. Lütfen <a href="mailto:' + esc(AYAR.eposta) + '">' + esc(AYAR.eposta) + '</a> adresine yazın ya da ' + esc(AYAR.telefon) + ' numarasını arayın.', 'Something went wrong. Please email <a href="mailto:' + esc(AYAR.eposta) + '">' + esc(AYAR.eposta) + '</a> or call ' + esc(telIntl(AYAR.telefon)) + '.'));
      }).then(function () { btn.disabled = false; btn.innerHTML = eski; });
    });
  });

  /* ---------- Duyurular ---------- */
  var DUY = (window.KAIERDA_DUYURULAR || []).slice().sort(function (a, b) { return a.tarih < b.tarih ? 1 : -1; });
  if (AYAR.kampanya === false) DUY = DUY.filter(function (d) { return !d.kampanya && d.etiket !== 'Kampanya'; });
  $$('[data-news]').forEach(function (box) {
    var n = parseInt(box.getAttribute('data-news'), 10) || 99, list = box.classList.contains('list');
    function render(f) {
      var arr = DUY.filter(function (d) { return !f || f === T('Tümü', 'All') || d.etiket === f; }).slice(0, n);
      box.innerHTML = arr.map(function (d) {
        var href = list ? (d.link || '#d-' + d.id) : 'duyurular.html#d-' + d.id;
        return '<article class="ncard rv in" id="' + (list ? 'd-' + esc(d.id) : '') + '"><div class="top"><span class="tg">' + esc(d.etiket) + '</span><time datetime="' + esc(d.tarih) + '">' + trTarih(d.tarih) + '</time></div>' +
          '<div><h3>' + esc(d.baslik) + '</h3>' + (list && d.govde ? '<div class="muted" style="margin-top:10px;font-size:15.5px">' + d.govde + '</div>' : '') + '</div>' +
          (list ? '' : '<p>' + esc(d.ozet) + '</p>') +
          (list ? (d.link ? '<a class="link" href="' + esc(d.link) + '">' + T('İncele', 'Explore') + ' ' + ARROW + '</a>' : '') : '<a class="link" href="' + esc(href) + '">' + T('Devamını oku', 'Read more') + ' ' + ARROW + '</a>') + '</article>';
      }).join('') || '<p class="muted">' + T('Bu başlıkta henüz duyuru yok.', 'No news in this category yet.') + '</p>';
    }
    render();
    var flt = $('[data-news-filter]');
    if (flt && list) {
      var tags = [T('Tümü', 'All')].concat(DUY.map(function (d) { return d.etiket; }).filter(function (v, i, a) { return a.indexOf(v) === i; }));
      flt.innerHTML = tags.map(function (t, i) { return '<button class="tab" role="tab" aria-selected="' + (i ? 'false' : 'true') + '">' + esc(t) + '</button>'; }).join('');
      $$('.tab', flt).forEach(function (b) { b.addEventListener('click', function () { $$('.tab', flt).forEach(function (x) { x.setAttribute('aria-selected', 'false'); }); b.setAttribute('aria-selected', 'true'); render(b.textContent); }); });
    }
    if (list && location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) setTimeout(function () { t.scrollIntoView({ block: 'center' }); t.style.background = 'rgba(225,0,36,.06)'; }, 150); }
  });
  if (AYAR.kampanya === false) $$('[data-kampanya]').forEach(function (el) { el.remove(); });

  /* ---------- Ürün kataloğu ---------- */
  var URUN = window.KAIERDA_URUNLER || [], grid = $('#prodGrid');
  var KATAD = { endustriyel: 'Endüstriyel robotlar', isbirlikci: 'İşbirlikçi robotlar', kaynak: 'Kaynak makineleri', kontrol: 'Kontrol', sistem: 'Hazır sistemler' };
  if (grid) {
    grid.innerHTML = URUN.map(function (u) {
      return '<article class="card prod rv in" data-kat="' + u.kat + '" data-id="' + u.id + '" tabindex="0" role="button" aria-label="' + esc(u.ad) + T(' ayrıntıları', ' details') + '">' +
        '<div class="ph"><img loading="lazy" src="' + KOK + 'assets/img/' + u.img + '.webp" alt="' + esc(u.ad) + '"></div>' +
        '<div class="bd"><p class="fam-t">' + esc(u.aile) + '</p><h3>' + esc(u.ad) + '</h3><p>' + esc(u.ozet) + '</p>' +
        '<div class="ks">' + u.k.map(function (k) { return '<div><b>' + esc(k[0]) + '</b><span>' + esc(k[1]) + '</span></div>'; }).join('') + '</div>' +
        '<div class="cmp"><span class="link">' + T('Teknik ayrıntılar', 'Technical details') + ' ' + ARROW + '</span></div></div></article>';
    }).join('');
    var tabs = $$('.tabs .tab');
    function filt(k) {
      tabs.forEach(function (t) { t.setAttribute('aria-selected', t.getAttribute('data-k') === k ? 'true' : 'false'); });
      $$('.prod', grid).forEach(function (p) { p.hidden = !(k === 'tumu' || p.getAttribute('data-kat') === k); });
    }
    tabs.forEach(function (t) { t.addEventListener('click', function () { filt(t.getAttribute('data-k')); history.replaceState(null, '', t.getAttribute('data-k') === 'tumu' ? location.pathname : '#' + t.getAttribute('data-k')); }); });
    function hashUygula() { var h = location.hash.slice(1); if (KATAD[h]) { closeDlg(); filt(h); } else if (h && URUN.some(function (u) { return u.id === h; })) { filt('tumu'); setTimeout(function () { openProd(h); }, 120); } else filt('tumu'); }
    hashUygula(); window.addEventListener('hashchange', hashUygula);
    $$('.prod', grid).forEach(function (p) {
      p.addEventListener('click', function () { openProd(p.getAttribute('data-id')); });
      p.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openProd(p.getAttribute('data-id')); } });
    });
  }
  var dlg = $('#pdlg'), lastFocus = null;
  function openProd(id) {
    var u = URUN.filter(function (x) { return x.id === id; })[0]; if (!u || !dlg) return;
    lastFocus = document.activeElement;
    var ax = u.eksen ? '<table class="spec"><thead><tr><th>' + T('Eksen', 'Axis') + '</th><th>' + T('Hareket aralığı', 'Range of motion') + '</th><th>' + T('Maks. hız', 'Max. speed') + '</th></tr></thead><tbody>' + u.eksen.map(function (e, i) { return '<tr><td>A' + (i + 1) + '</td><td>' + esc(e[0]) + '</td><td>' + esc(e[1]) + '</td></tr>'; }).join('') + '</tbody></table>' : '';
    var tb = u.tablo ? '<table class="spec"><thead><tr><th>Model</th><th>' + T('Kapasite', 'Capacity') + '</th><th>' + T('Ağırlık', 'Weight') + '</th><th>' + T('Boyut (mm)', 'Size (mm)') + '</th></tr></thead><tbody>' + u.tablo.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>' : '';
    var tbl2 = function (rows, h1, h2) { return '<table class="spec kv"><thead><tr><th>' + h1 + '</th><th>' + h2 + '</th></tr></thead><tbody>' + rows.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</tbody></table>'; };
    var oz = u.ozellik ? tbl2(u.ozellik, T('Teknik özellik', 'Specification'), T('Değer', 'Value')) : '';
    var sc = u.secim ? tbl2(u.secim, T('Seçenek', 'Option'), T('Kullanım', 'Use')) : '';
    $('.box', dlg).innerHTML = '<button class="x" aria-label="' + T('Kapat', 'Close') + '">×</button><div class="in">' +
      '<div class="media' + (u.dw ? '' : ' one') + '"><img src="' + KOK + 'assets/img/' + u.img + '.webp" alt="' + esc(u.ad) + '">' + (u.dw ? '<img class="dw" src="' + KOK + 'assets/img/' + u.dw + '.webp" alt="' + esc(u.ad) + T(' çalışma alanı teknik çizimi', ' work envelope drawing') + '">' : '') + '</div>' +
      '<div class="info"><p class="kicker"><span class="dot"></span>' + esc(u.aile) + '</p><h2 id="pdlgT">' + esc(u.ad) + '</h2><p>' + esc(u.ozet) + '</p>' +
      '<div class="k3">' + u.k.map(function (k) { return '<div><b>' + esc(k[0]) + '</b><span>' + esc(k[1]) + '</span></div>'; }).join('') + '</div>' + ax + tb + oz + sc +
      '<p class="note">' + esc(u.not || '') + '</p><div class="acts"><a class="btn" href="iletisim.html?urun=' + encodeURIComponent(u.ad) + '#toplanti">' + CAL + T('Bu ürün için toplantı planla', 'Book a meeting about this product') + '</a><a class="btn ghost" href="iletisim.html?urun=' + encodeURIComponent(u.ad) + '#form">' + T('Teklif iste', 'Request a quote') + '</a></div></div></div>';
    dlg.classList.add('on'); dlg.setAttribute('aria-hidden', 'false');
    $('.x', dlg).addEventListener('click', closeDlg); $('.x', dlg).focus();
  }
  function closeDlg() { if (!dlg || !dlg.classList.contains('on')) return; dlg.classList.remove('on'); dlg.setAttribute('aria-hidden', 'true'); if (lastFocus) lastFocus.focus(); }
  if (dlg) dlg.addEventListener('click', function (e) { if (e.target === dlg) closeDlg(); });

  // ürün adını formlara aktar
  var qs = new URLSearchParams(location.search), qUrun = qs.get('urun');
  if (qUrun) $$('[name=ilgi]').forEach(function (el) { if (el.tagName === 'SELECT') { var o = document.createElement('option'); o.textContent = qUrun; el.insertBefore(o, el.options[1] || null); } el.value = qUrun; });

  /* ---------- Toplantı planlayıcı ---------- */
  var bk = $('#booking');
  if (bk) {
    var TP = AYAR.toplanti || {}, saatler = TP.saatler || ['10:00', '11:00', '14:00', '15:00'];
    var simdi = new Date(), ilk = new Date(simdi.getTime() + (TP.enErkenSaatSonra || 18) * 3600e3);
    var son = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate() + (TP.kacGunIleri || 45));
    var ay = new Date(ilk.getFullYear(), ilk.getMonth(), 1), secGun = null, secSaat = null, dolu = {};
    var calG = $('.grid7', bk), calT = $('.ch b', bk), slotBox = $('.slots', bk), slotT = $('#slotT'), sumEl = $('.bsum', bk);
    function gunUygun(d) {
      if (d < new Date(ilk.getFullYear(), ilk.getMonth(), ilk.getDate()) || d > son) return false;
      if (!TP.haftaSonu && (d.getDay() === 0 || d.getDay() === 6)) return false;
      if ((TP.tatiller || []).indexOf(ymd(d)) >= 0) return false;
      return saatler.some(function (s) { return saatUygun(d, s); });
    }
    function saatUygun(d, s) {
      var p = s.split(':'), t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), +p[0], +p[1]);
      if (t < ilk) return false;
      return !(dolu[ymd(d)] || []).some(function (x) { return x === s; });
    }
    function cizTakvim() {
      calT.textContent = AYLAR[ay.getMonth()] + ' ' + ay.getFullYear();
      var html = (EN ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']).map(function (g) { return '<div class="dn">' + g + '</div>'; }).join('');
      var off = (ay.getDay() + 6) % 7, gs = new Date(ay.getFullYear(), ay.getMonth() + 1, 0).getDate();
      for (var i = 0; i < off; i++) html += '<span></span>';
      var bugun = ymd(simdi);
      for (var g = 1; g <= gs; g++) {
        var d = new Date(ay.getFullYear(), ay.getMonth(), g), k = ymd(d), ok = gunUygun(d);
        html += '<button type="button" class="d' + (k === secGun ? ' sel' : '') + (k === bugun ? ' today' : '') + '" data-d="' + k + '"' + (ok ? '' : ' disabled') + ' aria-label="' + g + ' ' + AYLAR[d.getMonth()] + ' ' + GUNLER[d.getDay()] + '">' + g + '</button>';
      }
      calG.innerHTML = html;
      $('.prev', bk).disabled = ay <= new Date(ilk.getFullYear(), ilk.getMonth(), 1);
      $('.next', bk).disabled = new Date(ay.getFullYear(), ay.getMonth() + 1, 1) > son;
      $$('.d', calG).forEach(function (b) { b.addEventListener('click', function () { secGun = b.getAttribute('data-d'); secSaat = null; cizTakvim(); musaitlik(secGun); }); });
    }
    function musaitlik(k) {
      cizSaat();
      if (!AYAR.musaitlikEndpoint) return;
      slotBox.setAttribute('aria-busy', 'true');
      fetch(kok(AYAR.musaitlikEndpoint) + (AYAR.musaitlikEndpoint.indexOf('?') < 0 ? '?' : '&') + 'islem=musaitlik&tarih=' + k)
        .then(function (r) { return r.json(); }).then(function (j) { dolu[k] = j.dolu || []; cizSaat(); })
        .catch(function () {}).then(function () { slotBox.removeAttribute('aria-busy'); });
    }
    function cizSaat() {
      if (!secGun) { slotT.textContent = T('Önce bir gün seçin', 'Select a day first'); slotBox.innerHTML = ''; ozet(); return; }
      var p = secGun.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]);
      slotT.textContent = trTarih(secGun) + ', ' + GUNLER[d.getDay()];
      slotBox.innerHTML = saatler.map(function (s) { return '<button type="button" class="slot' + (s === secSaat ? ' sel' : '') + '" data-s="' + s + '"' + (saatUygun(d, s) ? '' : ' disabled') + '>' + s + '</button>'; }).join('');
      $$('.slot', slotBox).forEach(function (b) { b.addEventListener('click', function () { secSaat = b.getAttribute('data-s'); cizSaat(); }); });
      ozet();
    }
    function turAd() { var r = $('input[name=tip]:checked', bk); return r ? r.getAttribute('data-ad') : ''; }
    function ozet() {
      if (secGun && secSaat) { var p = secGun.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]); sumEl.innerHTML = CAL + '<span><b>' + trTarih(secGun) + ' ' + GUNLER[d.getDay()] + ', ' + secSaat + '</b> · ' + (TP.sureDakika || 45) + ' dk · ' + esc(turAd()) + '</span>'; }
      else sumEl.innerHTML = CAL + '<span>' + T('Takvimden gün ve saat seçin', 'Pick a day and time from the calendar') + '</span>';
    }
    $('.prev', bk).addEventListener('click', function () { ay = new Date(ay.getFullYear(), ay.getMonth() - 1, 1); cizTakvim(); });
    $('.next', bk).addEventListener('click', function () { ay = new Date(ay.getFullYear(), ay.getMonth() + 1, 1); cizTakvim(); });
    $$('input[name=tip]', bk).forEach(function (r) { r.addEventListener('change', ozet); });
    // ilk uygun ayı bul
    (function () { for (var i = 0; i < 3; i++) { var g = new Date(ay.getFullYear(), ay.getMonth() + 1, 0).getDate(), any = false; for (var j = 1; j <= g; j++) if (gunUygun(new Date(ay.getFullYear(), ay.getMonth(), j))) { any = true; break; } if (any) break; ay = new Date(ay.getFullYear(), ay.getMonth() + 1, 1); } })();
    cizTakvim(); cizSaat();

    var bf = $('#bookForm');
    bf.addEventListener('submit', function (e) {
      e.preventDefault();
      var m = $('.fmsg', bf), btn = $('button[type=submit]', bf);
      if (!secGun || !secSaat) { mesaj(m, 'err', T('Lütfen takvimden gün ve saat seçin.', 'Please pick a day and time from the calendar.')); sumEl.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
      if (!bf.checkValidity()) { bf.reportValidity(); return; }
      if (bf.website && bf.website.value) return;
      var veri = formVeri(bf); veri.tur = 'toplanti'; veri.tip = turAd(); veri.tipKod = ($('input[name=tip]:checked', bk) || {}).value || ''; veri.tarih = secGun; veri.saat = secSaat; veri.sureDakika = TP.sureDakika || 45; veri.saatDilimi = 'Europe/Istanbul';
      btn.disabled = true; var eski = btn.innerHTML; btn.innerHTML = T('Gönderiliyor…', 'Sending…');
      gonder(veri).then(function (r) { bitti(veri, r.onizleme, ((r.sonuc || {}).durum) === 'onaylandi'); })
        .catch(function (er) {
          if (er && er.kod === 409) { (dolu[secGun] = dolu[secGun] || []).push(secSaat); secSaat = null; cizSaat(); mesaj(m, 'err', esc(er.hata) + '.'); return; }
          if (er && er.kod === 422 && er.hata) { mesaj(m, 'err', esc(er.hata) + '.'); return; }
          mesaj(m, 'err', T('Talep gönderilemedi. Lütfen ' + esc(AYAR.telefon) + ' numarasını arayın ya da <a href="mailto:' + esc(AYAR.eposta) + '">' + esc(AYAR.eposta) + '</a> adresine yazın.', 'The request could not be sent. Please call ' + esc(telIntl(AYAR.telefon)) + ' or email <a href="mailto:' + esc(AYAR.eposta) + '">' + esc(AYAR.eposta) + '</a>.')); })
        .then(function () { btn.disabled = false; btn.innerHTML = eski; });
    });
    function bitti(v, oniz, kesin) {
      var p = v.tarih.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]), acts = '';
      if (kesin) {
        // Otomatik onay açıksa: davet zaten e-postada; ayrıca takvime ekleme kısayolları
        var q = v.saat.split(':'), bas = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], +q[0] - 3, +q[1])), bit = new Date(bas.getTime() + v.sureDakika * 60e3);
        var z = function (x) { return x.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); };
        var baslik = 'Kaierda Türkiye · ' + v.tip, yer = v.tipKod === 'online' ? T('Online (bağlantı e-postayla iletilecek)', 'Online (link to follow by email)') : (v.tipKod === 'demo' ? AYAR.adres : (v.firma || ''));
        var gUrl = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(baslik) + '&dates=' + z(bas) + '/' + z(bit) + '&location=' + encodeURIComponent(yer) + '&ctz=Europe/Istanbul';
        var oUrl = 'https://outlook.office.com/calendar/0/deeplink/compose?subject=' + encodeURIComponent(baslik) + '&startdt=' + bas.toISOString() + '&enddt=' + bit.toISOString() + '&location=' + encodeURIComponent(yer);
        acts = '<div class="acts"><a class="btn sm ghost" target="_blank" rel="noopener" href="' + gUrl + '">' + T('Google Takvim', 'Google Calendar') + '</a><a class="btn sm ghost" target="_blank" rel="noopener" href="' + oUrl + '">Outlook</a></div>';
      }
      var metin = kesin
        ? T(' dakika. Toplantınız kesinleşti; takvim daveti <b style="color:var(--ink)">' + esc(v.eposta) + '</b> adresine gönderildi.', ' minutes. Your meeting is confirmed; the calendar invitation has been sent to <b style="color:var(--ink)">' + esc(v.eposta) + '</b>.')
        : T(' dakika. Ekibimiz uygunluğu kontrol edip onayladığında takvim daveti <b style="color:var(--ink)">' + esc(v.eposta) + '</b> adresine gelecek. Randevu planında herhangi bir değişiklik olması durumunda tarafınıza bilgi verilecektir.', ' minutes. Once our team checks availability and confirms, the calendar invitation will arrive at <b style="color:var(--ink)">' + esc(v.eposta) + '</b>. If there is any change to the meeting plan, we will let you know.');
      $('.book .r', document).innerHTML = '<div class="bdone"><div class="ok"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>' +
        '<p class="kicker"><span class="dot"></span>' + (kesin ? T('Toplantı onaylandı', 'Meeting confirmed') : T('Talebiniz alındı · onay bekliyor', 'Request received · pending confirmation')) + '</p><h3 class="h3" style="margin:12px 0 10px">' + trTarih(v.tarih) + ' ' + GUNLER[d.getDay()] + ', ' + v.saat + '</h3>' +
        '<p class="muted">' + esc(v.tip) + ' · ' + v.sureDakika + metin + (oniz ? onizNot : '') + '</p>' + acts + '</div>';
      $('.book .r', document).scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }

  /* ---------- Çerez bildirimi ---------- */
  var ck = $('.cookie');
  try { if (ck && !localStorage.getItem('k_cerez')) ck.classList.add('on'); } catch (_) { if (ck) ck.classList.add('on'); }
  $$('.cookie [data-c]').forEach(function (b) { b.addEventListener('click', function () { try { localStorage.setItem('k_cerez', b.getAttribute('data-c')); } catch (_) {} ck.classList.remove('on'); }); });

  var yil = $('#yil'); if (yil) yil.textContent = new Date().getFullYear();
})();
