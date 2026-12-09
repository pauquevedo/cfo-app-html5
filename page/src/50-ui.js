// UI helpers: actions, tags, numbers, tables, sparklines, bars, and the ECharts figure layer.
var ACTIONS = [], CH = [], EC = [];
var FONT = "'Red Hat Text', system-ui, -apple-system, 'Segoe UI', sans-serif";
function act(fn) { ACTIONS.push(fn); return ACTIONS.length - 1; }
function each(list, fn) { return (list || []).map(fn).join(''); }
function plain(s) { return String(s).replace(/<[^>]+>/g, '').replace(/"/g, '&quot;'); }
function btn(fn, cls, label, key, pressed) {
  return '<button type="button" class="' + cls + '" data-a="' + act(fn) + '"' + (key ? ' data-k="' + key + '"' : '') + (pressed == null ? '' : ' aria-pressed="' + (pressed ? 'true' : 'false') + '"') + '>' + label + '</button>';
}
function tag(kind, text) { var k = kind === 'live' ? 'live' : kind === 'ref' ? 'ref' : 'sample'; return '<span class="tg tg-' + k + '">' + (text || (k === 'live' ? 'Live' : k === 'ref' ? 'Dated research' : 'Sample')) + '</span>'; }
// A traffic-light status: a shape and a word, never colour alone.
var LT = { green: 'Green', amber: 'Amber', red: 'Red' };
function light(status) { return '<span class="lt lt-' + (LT[status] ? status : 'none') + '">' + (LT[status] || 'No reading') + '</span>'; }
function chip(word, tone) { return '<span class="chip chip-' + (tone || 'mute') + '">' + word + '</span>'; }
function pills(list, key) { return '<div class="pills">' + each(list, function (p) { return btn(p.pick, 'pill', p.label + (p.n != null ? '<b>' + p.n + '</b>' : ''), key + '-' + p.id, !!p.on); }) + '</div>'; }

// numbers
// The data file carries two decimals. Rounding those to one must go by the decimal digits (6.55 reads 6.6), not by the binary value behind them.
function fx(v, d) { var p = Math.pow(10, d); return (Math.round(Math.abs(v) * p + 1e-7) / p).toFixed(d); }
function num(v, d, unit) {
  if (v == null || !isFinite(v)) return '–';
  d = d == null ? 1 : d;
  return (Math.abs(v) < Math.pow(10, -d) / 2 ? '' : v > 0 ? '+' : '−') + fx(v, d) + (unit == null ? '%' : unit);
}
function chg(v, d, unit) { return '<span' + (v < -Math.pow(10, -(d == null ? 1 : d)) / 2 ? ' class="neg"' : '') + '>' + num(v, d, unit) + '</span>'; }
function txtTone(s) { return /^[−-]/.test(String(s)) ? '<span class="neg">' + s + '</span>' : s; }
function dlt(v, d, unit, plainTone) {
  if (v == null || !isFinite(v)) return '–';
  d = d == null ? 1 : d;
  var flat = Math.abs(v) < Math.pow(10, -d) / 2;
  return '<span' + (!flat && v < 0 && !plainTone ? ' class="neg"' : '') + '>' + (flat ? '' : '<i class="ar ' + (v > 0 ? 'up' : 'dn') + '"></i>') + fx(v, d) + (unit == null ? '%' : unit) + '</span>';
}
function big(v) { return Math.abs(v) >= 100 ? Math.abs(v).toFixed(0) : Math.abs(v).toFixed(1); }

function stats(list) {
  return '<dl class="stats">' + each(list, function (k) {
    return '<div class="stat"><dt>' + k.l + '</dt><dd' + (k.t === 'alarm' ? ' class="neg"' : '') + '>' + k.v + '</dd>' + (k.s ? '<small>' + k.s + '</small>' : '') + (k.chip ? chip(k.chip[0], k.chip[1]) : '') + '</div>';
  }) + '</dl>';
}
// head: label or [label, class]; rows: arrays of cell HTML, or {grp: label} for a group heading
function table(head, rows, o) {
  o = o || {};
  var al = head.map(function (h) { return Array.isArray(h) ? h[1] || '' : ''; });
  var th = head.map(function (h, i) { return '<th scope="col"' + (al[i] ? ' class="' + al[i] + '"' : '') + '>' + (Array.isArray(h) ? h[0] : h) + '</th>'; }).join('');
  var tr = rows.map(function (r) {
    if (r.grp) return '<tr class="grp"><th colspan="' + head.length + '" scope="colgroup">' + r.grp + '</th></tr>';
    return '<tr>' + r.map(function (c, i) { return '<td' + (al[i] ? ' class="' + al[i] + '"' : '') + '>' + c + '</td>'; }).join('') + '</tr>';
  }).join('');
  var t = '<table class="t' + (o.cls ? ' ' + o.cls : '') + '"' + (o.min ? ' style="--min:' + o.min + 'px"' : '') + '><thead><tr>' + th + '</tr></thead><tbody>' + tr + '</tbody></table>';
  return o.bare ? t : '<div class="tw">' + t + '</div>';
}
function spark(vals, o) {
  o = o || {};
  var v = (vals || []).filter(function (x) { return x != null && isFinite(x); });
  if (v.length < 2) return '';
  var w = 120, h = 30, mn = Math.min.apply(null, v), mx = Math.max.apply(null, v), r = (mx - mn) || 1;
  function Y(x) { return h - 3 - (x - mn) / r * (h - 6); }
  var pts = v.map(function (x, i) { return (i * w / (v.length - 1)).toFixed(1) + ',' + Y(x).toFixed(1); }).join(' ');
  return '<span class="spk"' + (o.color ? ' style="--c:' + o.color + '"' : '') + '><svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true">' + (o.area === false ? '' : '<polygon points="0,' + h + ' ' + pts + ' ' + w + ',' + h + '"/>') + '<polyline points="' + pts + '"/></svg><i style="top:' + (Y(v[v.length - 1]) / h * 100).toFixed(1) + '%"></i></span>';
}
function hbars(rows, o) {
  o = o || {};
  var mx = o.max || Math.max.apply(null, rows.map(function (r) { return Math.abs(r.v); })) || 1;
  return '<div style="' + (o.lw ? '--lw:' + o.lw + 'px;' : '') + (o.vw ? '--vw:' + o.vw + 'px' : '') + '">' + each(rows, function (r) {
    return '<div class="hb"><span>' + r.l + '</span><div class="tr"><div class="fl" style="width:' + Math.min(100, Math.abs(r.v) / mx * 100).toFixed(1) + '%' + (r.c ? ';--c:' + r.c : '') + '"></div>' + (o.mk != null ? '<i class="mkr" style="left:' + (o.mk / mx * 100).toFixed(1) + '%"></i>' : '') + '</div><span class="v">' + r.t + '</span></div>';
  }) + '</div>';
}
function dbars(rows, o) {
  o = o || {};
  var lo = Math.min.apply(null, rows.map(function (r) { return r.v; }).concat([0, o.lo || 0])), hi = Math.max.apply(null, rows.map(function (r) { return r.v; }).concat([0, o.hi || 0])), span = (hi - lo) || 1, z = -lo / span * 100;
  return '<div style="--z:' + z.toFixed(1) + '%;' + (o.lw ? '--lw:' + o.lw + 'px;' : '') + (o.vw ? '--vw:' + o.vw + 'px' : '') + '">' + each(rows, function (r) {
    var w = (Math.abs(r.v) / span * 100).toFixed(1);
    return '<div class="hb dv"><span>' + r.l + '</span><div class="tr"><div class="fl ' + (r.v >= 0 ? 'p' : 'n') + '" style="width:' + w + '%;' + (r.v >= 0 ? 'left:' + z.toFixed(1) + '%' : 'left:auto;right:' + (100 - z).toFixed(1) + '%') + (r.c ? ';background:' + r.c : '') + '"></div></div><span class="v">' + r.t + '</span></div>';
  }) + '</div>';
}
function legend(items) { return '<div class="lg">' + each(items, function (i) { return '<span><i class="' + (i[2] || '') + '" style="color:' + i[1] + '"></i>' + i[0] + '</span>'; }) + '</div>'; }

// ---------- ECharts layer ----------
function tok() {
  var cs = getComputedStyle(document.documentElement);
  function g(n) { return cs.getPropertyValue(n).trim(); }
  return { ink: g('--ink'), ink2: g('--ink-2'), ink3: g('--ink-3'), rule: g('--rule'), grid: g('--grid'), paper: g('--paper'), well: g('--well'),
    c1: g('--c1'), c2: g('--c2'), c3: g('--c3'), cx: g('--cx'), cool: g('--cool'), warm: g('--warm'), alarm: g('--alarm'), neutral: g('--neutral'), tipBg: g('--tip-bg'), tipInk: g('--tip-ink') };
}
// Text on a coloured fill: near black or white, whichever has the higher contrast on that colour (any mode, any palette)
function inkOn(hex) {
  hex = String(hex || '').replace('#', ''); if (hex.length === 3) hex = hex.replace(/(.)/g, '$1$1');
  if (!/^[0-9a-f]{6}$/i.test(hex)) return '#111318';
  var n = parseInt(hex, 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  var L = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return (L + 0.05) / 0.0567 >= 1.05 / (L + 0.05) ? '#111318' : '#ffffff';
}
function hexA(hex, a) {
  hex = hex.replace('#', ''); if (hex.length === 3) hex = hex.replace(/(.)/g, '$1$1');
  var n = parseInt(hex, 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
}
function ticks(n, k) { var t = []; k = Math.max(2, Math.min(k, n)); for (var j = 0; j < k; j++) t.push(Math.round((n - 1) * j / (k - 1))); return t; }
function lastIdx(a) { for (var i = a.length - 1; i >= 0; i--) if (a[i] != null) return i; return 0; }
function niceRange(lo, hi, pad) {
  var span = (hi - lo) || 1; lo -= span * (pad || 0.08); hi += span * (pad || 0.08); span = hi - lo;
  var raw = span / 4, mag = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 2.5, 5, 10].map(function (m) { return m * mag; }).filter(function (x) { return x >= raw; })[0] || 10 * mag;
  return [Math.floor(lo / st) * st, Math.ceil(hi / st) * st, st];
}
function tipHtml(title, rows, noteTxt) {
  return '<div class="tt"><div class="tt-h">' + title + '</div>' + rows.map(function (r) { return '<div class="tt-r"><i style="color:' + r.c + '"></i><span>' + r.n + '</span><b>' + r.v + '</b></div>'; }).join('') + (noteTxt ? '<div class="tt-n">' + noteTxt + '</div>' : '') + '</div>';
}
function ecBase(k) {
  var dk = isDark();
  return { animation: false, textStyle: { fontFamily: FONT },
    tooltip: { trigger: 'axis', confine: true, backgroundColor: k.tipBg, borderWidth: 1, borderColor: dk ? 'rgba(255,255,255,0.08)' : 'rgba(17,19,24,0.08)', padding: 0, textStyle: { color: k.tipInk, fontFamily: FONT, fontSize: 13 },
      extraCssText: 'border-radius:10px;box-shadow:' + (dk ? '0 12px 32px rgba(0,0,0,.5)' : '0 12px 32px rgba(17,19,24,.16)'), axisPointer: { type: 'line', lineStyle: { color: k.ink3, width: 1, type: 'solid' }, label: { show: false } } } };
}
function xCat(k, labels, tk, gap) {
  var set = {}; (tk || []).forEach(function (i) { set[i] = 1; });
  return { type: 'category', data: labels, boundaryGap: !!gap, axisLine: { lineStyle: { color: k.rule } }, axisTick: { show: false }, axisPointer: { label: { show: false } },
    axisLabel: { color: k.ink3, fontSize: 12, fontFamily: FONT, margin: 10, interval: tk ? function (i) { return !!set[i]; } : (gap ? 0 : 'auto'), hideOverlap: true, showMinLabel: true, showMaxLabel: true, alignMinLabel: gap ? null : 'left', alignMaxLabel: gap ? null : 'right' } };
}
function yVal(k, o) {
  var a = { type: 'value', scale: true, axisLine: { show: false }, axisTick: { show: false }, splitLine: { lineStyle: { color: k.grid, width: 1, type: 'solid' } }, axisPointer: { show: false },
    axisLabel: { color: k.ink3, fontSize: 12, fontFamily: FONT, margin: 10 } };
  o = o || {};
  ['min', 'max', 'interval', 'splitNumber', 'scale'].forEach(function (p) { if (o[p] != null) a[p] = o[p]; });
  if (o.fmt) a.axisLabel.formatter = o.fmt;
  return a;
}
// s: {x, xl, ticks, series:[{name,data,color,width,dash,area,end,dot,aux}], min,max,step,split,yfmt,vfmt, refs, zones, band, pieces, tip, right, top}
function lineOpt(s) {
  var k = tok(), o = ecBase(k), ser = [];
  if (s.band) {
    ser.push({ type: 'line', data: s.band.lo, stack: 'band', symbol: 'none', lineStyle: { opacity: 0 }, silent: true, z: 1, emphasis: { disabled: true } });
    ser.push({ type: 'line', data: s.band.hi.map(function (v, i) { return v - s.band.lo[i]; }), stack: 'band', symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { color: s.band.color, opacity: 0.13 }, silent: true, z: 1, emphasis: { disabled: true } });
  }
  var main0 = ser.length;
  s.series.forEach(function (r, j) {
    var vm = s.pieces && j === 0;
    var e = { type: 'line', name: r.name, data: r.data, showSymbol: false, symbol: 'circle', symbolSize: 8, z: r.aux ? 2 : 3, connectNulls: false,
      lineStyle: { width: r.width || 2, type: r.dash ? [5, 4] : 'solid', cap: 'round', join: 'round' }, itemStyle: { borderColor: k.paper, borderWidth: 2 }, emphasis: { disabled: true } };
    if (!vm) { e.lineStyle.color = r.color; e.itemStyle.color = r.color; }
    if (r.area) e.areaStyle = { color: r.color, opacity: 0.1 };
    if (r.end) { e.endLabel = { show: true, formatter: typeof r.end === 'function' ? function (p) { return r.end(p.value); } : r.end, color: k.ink, fontSize: 13, fontFamily: FONT, fontWeight: 600, distance: 9 }; e.labelLayout = { moveOverlap: 'shiftY' }; }
    if (r.dot) { var li = lastIdx(r.data); e.markPoint = { silent: true, symbol: 'circle', symbolSize: 10, animation: false, label: { show: false }, itemStyle: { color: r.dotColor || r.color, borderColor: k.paper, borderWidth: 2 }, data: [{ coord: [li, r.data[li]] }] }; }
    ser.push(e);
  });
  var m = ser[main0];
  if (s.refs && s.refs.length) m.markLine = { silent: true, symbol: 'none', animation: false, data: s.refs.map(function (r) {
    return { yAxis: r.y, lineStyle: { color: r.color || k.ink3, type: [4, 4], width: 1 }, label: { show: !!r.label, formatter: r.label || '', position: r.pos || 'insideEndTop', color: k.ink2, fontSize: 12, fontFamily: FONT } }; }) };
  if (s.zones) m.markArea = { silent: true, animation: false, data: s.zones.map(function (z) {
    return [{ yAxis: z.from, name: z.label || '', itemStyle: { color: z.fill }, label: { show: !!z.label, position: 'insideTopLeft', color: k.ink2, fontSize: 12, fontFamily: FONT, distance: 6 } }, { yAxis: z.to }]; }) };
  o.grid = { left: 2, right: s.right != null ? s.right : 16, top: s.top != null ? s.top : 14, bottom: 2, containLabel: true };
  o.xAxis = xCat(k, s.x, s.ticks);
  o.yAxis = yVal(k, { min: s.min, max: s.max, interval: s.step, splitNumber: s.split, fmt: s.yfmt });
  o.series = ser;
  if (s.pieces) o.visualMap = { type: 'piecewise', show: false, dimension: 1, seriesIndex: main0, pieces: s.pieces, outOfRange: { color: k.neutral } };
  o.tooltip.formatter = function (ps) {
    var i = ps[0].dataIndex;
    return s.tip ? s.tip(i) : tipHtml((s.xl || s.x)[i], s.series.filter(function (r) { return !r.hideTip; }).map(function (r) { return { c: r.color, n: r.name, v: r.data[i] == null ? '–' : (s.vfmt || String)(r.data[i]) }; }));
  };
  return o;
}
// s: {x, series:[{name,data,color,colors,label}], max, yfmt, vfmt, refs, tip}
function colOpt(s) {
  var k = tok(), o = ecBase(k);
  o.tooltip.axisPointer = { type: 'shadow', shadowStyle: { color: hexA(k.ink3, 0.1) }, label: { show: false } };
  o.grid = { left: 2, right: 8, top: s.top != null ? s.top : 26, bottom: 2, containLabel: true };
  o.xAxis = xCat(k, s.x, null, true);
  o.yAxis = yVal(k, { scale: false, max: s.max, min: s.min, splitNumber: s.split || 4, fmt: s.yfmt });
  o.series = s.series.map(function (r) {
    return { type: 'bar', name: r.name, barMaxWidth: 24, barGap: '14%', emphasis: { disabled: true },
      data: r.data.map(function (v, i) { return { value: v, itemStyle: { color: r.colors ? r.colors[i] : r.color, borderRadius: v < 0 ? [0, 0, 4, 4] : [4, 4, 0, 0] } }; }),
      label: r.label ? { show: true, position: 'top', color: k.ink, fontSize: 13, fontFamily: FONT, formatter: function (p) { return r.label(p.dataIndex); } } : { show: false } };
  });
  if (s.refs && s.refs.length) o.series[0].markLine = { silent: true, symbol: 'none', animation: false, data: s.refs.map(function (r) {
    return { yAxis: r.y, lineStyle: { color: r.color || k.ink3, type: r.solid ? 'solid' : [4, 4], width: 1 }, label: { show: !!r.label, formatter: r.label || '', position: 'insideEndTop', color: k.ink2, fontSize: 12, fontFamily: FONT } }; }) };
  o.tooltip.formatter = function (ps) {
    var i = ps[0].dataIndex;
    return s.tip ? s.tip(i) : tipHtml(s.x[i], s.series.map(function (r) { return { c: r.colors ? r.colors[i] : r.color, n: r.name, v: (s.vfmt || String)(r.data[i]) }; }));
  };
  return o;
}
function tblOf(first, labels, series, vfmt) {
  return { head: [first].concat(series.map(function (r) { return [r.name, 'r']; })), rows: labels.map(function (l, i) { return [l].concat(series.map(function (r) { return r.data[i] == null ? '–' : (r.fmt || vfmt || String)(r.data[i]); })); }).reverse() };
}
// A titled figure: the title states the finding. o: {sub, legend, h, opt, tbl, note, q, group, big, hx}; q is the pull quote under it
function fig(id, title, o) {
  o = o || {};
  var tv = o.tbl && C.state.tv[id], body, hx = o.hx || 'h4';
  if (tv) body = '<div class="tw tv">' + table(o.tbl.head, o.tbl.rows, { bare: 1 }) + '</div>';
  else { CH.push({ id: id, opt: o.opt, group: o.group }); body = '<div class="ec" id="ec-' + id + '" style="height:' + (o.h || 260) + 'px" role="img" aria-label="' + plain(title) + '"></div>'; }
  var tools = (o.legend ? legend(o.legend) : '<span></span>') + (o.tbl ? btn(function () { var t = Object.assign({}, C.state.tv); t[id] = !t[id]; C.setState({ tv: t }); }, 'b b-s', tv ? 'Show chart' : 'Show table', 'tv-' + id) : '');
  return '<figure class="fig"><figcaption class="fig-h"><' + hx + ' class="ft' + (o.big ? ' ft-l' : '') + '">' + title + '</' + hx + '>' + (o.sub ? '<p class="fs">' + o.sub + '</p>' : '') + '</figcaption><div class="fig-t">' + tools + '</div>' + body + (o.note ? '<p class="note">' + o.note + '</p>' : '') + (o.q || '') + '</figure>';
}
function mini(id, h, opt, group, label) { CH.push({ id: id, opt: opt, group: group }); return '<div class="ec" id="ec-' + id + '" style="height:' + h + 'px" role="img" aria-label="' + plain(label || '') + '"></div>'; }
function disposeCharts() { EC.forEach(function (c) { try { c.dispose(); } catch (e) {} }); EC = []; }
function mountCharts() {
  var groups = {};
  CH.forEach(function (sp) {
    var el = document.getElementById('ec-' + sp.id); if (!el) return;
    if (!window.echarts) { el.className = 'ec ec-off'; el.textContent = 'The chart library could not be loaded. Use "Show table" where it is offered, or reload the page.'; return; }
    try {
      var c = echarts.init(el, null, { renderer: 'canvas' });
      c.setOption(typeof sp.opt === 'function' ? sp.opt() : sp.opt);
      if (sp.group) { c.group = sp.group; groups[sp.group] = 1; }
      EC.push(c);
    } catch (e) { el.className = 'ec ec-off'; el.textContent = 'This chart could not be drawn.'; if (window.console) console.error('chart ' + sp.id, e); }
  });
  if (window.echarts) Object.keys(groups).forEach(function (g) { echarts.connect(g); });
}
function markWide() { var w = document.querySelectorAll('.tw'); for (var i = 0; i < w.length; i++) { var more = w[i].scrollWidth > w[i].clientWidth + 4; if (more !== w[i].classList.contains('more')) w[i].classList.toggle('more', more); } }
window.addEventListener('resize', function () { EC.forEach(function (c) { c.resize(); }); markWide(); });
