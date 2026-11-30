/* Weather page: pick a country and city, see a live 7-day forecast, climate by month and what to pack.
   Data: Open-Meteo (forecast + ERA5 archive). Climate is cached in localStorage for 30 days. */
(function () {
  "use strict";
  var he = document.documentElement.lang === "he";
  var WX = window.WX, TIPS = window.TIPS, S = window.Shared, L = window.I18N[he ? "he" : "en"];
  var $ = function (s) { return document.querySelector(s); };
  var API = { forecast: "https://api.open-meteo.com/v1/forecast", archive: "https://archive-api.open-meteo.com/v1/archive" };
  var CLIMATE_FROM = 2015, CLIMATE_TO = 2024, CACHE_DAYS = 30;
  var T = he ? {
    now: "עכשיו", week: "תחזית ל-7 ימים", climate: "אקלים לפי חודשים", pack: "מה כדאי לארוז לשבוע הקרוב", today: "היום",
    hi: "גבוהה", lo: "נמוכה", rain: "גשם", rainy: "ימי גשם", mm: "מ״מ", loading: "טוענים תחזית…", retry: "נסו שוב",
    err: "לא הצלחנו לטעון את נתוני מזג האוויר. בדקו את החיבור לאינטרנט ונסו שוב.",
    clim_note: "ממוצע של {a}–{b}. זה מה שבדרך כלל קורה בחודש הזה, לא תחזית לתאריך מסוים.",
    pick_month: "בחרו חודש כדי לראות מה לארוז", typical: "בדרך כלל ב{m}", cities: "ערים", source: "נתונים: ",
    in_month: "ב{m} בדרך כלל: מקסימום {hi}°, מינימום {lo}°, כ-{wet} ימי גשם בחודש.",
    p_cold2: "מעיל חם, כפפות וכובע צמר", p_cold: "מעיל חם", p_cool: "ג׳קט ושכבות", p_mild: "בגדים קלים ושכבה דקה לערב", p_warm: "בגדים קלים ונושמים",
    p_hot: "כובע, משקפי שמש וקרם הגנה", p_water: "בקבוק מים", p_rain: "מטרייה או מעיל גשם", p_sun: "משקפי שמש",
    months: ["ינואר","פברואר","מרץ","אפריל","מאי","יוני","יולי","אוגוסט","ספטמבר","אוקטובר","נובמבר","דצמבר"],
    wc: { 0: "בהיר", 1: "בהיר ברובו", 2: "מעונן חלקית", 3: "מעונן", 45: "ערפל", 48: "ערפל", 51: "טפטוף קל", 53: "טפטוף", 55: "טפטוף חזק", 56: "טפטוף קפוא", 57: "טפטוף קפוא", 61: "גשם קל", 63: "גשם", 65: "גשם חזק", 66: "גשם קפוא", 67: "גשם קפוא", 71: "שלג קל", 73: "שלג", 75: "שלג כבד", 77: "גרגרי שלג", 80: "ממטרים קלים", 81: "ממטרים", 82: "ממטרים חזקים", 85: "ממטרי שלג", 86: "ממטרי שלג", 95: "סופת רעמים", 96: "סופת רעמים וברד", 99: "סופת רעמים וברד" }
  } : {
    now: "Now", week: "7-day forecast", climate: "Climate by month", pack: "What to pack this week", today: "Today",
    hi: "High", lo: "Low", rain: "Rain", rainy: "Rainy days", mm: "mm", loading: "Loading forecast…", retry: "Try again",
    err: "We couldn't load the weather data. Check your connection and try again.",
    clim_note: "Average for {a}–{b}. This is what usually happens in that month, not a forecast for a specific date.",
    pick_month: "Pick a month to see what to pack", typical: "Typically in {m}", cities: "Cities", source: "Data: ",
    in_month: "Typically in {m}: high {hi}°, low {lo}°, about {wet} rainy days a month.",
    p_cold2: "Warm coat, gloves and a wool hat", p_cold: "Warm coat", p_cool: "Jacket and layers", p_mild: "Light clothes and a thin layer for the evening", p_warm: "Light, breathable clothes",
    p_hot: "Hat, sunglasses and sunscreen", p_water: "Water bottle", p_rain: "Umbrella or rain jacket", p_sun: "Sunglasses",
    months: ["January","February","March","April","May","June","July","August","September","October","November","December"],
    wc: { 0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Fog", 48: "Fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle", 56: "Freezing drizzle", 57: "Freezing drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain", 66: "Freezing rain", 67: "Freezing rain", 71: "Light snow", 73: "Snow", 75: "Heavy snow", 77: "Snow grains", 80: "Light showers", 81: "Showers", 82: "Heavy showers", 85: "Snow showers", 86: "Snow showers", 95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Thunderstorm with hail" }
  };
  /* WMO weather code -> emoji */
  function icon(c) {
    if (c === 0) return "☀️"; if (c === 1) return "🌤️"; if (c === 2) return "⛅"; if (c === 3) return "☁️";
    if (c === 45 || c === 48) return "🌫️"; if (c >= 51 && c <= 57) return "🌦️"; if (c >= 61 && c <= 67) return "🌧️";
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return "🌨️"; if (c >= 80 && c <= 82) return "🌦️"; if (c >= 95) return "⛈️"; return "🌡️";
  }
  function label(c) { return T.wc[c] || T.wc[Math.floor(c / 10) * 10] || ""; }
  var esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  var deg = function (v) { return v == null ? "–" : Math.round(v) + "°"; };
  var nm = function (c) { return he ? c.he : c.en; };

  /* ---------- storage and fetch ---------- */
  var store = {
    get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* storage may be blocked */ } }
  };
  function getJSON(url, ms) {
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, ms || 12000);
    return fetch(url, ctl ? { signal: ctl.signal } : undefined).then(function (r) {
      clearTimeout(timer);
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }, function (e) { clearTimeout(timer); throw e; });
  }
  function q(o) { return Object.keys(o).map(function (k) { return k + "=" + encodeURIComponent(o[k]); }).join("&"); }
  function loadForecast(city) {
    return getJSON(API.forecast + "?" + q({
      latitude: city.lat, longitude: city.lon, timezone: "auto", forecast_days: 7,
      current: "temperature_2m,weather_code",
      daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum"
    }));
  }
  function monthly(d) {
    var m = [], i, y0 = 9999, y1 = 0;
    for (i = 0; i < 12; i++) m.push({ hs: 0, hn: 0, ls: 0, ln: 0, p: 0, wet: 0 });
    var t = d.daily.time, hx = d.daily.temperature_2m_max, ln = d.daily.temperature_2m_min, pr = d.daily.precipitation_sum;
    for (i = 0; i < t.length; i++) {
      var mo = +t[i].slice(5, 7) - 1, yr = +t[i].slice(0, 4);
      if (yr < y0) y0 = yr; if (yr > y1) y1 = yr;
      if (hx[i] != null) { m[mo].hs += hx[i]; m[mo].hn++; }
      if (ln[i] != null) { m[mo].ls += ln[i]; m[mo].ln++; }
      if (pr[i] != null) { m[mo].p += pr[i]; if (pr[i] >= 1) m[mo].wet++; }
    }
    var yrs = Math.max(1, y1 - y0 + 1);
    return m.map(function (x) { return { hi: x.hn ? x.hs / x.hn : null, lo: x.ln ? x.ls / x.ln : null, mm: x.p / yrs, wet: x.wet / yrs }; });
  }
  function loadClimate(city) {
    var key = "kt-clim1-" + city.lat + "," + city.lon, raw = store.get(key);
    if (raw) { try { var o = JSON.parse(raw); if (o && o.m && Date.now() - o.t < CACHE_DAYS * 864e5) return Promise.resolve(o.m); } catch (e) { /* ignore bad cache */ } }
    return getJSON(API.archive + "?" + q({
      latitude: city.lat, longitude: city.lon, timezone: "auto", start_date: CLIMATE_FROM + "-01-01", end_date: CLIMATE_TO + "-12-31",
      daily: "temperature_2m_max,temperature_2m_min,precipitation_sum"
    }), 25000).then(function (d) { var m = monthly(d); store.set(key, JSON.stringify({ t: Date.now(), m: m })); return m; });
  }

  /* ---------- packing ---------- */
  function packing(hi, lo, rainy) {
    var p = [];
    if (lo <= 0) p.push("🧥 " + T.p_cold2); else if (lo < 7 || hi < 12) p.push("🧥 " + T.p_cold);
    else if (hi < 18 || lo < 12) p.push("🧶 " + T.p_cool);
    else if (hi < 26) p.push("👕 " + T.p_mild); else p.push("👕 " + T.p_warm);
    if (hi >= 30) { p.push("🧢 " + T.p_hot); p.push("💧 " + T.p_water); } else if (hi >= 20 && !rainy) p.push("🕶️ " + T.p_sun);
    if (rainy) p.push("☂️ " + T.p_rain);
    return p;
  }
  function chips(list) {  return '<ul class="wx-pack">' + list.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>"; }

  /* ---------- rendering ---------- */
  var packNow = "", cur = null, city = 0, selMonth = new Date().getMonth(), clim = null, token = 0;
  var place = function (c) { return S.placeOf(c, he ? "he" : "en", L, false); };
  var slugify = function (s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); };
  var cityName = function (ct) { return he ? ct.he : ct.en; };

  function dayName(iso, i) {
    var p = iso.split("-");
    if (i === 0) return T.today + " · " + (+p[2]) + "." + (+p[1]);
    return new Intl.DateTimeFormat(L.date_locale, { weekday: "short", day: "numeric", month: "numeric" }).format(new Date(+p[0], +p[1] - 1, +p[2]));
  }
  function forecastHtml(f) {
    var d = f.daily, rows = "", i, rainy = false, hiMax = -99, loMin = 99;
    for (i = 0; i < d.time.length; i++) {
      var pp = d.precipitation_probability_max ? d.precipitation_probability_max[i] : null, c = d.weather_code[i];
      if ((pp != null && pp >= 50) || (d.precipitation_sum && d.precipitation_sum[i] >= 3)) rainy = true;
      if (d.temperature_2m_max[i] > hiMax) hiMax = d.temperature_2m_max[i];
      if (d.temperature_2m_min[i] < loMin) loMin = d.temperature_2m_min[i];
      rows += '<li><span class="d">' + esc(dayName(d.time[i], i)) + '</span><span class="ic" aria-hidden="true">' + icon(c) + '</span><span class="lb">' + esc(label(c)) + '</span>' +
        '<span class="t" dir="ltr"><b>' + deg(d.temperature_2m_max[i]) + "</b> / " + deg(d.temperature_2m_min[i]) + "</span>" +
        '<span class="r" dir="ltr">' + (pp != null ? "💧 " + Math.round(pp) + "%" : "") + "</span></li>";
    }
    var c0 = f.current ? f.current : null;
    var now = c0 ? '<div class="wx-now"><span class="ic" aria-hidden="true">' + icon(c0.weather_code) + '</span><div><b dir="ltr">' + deg(c0.temperature_2m) + "</b><span>" + esc(label(c0.weather_code)) + "</span></div></div>" : "";
    return { rainy: rainy, hi: hiMax, lo: loMin, html: now + "<h3>" + T.week + '</h3><ul class="wx-week">' + rows + "</ul>" };
  }
  function climateHtml(m) {
    var maxHi = Math.max.apply(null, m.map(function (x) { return x.hi == null ? -99 : x.hi; })), minLo = Math.min.apply(null, m.map(function (x) { return x.lo == null ? 99 : x.lo; }));
    var span = Math.max(1, maxHi - minLo), maxMm = Math.max(1, Math.max.apply(null, m.map(function (x) { return x.mm; })));
    var cols = m.map(function (x, i) {
      var top = (maxHi - x.hi) / span * 100, h = Math.max(6, (x.hi - x.lo) / span * 100);
      return '<button type="button" class="wx-m' + (i === selMonth ? " on" : "") + '" data-m="' + i + '" aria-pressed="' + (i === selMonth) + '" aria-label="' + esc(T.months[i] + ": " + Math.round(x.hi) + "° / " + Math.round(x.lo) + "°") + '">' +
        '<span class="hi" dir="ltr">' + deg(x.hi) + '</span><span class="bar"><i style="top:' + top.toFixed(1) + "%;height:" + h.toFixed(1) + '%"></i></span><span class="lo" dir="ltr">' + deg(x.lo) + "</span>" +
        '<span class="rn"><i style="height:' + Math.round(x.mm / maxMm * 100) + '%"></i></span><span class="mm" dir="ltr">' + Math.round(x.mm) + '</span><span class="mn">' + esc(T.months[i].slice(0, he ? 3 : 3)) + "</span></button>";
    }).join("");
    return "<h3>" + T.climate + '</h3><div class="wx-clim" role="group" aria-label="' + esc(T.climate) + '">' + cols + '</div><p class="wx-legend">' + esc(T.mm) + " 💧 · °C · " +
      esc(T.clim_note.replace("{a}", CLIMATE_FROM).replace("{b}", CLIMATE_TO)) + '</p><div id="wx-month" aria-live="polite"></div>';
  }
  function monthBox() {
    var el = $("#wx-month"); if (!el || !clim) return;
    var x = clim[selMonth], mn = T.months[selMonth];
    el.innerHTML = '<div class="wx-mbox"><p>' + esc(T.in_month.replace("{m}", mn).replace("{hi}", Math.round(x.hi)).replace("{lo}", Math.round(x.lo)).replace("{wet}", Math.round(x.wet))) +
      "</p>" + (packing(x.hi, x.lo, x.wet >= 8).join("|") === packNow ? "" : chips(packing(x.hi, x.lo, x.wet >= 8))) + "</div>";
    document.querySelectorAll(".wx-m").forEach(function (b) { var on = +b.dataset.m === selMonth; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  }
  function ctas(c) {
    var b = he ? "" : "/en", pl = place(c);
    if (c.slug === "israel") return "";
    return '<div class="wx-links"><a class="tip-cta" href="' + b + "/tip/" + c.slug + '">' + esc(S.fmt(L.tip_cta, { place: pl })) + '</a><a class="tip-cta alt" href="' + b + "/electricity/" + c.slug + '">' + esc(S.fmt(L.elec_cta, { place: pl })) + "</a></div>";
  }
  function head(c) {
    var list = WX[c.slug], chipsH = list.length > 1 ? '<div class="wx-cities" role="group" aria-label="' + esc(T.cities) + '">' + list.map(function (ct, i) {
      return '<button type="button" data-c="' + i + '" aria-pressed="' + (i === city) + '">' + esc(cityName(ct)) + "</button>";
    }).join("") + "</div>" : "";
    return '<h2 class="wx-title"><span aria-hidden="true">' + c.flag + "</span> " + esc(nm(c)) + (list.length === 1 ? " · " + esc(cityName(list[0])) : "") + "</h2>" + chipsH;
  }
  function render(c) {
    var box = $("#wx-result"), my = ++token, ct = WX[c.slug][city];
    box.innerHTML = '<div class="e-card wx-card">' + head(c) + '<div id="wx-body"><p class="wx-load" role="status">' + T.loading + "</p></div>" + ctas(c) +
      '<p class="vnote wx-src">' + T.source + '<a href="https://open-meteo.com/" rel="noopener noreferrer" target="_blank">Open-Meteo.com</a></p></div>';
    box.querySelectorAll(".wx-cities button").forEach(function (b) {
      b.onclick = function () { city = +b.dataset.c; syncUrl(c); render(c); };
    });
    clim = null;
    var body = $("#wx-body");
    loadForecast(ct).then(function (f) {
      if (my !== token) return;
      var F = forecastHtml(f);
      packNow = packing(F.hi, F.lo, F.rainy).join("|");
      body.innerHTML = F.html + '<div class="wx-pack-wrap"><h3>' + T.pack + "</h3>" + chips(packing(F.hi, F.lo, F.rainy)) + '</div><div id="wx-climate"></div>';
      return loadClimate(ct).then(function (m) {
        if (my !== token) return;
        clim = m; $("#wx-climate").innerHTML = climateHtml(m); monthBox();
        document.querySelectorAll(".wx-m").forEach(function (b) { b.onclick = function () { selMonth = +b.dataset.m; monthBox(); }; });
      }, function () { /* climate is optional: the forecast stays visible */ });
    }).catch(function () {
      if (my !== token) return;
      body.innerHTML = '<p class="wx-err" role="alert">' + T.err + '</p><button type="button" class="btn-buy" id="wx-retry">' + T.retry + "</button>";
      $("#wx-retry").onclick = function () { render(c); };
    });
  }
  function syncUrl(c) {
    var base = (he ? "" : "/en") + "/weather/" + c.slug, list = WX[c.slug];
    var cn = document.querySelector('link[rel="canonical"]'), ou = document.querySelector('meta[property="og:url"]');
    if (cn) cn.href = location.origin + base; if (ou) ou.content = location.origin + base;
    history.replaceState(null, "", base + (city > 0 ? "?city=" + slugify(list[city].en) : ""));
    var lb = document.querySelector(".langbtn"); if (lb) lb.href = (he ? "/en" : "") + "/weather/" + c.slug + (city > 0 ? "?city=" + slugify(list[city].en) : "");
  }
  function theme(c) {
    var a = c ? c.accent : "#2563EB", st = document.documentElement.style;
    st.setProperty("--accent", a); st.setProperty("--on-accent", S.onAccent(a)); st.setProperty("--accent-text", S.accentText(a));
    var tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.content = a;
  }
  function choose(c, keepCity) {
    cur = c; if (!keepCity) city = 0; theme(c);
    $("#c-flag").textContent = c.flag; $("#c-name").textContent = nm(c);
    $("#h-place").textContent = place(c) + "?";
    document.title = (he ? "מזג אוויר " : "Weather ") + place(c) + " | Ma Mezeg?";
    if (!keepCity || city > 0) syncUrl(c);
    if (!keepCity) S.swapSeo((he ? "" : "/en") + "/weather/" + c.slug);
    render(c);
  }

  /* ---------- country combobox (type to search, or open the list) ---------- */
  var active = 0, filtered = [];
  var LIST = TIPS.filter(function (c) { return WX[c.slug]; }).sort(function (a, b) { return nm(a).localeCompare(nm(b), he ? "he" : "en"); });
  function openCombo(o) {
    $("#combo").classList.toggle("open", o); $("#combo-btn").setAttribute("aria-expanded", o);
    if (o) { $("#combo-q").value = ""; renderList(""); setTimeout(function () { $("#combo-q").focus(); }, 0); }
  }
  function renderList(qs) {
    qs = qs.trim().toLowerCase();
    var rank = function (c) { var a = [c.he, c.en.toLowerCase()]; return a.indexOf(qs) >= 0 ? 0 : (a[0].indexOf(qs) === 0 || a[1].indexOf(qs) === 0) ? 1 : 2; };
    filtered = LIST.filter(function (c) {
      return !qs || c.he.indexOf(qs) >= 0 || c.en.toLowerCase().indexOf(qs) >= 0 ||
        WX[c.slug].some(function (ct) { return ct.he.indexOf(qs) >= 0 || ct.en.toLowerCase().indexOf(qs) >= 0; });
    });
    if (qs) filtered = filtered.map(function (c, i) { return [rank(c), i, c]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
    active = 0;
    var ul = $("#combo-list");
    ul.innerHTML = filtered.map(function (c, i) {
      return '<li role="option" id="opt' + i + '" aria-selected="' + (i === active) + '" data-i="' + i + '"><span>' + c.flag + "</span>" + esc(nm(c)) + '<span class="en">' + esc(he ? c.en : c.he) + "</span></li>";
    }).join("") || '<li aria-disabled="true">' + (he ? "לא נמצאה מדינה" : "No country found") + "</li>";
    ul.querySelectorAll("li[data-i]").forEach(function (li) {
      li.onclick = function () { choose(filtered[+li.dataset.i]); openCombo(false); $("#combo-btn").focus(); };
    });
  }
  function move(d) {
    if (!filtered.length) return;
    active = (active + d + filtered.length) % filtered.length;
    $("#combo-list").querySelectorAll('li[role="option"]').forEach(function (li, i) { li.setAttribute("aria-selected", i === active); });
    var o = $("#opt" + active); if (o) o.scrollIntoView({ block: "nearest" });
  }
  $("#combo-btn").onclick = function () { openCombo(!$("#combo").classList.contains("open")); };
  $("#combo-q").oninput = function (e) { renderList(e.target.value); };
  $("#combo-q").onkeydown = function (e) {
    if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Enter") { e.preventDefault(); if (filtered[active]) { choose(filtered[active]); openCombo(false); $("#combo-btn").focus(); } }
    else if (e.key === "Escape") { openCombo(false); $("#combo-btn").focus(); }
  };
  document.addEventListener("click", function (e) { if (!$("#combo").contains(e.target)) openCombo(false); });
  var rd = $("#r-date"); if (rd) rd.textContent = new Intl.DateTimeFormat(L.date_locale, { day: "numeric", month: "numeric", year: "numeric" }).format(new Date());
  var h = (location.pathname.match(/\/weather\/([^\/?#]+)/) || [])[1] || "";
  var first = h && TIPS.find(function (c) { return c.slug === h && WX[c.slug]; });
  if (first) {
    var want = (location.search.match(/[?&]city=([^&]+)/) || [])[1];
    if (want) { var ix = WX[first.slug].findIndex(function (ct) { return slugify(ct.en) === want; }); if (ix > 0) city = ix; }
    choose(first, true);
  }
})();
