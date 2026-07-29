/**
 * GstCalculator.jsx — Global GST / VAT calculator
 * ------------------------------------------------------------------
 * • 100+ countries, standard + reduced + luxury rate tiers
 * • Live rate refresh from free, key-less public APIs (vatnode → taxid),
 *   with a verified bundled dataset as fallback so it always works offline
 * • Add GST (exclusive) and Remove GST (inclusive) modes
 * • India-specific CGST / SGST / IGST split
 * • Zero dependencies. No Tailwind, no CSS file, no build config needed.
 *
 * Usage:  import GstCalculator from './GstCalculator';
 *         <GstCalculator />
 *
 * Optional props:
 *   defaultCountry  ISO-2 code, e.g. "IN" (default "IN")
 *   defaultAmount   number (default 1000)
 *   live            boolean — attempt live rate fetch (default true)
 */

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';

/* ------------------------------------------------------------------ */
/*  Bundled rate dataset (fallback + instant first paint)              */
/*  Verified against taxid.dev / EC TEDB, July 2026                    */
/* ------------------------------------------------------------------ */

const BUNDLED_UPDATED = '2026-07-01';

// [code, name, taxLabel, standard, reduced[], currency, region, luxury?]
const RAW = [
  // ---- European Union ----
  ['AT', 'Austria', 'VAT', 20, [13, 10], 'EUR', 'European Union'],
  ['BE', 'Belgium', 'VAT', 21, [12, 6], 'EUR', 'European Union'],
  ['BG', 'Bulgaria', 'VAT', 20, [9], 'EUR', 'European Union'],
  ['HR', 'Croatia', 'VAT', 25, [13, 5], 'EUR', 'European Union'],
  ['CY', 'Cyprus', 'VAT', 19, [9, 5], 'EUR', 'European Union'],
  ['CZ', 'Czech Republic', 'VAT', 21, [12], 'CZK', 'European Union'],
  ['DK', 'Denmark', 'VAT', 25, [], 'DKK', 'European Union'],
  ['EE', 'Estonia', 'VAT', 24, [13, 9], 'EUR', 'European Union'],
  ['FI', 'Finland', 'VAT', 25.5, [13.5, 10], 'EUR', 'European Union'],
  ['FR', 'France', 'TVA', 20, [10, 5.5, 2.1], 'EUR', 'European Union'],
  ['DE', 'Germany', 'MwSt', 19, [7], 'EUR', 'European Union'],
  ['GR', 'Greece', 'VAT', 24, [13, 6], 'EUR', 'European Union'],
  ['HU', 'Hungary', 'ÁFA', 27, [18, 5], 'HUF', 'European Union'],
  ['IE', 'Ireland', 'VAT', 23, [13.5, 9, 4.8], 'EUR', 'European Union'],
  ['IT', 'Italy', 'IVA', 22, [10, 5, 4], 'EUR', 'European Union'],
  ['LV', 'Latvia', 'PVN', 21, [12, 5], 'EUR', 'European Union'],
  ['LT', 'Lithuania', 'PVM', 21, [12, 5], 'EUR', 'European Union'],
  ['LU', 'Luxembourg', 'TVA', 17, [14, 8, 3], 'EUR', 'European Union'],
  ['MT', 'Malta', 'VAT', 18, [7, 5], 'EUR', 'European Union'],
  ['NL', 'Netherlands', 'BTW', 21, [9], 'EUR', 'European Union'],
  ['PL', 'Poland', 'VAT', 23, [8, 5], 'PLN', 'European Union'],
  ['PT', 'Portugal', 'IVA', 23, [13, 6], 'EUR', 'European Union'],
  ['RO', 'Romania', 'TVA', 21, [11], 'RON', 'European Union'],
  ['SK', 'Slovakia', 'DPH', 23, [19, 5], 'EUR', 'European Union'],
  ['SI', 'Slovenia', 'DDV', 22, [9.5, 5], 'EUR', 'European Union'],
  ['ES', 'Spain', 'IVA', 21, [10, 4], 'EUR', 'European Union'],
  ['SE', 'Sweden', 'Moms', 25, [12, 6], 'SEK', 'European Union'],

  // ---- Rest of Europe ----
  ['AL', 'Albania', 'VAT', 20, [6], 'ALL', 'Rest of Europe'],
  ['AM', 'Armenia', 'VAT', 20, [], 'AMD', 'Rest of Europe'],
  ['AZ', 'Azerbaijan', 'VAT', 18, [], 'AZN', 'Rest of Europe'],
  ['BA', 'Bosnia and Herzegovina', 'VAT', 17, [], 'BAM', 'Rest of Europe'],
  ['GE', 'Georgia', 'VAT', 18, [], 'GEL', 'Rest of Europe'],
  ['IS', 'Iceland', 'VSK', 24, [11], 'ISK', 'Rest of Europe'],
  ['MD', 'Moldova', 'VAT', 20, [12, 8], 'MDL', 'Rest of Europe'],
  ['ME', 'Montenegro', 'PDV', 21, [15, 7], 'EUR', 'Rest of Europe'],
  ['MK', 'North Macedonia', 'VAT', 18, [10, 5], 'MKD', 'Rest of Europe'],
  ['NO', 'Norway', 'MVA', 25, [15, 12], 'NOK', 'Rest of Europe'],
  ['RU', 'Russia', 'VAT', 22, [10], 'RUB', 'Rest of Europe'],
  ['RS', 'Serbia', 'PDV', 20, [10], 'RSD', 'Rest of Europe'],
  ['CH', 'Switzerland', 'MWST', 8.1, [3.8, 2.6], 'CHF', 'Rest of Europe'],
  ['UA', 'Ukraine', 'VAT', 20, [14, 7], 'UAH', 'Rest of Europe'],
  ['GB', 'United Kingdom', 'VAT', 20, [5], 'GBP', 'Rest of Europe'],

  // ---- Asia-Pacific ----
  ['IN', 'India', 'GST', 18, [5, 0], 'INR', 'Asia-Pacific', 40],
  ['BD', 'Bangladesh', 'VAT', 15, [10, 7.5, 5], 'BDT', 'Asia-Pacific'],
  ['KH', 'Cambodia', 'VAT', 10, [], 'KHR', 'Asia-Pacific'],
  ['CN', 'China', 'VAT', 13, [9, 6], 'CNY', 'Asia-Pacific'],
  ['HK', 'Hong Kong', '—', 0, [], 'HKD', 'Asia-Pacific'],
  ['ID', 'Indonesia', 'PPN', 11, [0], 'IDR', 'Asia-Pacific'],
  ['JP', 'Japan', 'Consumption Tax', 10, [8], 'JPY', 'Asia-Pacific'],
  ['KZ', 'Kazakhstan', 'VAT', 16, [10, 5], 'KZT', 'Asia-Pacific'],
  ['MY', 'Malaysia', 'SST', 8, [0], 'MYR', 'Asia-Pacific'],
  ['NP', 'Nepal', 'VAT', 13, [], 'NPR', 'Asia-Pacific'],
  ['PK', 'Pakistan', 'GST', 18, [], 'PKR', 'Asia-Pacific'],
  ['PH', 'Philippines', 'VAT', 12, [0], 'PHP', 'Asia-Pacific'],
  ['SG', 'Singapore', 'GST', 9, [], 'SGD', 'Asia-Pacific'],
  ['KR', 'South Korea', 'VAT', 10, [0], 'KRW', 'Asia-Pacific'],
  ['LK', 'Sri Lanka', 'VAT', 18, [], 'LKR', 'Asia-Pacific'],
  ['TW', 'Taiwan', 'VAT', 5, [], 'TWD', 'Asia-Pacific'],
  ['TH', 'Thailand', 'VAT', 7, [], 'THB', 'Asia-Pacific'],
  ['UZ', 'Uzbekistan', 'VAT', 12, [], 'UZS', 'Asia-Pacific'],
  ['VN', 'Vietnam', 'VAT', 10, [8, 5], 'VND', 'Asia-Pacific'],

  // ---- Oceania ----
  ['AU', 'Australia', 'GST', 10, [], 'AUD', 'Oceania'],
  ['NZ', 'New Zealand', 'GST', 15, [], 'NZD', 'Oceania'],

  // ---- Americas ----
  ['AR', 'Argentina', 'IVA', 21, [10.5], 'ARS', 'Americas'],
  ['BO', 'Bolivia', 'IVA', 13, [], 'BOB', 'Americas'],
  ['BR', 'Brazil', 'ICMS', 17, [12, 7], 'BRL', 'Americas'],
  ['CA', 'Canada', 'GST', 5, [], 'CAD', 'Americas'],
  ['CL', 'Chile', 'IVA', 19, [], 'CLP', 'Americas'],
  ['CO', 'Colombia', 'IVA', 19, [5], 'COP', 'Americas'],
  ['CR', 'Costa Rica', 'IVA', 13, [4, 2, 1], 'CRC', 'Americas'],
  ['DO', 'Dominican Republic', 'ITBIS', 18, [16], 'DOP', 'Americas'],
  ['EC', 'Ecuador', 'IVA', 15, [0], 'USD', 'Americas'],
  ['GT', 'Guatemala', 'IVA', 12, [], 'GTQ', 'Americas'],
  ['MX', 'Mexico', 'IVA', 16, [0], 'MXN', 'Americas'],
  ['PA', 'Panama', 'ITBMS', 7, [], 'USD', 'Americas'],
  ['PY', 'Paraguay', 'IVA', 10, [5], 'PYG', 'Americas'],
  ['PE', 'Peru', 'IGV', 18, [], 'PEN', 'Americas'],
  ['US', 'United States', 'Sales Tax', 0, [], 'USD', 'Americas'],
  ['UY', 'Uruguay', 'IVA', 22, [10], 'UYU', 'Americas'],

  // ---- Middle East ----
  ['BH', 'Bahrain', 'VAT', 10, [], 'BHD', 'Middle East'],
  ['IL', 'Israel', 'VAT', 18, [], 'ILS', 'Middle East'],
  ['JO', 'Jordan', 'GST', 16, [], 'JOD', 'Middle East'],
  ['KW', 'Kuwait', '—', 0, [], 'KWD', 'Middle East'],
  ['LB', 'Lebanon', 'VAT', 11, [], 'LBP', 'Middle East'],
  ['OM', 'Oman', 'VAT', 5, [], 'OMR', 'Middle East'],
  ['QA', 'Qatar', '—', 0, [], 'QAR', 'Middle East'],
  ['SA', 'Saudi Arabia', 'VAT', 15, [], 'SAR', 'Middle East'],
  ['TR', 'Türkiye', 'KDV', 20, [10, 1], 'TRY', 'Middle East'],
  ['AE', 'United Arab Emirates', 'VAT', 5, [0], 'AED', 'Middle East'],

  // ---- Africa ----
  ['DZ', 'Algeria', 'TVA', 19, [9], 'DZD', 'Africa'],
  ['EG', 'Egypt', 'VAT', 14, [5], 'EGP', 'Africa'],
  ['GH', 'Ghana', 'VAT', 15, [], 'GHS', 'Africa'],
  ['CI', 'Ivory Coast', 'TVA', 18, [9], 'XOF', 'Africa'],
  ['KE', 'Kenya', 'VAT', 16, [0], 'KES', 'Africa'],
  ['MA', 'Morocco', 'TVA', 20, [10], 'MAD', 'Africa'],
  ['NG', 'Nigeria', 'VAT', 7.5, [0], 'NGN', 'Africa'],
  ['ZA', 'South Africa', 'VAT', 15, [0], 'ZAR', 'Africa'],
  ['TZ', 'Tanzania', 'VAT', 18, [0], 'TZS', 'Africa'],
  ['TN', 'Tunisia', 'TVA', 19, [13, 7], 'TND', 'Africa'],
  ['UG', 'Uganda', 'VAT', 18, [0], 'UGX', 'Africa'],
];

const COUNTRIES = RAW.map(([code, name, tax, standard, reduced, currency, region, luxury]) => ({
  code,
  name,
  tax,
  standard,
  reduced,
  currency,
  region,
  luxury: luxury ?? null,
  noTax: standard === 0 && reduced.length === 0,
}));

const REGION_ORDER = [
  'Asia-Pacific',
  'European Union',
  'Rest of Europe',
  'Middle East',
  'Americas',
  'Africa',
  'Oceania',
];

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const flagOf = (code) =>
  code
    .toUpperCase()
    .replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)));

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function useCurrencyFormatter(currency) {
  return useMemo(() => {
    try {
      return new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency,
        maximumFractionDigits: 2,
        minimumFractionDigits: 2,
      });
    } catch {
      return new Intl.NumberFormat(undefined, {
        maximumFractionDigits: 2,
        minimumFractionDigits: 2,
      });
    }
  }, [currency]);
}

/** Smoothly animates a number toward its target with an ease-out curve. */
function useAnimatedNumber(target, duration = 550) {
  const [value, setValue] = useState(target);
  const fromRef = useRef(target);
  const rafRef = useRef(null);

  useEffect(() => {
    const from = fromRef.current;
    const delta = target - from;
    if (Math.abs(delta) < 0.005) {
      fromRef.current = target;
      setValue(target);
      return undefined;
    }
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = from + delta * eased;
      setValue(next);
      fromRef.current = next;
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
      else fromRef.current = target;
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => rafRef.current && cancelAnimationFrame(rafRef.current);
  }, [target, duration]);

  return value;
}

/* ------------------------------------------------------------------ */
/*  Live rate fetching                                                 */
/*  Both endpoints are free and require no API key. If the network or  */
/*  CORS blocks them, the bundled dataset is used unchanged.           */
/* ------------------------------------------------------------------ */

const SOURCES = [
  {
    name: 'vatnode (EC TEDB)',
    url: 'https://api.vatnode.dev/v1/rates',
    parse: (json) => {
      const list = Array.isArray(json) ? json : json.rates;
      if (!Array.isArray(list)) return null;
      const out = {};
      let stamp = null;
      for (const r of list) {
        const code = r.countryCode || r.country_code;
        if (!code) continue;
        const std = Number(r.standardRate ?? r.standard_rate);
        if (!Number.isFinite(std)) continue;
        const reduced = []
          .concat(r.reducedRates ?? r.reduced_rates ?? [])
          .concat(r.superReducedRate ?? [])
          .map(Number)
          .filter((n) => Number.isFinite(n));
        out[code.toUpperCase()] = { standard: std, reduced };
        stamp = stamp || r.updatedAt || r.updated_at || null;
      }
      return { rates: out, updated: stamp };
    },
  },
  {
    name: 'taxid.dev',
    url: 'https://www.taxid.dev/api/v1/rates',
    parse: (json) => {
      const list = Array.isArray(json) ? json : json.rates || json.data;
      if (!Array.isArray(list)) return null;
      const out = {};
      let stamp = null;
      for (const r of list) {
        const code = (r.country_code || r.countryCode || '').toUpperCase();
        if (!code) continue;
        const std = Number(r.standard_rate ?? r.standardRate);
        if (!Number.isFinite(std)) continue;
        const reduced = []
          .concat(r.reduced_rates ?? r.reducedRates ?? [])
          .map(Number)
          .filter((n) => Number.isFinite(n));
        out[code] = { standard: std, reduced };
        stamp = stamp || r.last_updated || r.updated_at || null;
      }
      return { rates: out, updated: stamp };
    },
  },
];

function useLiveRates(enabled) {
  const [state, setState] = useState({
    status: enabled ? 'loading' : 'bundled',
    source: null,
    updated: BUNDLED_UPDATED,
    overrides: {},
  });

  const load = useCallback(async () => {
    if (!enabled) return;
    setState((s) => ({ ...s, status: 'loading' }));
    for (const src of SOURCES) {
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 8000);
        const res = await fetch(src.url, {
          signal: ctl.signal,
          headers: { Accept: 'application/json' },
        });
        clearTimeout(timer);
        if (!res.ok) continue;
        const parsed = src.parse(await res.json());
        if (!parsed || Object.keys(parsed.rates).length < 10) continue;
        setState({
          status: 'live',
          source: src.name,
          updated: parsed.updated || new Date().toISOString().slice(0, 10),
          overrides: parsed.rates,
        });
        return;
      } catch {
        /* try the next source */
      }
    }
    setState({
      status: 'offline',
      source: null,
      updated: BUNDLED_UPDATED,
      overrides: {},
    });
  }, [enabled]);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, refresh: load };
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function GstCalculator({
  defaultCountry = 'IN',
  defaultAmount = 1000,
  live = true,
}) {
  const [amountText, setAmountText] = useState(String(defaultAmount));
  const [countryCode, setCountryCode] = useState(defaultCountry);
  const [mode, setMode] = useState('add'); // 'add' | 'remove'
  const [rate, setRate] = useState(null); // null → use standard
  const [customRate, setCustomRate] = useState('');
  const [query, setQuery] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const pickerRef = useRef(null);

  const liveRates = useLiveRates(live);

  /* ---- resolve the active country, merging any live override ---- */
  const country = useMemo(() => {
    const base = COUNTRIES.find((c) => c.code === countryCode) || COUNTRIES[0];
    const ov = liveRates.overrides[base.code];
    if (!ov) return base;
    const reduced = Array.from(new Set(ov.reduced.filter((r) => r > 0))).sort((a, b) => b - a);
    return { ...base, standard: ov.standard, reduced, isLive: true };
  }, [countryCode, liveRates.overrides]);

  /* ---- rate tiers offered for this country ---- */
  const tiers = useMemo(() => {
    const list = [{ value: country.standard, label: 'Standard' }];
    country.reduced.forEach((r) =>
      list.push({ value: r, label: r === 0 ? 'Nil / Zero' : 'Reduced' })
    );
    if (country.luxury != null) list.push({ value: country.luxury, label: 'Luxury / Sin' });
    const seen = new Set();
    return list.filter((t) => (seen.has(t.value) ? false : seen.add(t.value)));
  }, [country]);

  // Reset the chosen tier whenever the country changes.
  useEffect(() => {
    setRate(null);
    setCustomRate('');
  }, [countryCode]);

  const activeRate = useMemo(() => {
    if (customRate !== '' && Number.isFinite(parseFloat(customRate))) {
      return Math.max(0, Math.min(100, parseFloat(customRate)));
    }
    return rate ?? country.standard;
  }, [customRate, rate, country.standard]);

  /* ---- the actual maths ---- */
  const amount = Math.max(0, parseFloat(amountText.replace(/,/g, '')) || 0);
  const result = useMemo(() => {
    const r = activeRate / 100;
    if (mode === 'add') {
      const tax = amount * r;
      return { net: amount, tax, gross: amount + tax };
    }
    const net = amount / (1 + r);
    return { net, tax: amount - net, gross: amount };
  }, [amount, activeRate, mode]);

  const fmt = useCurrencyFormatter(country.currency);
  const aNet = useAnimatedNumber(result.net);
  const aTax = useAnimatedNumber(result.tax);
  const aGross = useAnimatedNumber(result.gross);

  const taxShare = result.gross > 0 ? (result.tax / result.gross) * 100 : 0;

  /* ---- country search ---- */
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = COUNTRIES.filter(
      (c) => !q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
    );
    return REGION_ORDER.map((region) => ({
      region,
      items: match.filter((c) => c.region === region),
    })).filter((g) => g.items.length);
  }, [query]);

  /* ---- close picker on outside click / Escape ---- */
  useEffect(() => {
    if (!pickerOpen) return undefined;
    const onDown = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) setPickerOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setPickerOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [pickerOpen]);

  const copySummary = async () => {
    const lines = [
      `${country.name} · ${country.tax} @ ${activeRate}%`,
      `Net:   ${fmt.format(round2(result.net))}`,
      `${country.tax}: ${fmt.format(round2(result.tax))}`,
      `Gross: ${fmt.format(round2(result.gross))}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  };

  const statusMeta = {
    loading: { dot: '#f5b83d', text: 'Fetching live rates…' },
    live: { dot: '#3ddc97', text: `Live · ${liveRates.source} · ${liveRates.updated}` },
    offline: { dot: '#7b8496', text: `Offline · bundled rates ${BUNDLED_UPDATED}` },
    bundled: { dot: '#7b8496', text: `Bundled rates · ${BUNDLED_UPDATED}` },
  }[liveRates.status];

  return (
    <div className="gstc-root">
      <style>{CSS}</style>

      <div className="gstc-card">
        {/* ---------------- header ---------------- */}
        <header className="gstc-head">
          <div>
            <h1 className="gstc-title">GST / VAT Calculator</h1>
            <p className="gstc-sub">Consumption tax for {COUNTRIES.length} countries</p>
          </div>
          <button
            type="button"
            className="gstc-status"
            onClick={liveRates.refresh}
            title="Refresh rates"
          >
            <span
              className={`gstc-dot${liveRates.status === 'loading' ? ' gstc-dot-pulse' : ''}`}
              style={{ background: statusMeta.dot }}
            />
            {statusMeta.text}
          </button>
        </header>

        {/* ---------------- country + mode ---------------- */}
        <div className="gstc-row">
          <div className="gstc-picker" ref={pickerRef}>
            <button
              type="button"
              className="gstc-select"
              onClick={() => setPickerOpen((o) => !o)}
              aria-expanded={pickerOpen}
            >
              <span className="gstc-flag">{flagOf(country.code)}</span>
              <span className="gstc-selname">{country.name}</span>
              <span className="gstc-badge">{country.tax}</span>
              <svg
                className={`gstc-chev${pickerOpen ? ' gstc-chev-up' : ''}`}
                viewBox="0 0 24 24"
                width="16"
                height="16"
              >
                <path
                  d="M6 9l6 6 6-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            {pickerOpen && (
              <div className="gstc-drop">
                <input
                  className="gstc-search"
                  autoFocus
                  placeholder="Search country…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <div className="gstc-list">
                  {filtered.map((group) => (
                    <div key={group.region}>
                      <div className="gstc-group">{group.region}</div>
                      {group.items.map((c) => {
                        const ov = liveRates.overrides[c.code];
                        const std = ov ? ov.standard : c.standard;
                        return (
                          <button
                            key={c.code}
                            type="button"
                            className={`gstc-opt${c.code === country.code ? ' gstc-opt-on' : ''}`}
                            onClick={() => {
                              setCountryCode(c.code);
                              setPickerOpen(false);
                              setQuery('');
                            }}
                          >
                            <span className="gstc-flag">{flagOf(c.code)}</span>
                            <span className="gstc-optname">{c.name}</span>
                            <span className="gstc-optrate">
                              {c.noTax ? 'no tax' : `${std}%`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                  {!filtered.length && <div className="gstc-empty">No match</div>}
                </div>
              </div>
            )}
          </div>

          <div className="gstc-toggle" role="tablist">
            <span className={`gstc-thumb${mode === 'remove' ? ' gstc-thumb-r' : ''}`} />
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'add'}
              className={mode === 'add' ? 'on' : ''}
              onClick={() => setMode('add')}
            >
              Add GST
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'remove'}
              className={mode === 'remove' ? 'on' : ''}
              onClick={() => setMode('remove')}
            >
              Remove GST
            </button>
          </div>
        </div>

        {/* ---------------- amount ---------------- */}
        <label className="gstc-amount">
          <span className="gstc-label">
            {mode === 'add' ? 'Amount excluding tax' : 'Amount including tax'}
          </span>
          <div className="gstc-amtwrap">
            <span className="gstc-cur">{country.currency}</span>
            <input
              className="gstc-input"
              inputMode="decimal"
              value={amountText}
              onChange={(e) => setAmountText(e.target.value.replace(/[^\d.,]/g, ''))}
              placeholder="0.00"
            />
          </div>
        </label>

        {/* ---------------- rate tiers ---------------- */}
        {country.noTax ? (
          <p className="gstc-note">
            {country.name} levies no national VAT/GST. Any rate below is treated as a manual
            override.
          </p>
        ) : (
          <div className="gstc-tiers">
            {tiers.map((t) => (
              <button
                key={`${t.label}-${t.value}`}
                type="button"
                className={`gstc-tier${
                  customRate === '' && activeRate === t.value ? ' gstc-tier-on' : ''
                }`}
                onClick={() => {
                  setRate(t.value);
                  setCustomRate('');
                }}
              >
                <em>{t.value}%</em>
                <small>{t.label}</small>
              </button>
            ))}
            <div className={`gstc-tier gstc-custom${customRate !== '' ? ' gstc-tier-on' : ''}`}>
              <input
                inputMode="decimal"
                value={customRate}
                onChange={(e) => setCustomRate(e.target.value.replace(/[^\d.]/g, ''))}
                placeholder="—"
              />
              <small>Custom %</small>
            </div>
          </div>
        )}

        {/* ---------------- results ---------------- */}
        <div className="gstc-results">
          <div className="gstc-bar">
            <div className="gstc-bar-net" style={{ width: `${100 - taxShare}%` }} />
            <div className="gstc-bar-tax" style={{ width: `${taxShare}%` }} />
          </div>

          <div className="gstc-grid">
            <div className="gstc-cell">
              <span>Net amount</span>
              <strong>{fmt.format(round2(aNet))}</strong>
            </div>
            <div className="gstc-cell gstc-cell-tax">
              <span>
                {country.tax} @ {activeRate}%
              </span>
              <strong>{fmt.format(round2(aTax))}</strong>
            </div>
            <div className="gstc-cell gstc-cell-total">
              <span>Gross total</span>
              <strong>{fmt.format(round2(aGross))}</strong>
            </div>
          </div>

          {/* India split */}
          {country.code === 'IN' && result.tax > 0 && (
            <div className="gstc-split">
              <div>
                <span>CGST {activeRate / 2}%</span>
                <b>{fmt.format(round2(result.tax / 2))}</b>
              </div>
              <div>
                <span>SGST {activeRate / 2}%</span>
                <b>{fmt.format(round2(result.tax / 2))}</b>
              </div>
              <div className="gstc-split-alt">
                <span>IGST {activeRate}% (inter-state)</span>
                <b>{fmt.format(round2(result.tax))}</b>
              </div>
            </div>
          )}

          <button type="button" className="gstc-copy" onClick={copySummary}>
            {copied ? '✓ Copied' : 'Copy breakdown'}
          </button>
        </div>

        <footer className="gstc-foot">
          Rates are indicative and change often — confirm against the tax authority before using
          them on invoices.
        </footer>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Styles (scoped by the .gstc- prefix, no external CSS needed)       */
/* ------------------------------------------------------------------ */

const CSS = `
.gstc-root{
  --bg1:#0b0f1a; --bg2:#141b2e;
  --line:rgba(255,255,255,.09);
  --txt:#eef1f7; --mut:#8f9ab2;
  --acc:#7c8cff; --acc2:#4ad6c0;
  font-family:ui-sans-serif,-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Roboto,sans-serif;
  display:flex;justify-content:center;padding:32px 16px;
  background:radial-gradient(1100px 600px at 15% -10%,#1e2a52 0%,transparent 55%),
             radial-gradient(900px 500px at 95% 110%,#123f3a 0%,transparent 55%),
             linear-gradient(160deg,var(--bg1),var(--bg2));
  min-height:100%;color:var(--txt);box-sizing:border-box;
}
.gstc-root *{box-sizing:border-box}
.gstc-card{
  width:100%;max-width:560px;padding:28px;border-radius:24px;
  background:rgba(255,255,255,.045);
  border:1px solid var(--line);
  backdrop-filter:blur(22px);-webkit-backdrop-filter:blur(22px);
  box-shadow:0 30px 70px -25px rgba(0,0,0,.75),inset 0 1px 0 rgba(255,255,255,.07);
  animation:gstc-in .5s cubic-bezier(.22,1,.36,1);
}
@keyframes gstc-in{from{opacity:0;transform:translateY(14px) scale(.985)}to{opacity:1;transform:none}}

.gstc-head{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;margin-bottom:22px}
.gstc-title{margin:0;font-size:21px;font-weight:650;letter-spacing:-.02em}
.gstc-sub{margin:4px 0 0;font-size:12.5px;color:var(--mut)}
.gstc-status{
  display:inline-flex;align-items:center;gap:7px;flex-shrink:0;
  font:inherit;font-size:11px;color:var(--mut);cursor:pointer;
  padding:6px 11px;border-radius:999px;border:1px solid var(--line);
  background:rgba(255,255,255,.03);transition:.2s;text-align:left;
}
.gstc-status:hover{color:var(--txt);border-color:rgba(255,255,255,.2)}
.gstc-dot{width:6px;height:6px;border-radius:50%;flex-shrink:0}
.gstc-dot-pulse{animation:gstc-pulse 1.1s ease-in-out infinite}
@keyframes gstc-pulse{0%,100%{opacity:1}50%{opacity:.25}}

.gstc-row{display:flex;gap:10px;margin-bottom:16px;flex-wrap:wrap}
.gstc-picker{position:relative;flex:1 1 240px;min-width:200px}
.gstc-select{
  width:100%;display:flex;align-items:center;gap:9px;
  padding:13px 14px;border-radius:14px;cursor:pointer;
  background:rgba(255,255,255,.05);border:1px solid var(--line);
  color:var(--txt);font:inherit;font-size:14px;transition:.2s;
}
.gstc-select:hover{background:rgba(255,255,255,.08);border-color:rgba(124,140,255,.45)}
.gstc-flag{font-size:17px;line-height:1}
.gstc-selname{flex:1;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gstc-badge{
  font-size:10px;letter-spacing:.04em;padding:3px 7px;border-radius:6px;
  background:rgba(124,140,255,.16);color:#b3bcff;
}
.gstc-chev{transition:transform .25s;color:var(--mut);flex-shrink:0}
.gstc-chev-up{transform:rotate(180deg)}

.gstc-drop{
  position:absolute;z-index:40;top:calc(100% + 8px);left:0;right:0;
  background:#161d31;border:1px solid var(--line);border-radius:16px;
  box-shadow:0 26px 55px -14px rgba(0,0,0,.8);overflow:hidden;
  animation:gstc-drop .18s cubic-bezier(.22,1,.36,1);
}
@keyframes gstc-drop{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
.gstc-search{
  width:100%;padding:12px 14px;border:0;border-bottom:1px solid var(--line);
  background:transparent;color:var(--txt);font:inherit;font-size:13.5px;outline:none;
}
.gstc-search::placeholder{color:var(--mut)}
.gstc-list{max-height:270px;overflow-y:auto;padding:6px}
.gstc-list::-webkit-scrollbar{width:8px}
.gstc-list::-webkit-scrollbar-thumb{background:rgba(255,255,255,.13);border-radius:8px}
.gstc-group{
  padding:9px 10px 5px;font-size:10px;text-transform:uppercase;
  letter-spacing:.09em;color:var(--mut);
}
.gstc-opt{
  width:100%;display:flex;align-items:center;gap:9px;padding:9px 10px;
  border:0;border-radius:9px;background:transparent;color:var(--txt);
  font:inherit;font-size:13.5px;cursor:pointer;text-align:left;transition:background .13s;
}
.gstc-opt:hover{background:rgba(255,255,255,.07)}
.gstc-opt-on{background:rgba(124,140,255,.16)}
.gstc-optname{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gstc-optrate{font-size:12px;color:var(--mut);font-variant-numeric:tabular-nums}
.gstc-empty{padding:18px;text-align:center;color:var(--mut);font-size:13px}

.gstc-toggle{
  position:relative;display:flex;padding:4px;border-radius:14px;
  background:rgba(255,255,255,.05);border:1px solid var(--line);flex:0 0 auto;
}
.gstc-toggle button{
  position:relative;z-index:1;border:0;background:transparent;cursor:pointer;
  padding:9px 15px;border-radius:11px;font:inherit;font-size:13px;
  color:var(--mut);transition:color .2s;white-space:nowrap;
}
.gstc-toggle button.on{color:#fff}
.gstc-thumb{
  position:absolute;top:4px;left:4px;height:calc(100% - 8px);width:calc(50% - 4px);
  border-radius:11px;background:linear-gradient(135deg,var(--acc),#5a6bf0);
  box-shadow:0 6px 16px -6px rgba(124,140,255,.85);
  transition:transform .32s cubic-bezier(.22,1,.36,1);
}
.gstc-thumb-r{transform:translateX(100%)}

.gstc-amount{display:block;margin-bottom:16px}
.gstc-label{display:block;font-size:12px;color:var(--mut);margin-bottom:7px}
.gstc-amtwrap{
  display:flex;align-items:center;gap:10px;padding:14px 16px;border-radius:16px;
  background:rgba(255,255,255,.05);border:1px solid var(--line);transition:.2s;
}
.gstc-amtwrap:focus-within{border-color:var(--acc);box-shadow:0 0 0 4px rgba(124,140,255,.14)}
.gstc-cur{font-size:12px;color:var(--mut);letter-spacing:.05em;flex-shrink:0}
.gstc-input{
  flex:1;min-width:0;border:0;background:transparent;color:var(--txt);
  font:inherit;font-size:27px;font-weight:600;letter-spacing:-.02em;outline:none;
  font-variant-numeric:tabular-nums;
}
.gstc-input::placeholder{color:#4c5570}

.gstc-tiers{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:20px}
.gstc-tier{
  flex:1 1 82px;display:flex;flex-direction:column;align-items:center;gap:2px;
  padding:10px 8px;border-radius:13px;cursor:pointer;
  background:rgba(255,255,255,.04);border:1px solid var(--line);
  color:var(--txt);font:inherit;transition:.18s;
}
.gstc-tier:hover{background:rgba(255,255,255,.08)}
.gstc-tier em{font-style:normal;font-size:15px;font-weight:640;font-variant-numeric:tabular-nums}
.gstc-tier small{font-size:10px;color:var(--mut);text-align:center}
.gstc-tier-on{
  background:rgba(124,140,255,.17);border-color:rgba(124,140,255,.6);
  box-shadow:0 0 0 3px rgba(124,140,255,.1);
}
.gstc-custom input{
  width:100%;border:0;background:transparent;color:var(--txt);text-align:center;
  font:inherit;font-size:15px;font-weight:640;outline:none;font-variant-numeric:tabular-nums;
}
.gstc-custom input::placeholder{color:#4c5570}
.gstc-note{font-size:12.5px;color:var(--mut);margin:0 0 18px;line-height:1.5}

.gstc-results{
  padding:18px;border-radius:18px;
  background:linear-gradient(150deg,rgba(124,140,255,.1),rgba(74,214,192,.07));
  border:1px solid var(--line);
}
.gstc-bar{display:flex;height:7px;border-radius:99px;overflow:hidden;background:rgba(0,0,0,.3);margin-bottom:16px}
.gstc-bar-net{background:linear-gradient(90deg,#5a6bf0,var(--acc));transition:width .5s cubic-bezier(.22,1,.36,1)}
.gstc-bar-tax{background:linear-gradient(90deg,var(--acc2),#8ff0dd);transition:width .5s cubic-bezier(.22,1,.36,1)}

.gstc-grid{display:flex;flex-direction:column;gap:1px;background:var(--line);border-radius:13px;overflow:hidden}
.gstc-cell{
  display:flex;justify-content:space-between;align-items:baseline;gap:12px;
  padding:12px 14px;background:rgba(12,17,30,.55);
}
.gstc-cell span{font-size:12.5px;color:var(--mut)}
.gstc-cell strong{font-size:16px;font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.gstc-cell-tax strong{color:var(--acc2)}
.gstc-cell-total{background:rgba(124,140,255,.14)}
.gstc-cell-total span{color:#c3cbff}
.gstc-cell-total strong{font-size:20px;font-weight:680}

.gstc-split{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.gstc-split>div{
  flex:1 1 110px;padding:9px 11px;border-radius:11px;
  background:rgba(0,0,0,.28);border:1px solid var(--line);
}
.gstc-split span{display:block;font-size:10.5px;color:var(--mut);margin-bottom:3px}
.gstc-split b{font-size:13.5px;font-weight:600;font-variant-numeric:tabular-nums}
.gstc-split-alt{flex-basis:100%;opacity:.72}

.gstc-copy{
  width:100%;margin-top:14px;padding:11px;border-radius:12px;cursor:pointer;
  background:rgba(255,255,255,.06);border:1px solid var(--line);
  color:var(--txt);font:inherit;font-size:13px;transition:.18s;
}
.gstc-copy:hover{background:rgba(255,255,255,.11);border-color:rgba(255,255,255,.22)}
.gstc-copy:active{transform:scale(.985)}

.gstc-foot{margin-top:16px;font-size:11px;color:var(--mut);line-height:1.55;text-align:center}

@media (max-width:520px){
  .gstc-card{padding:20px;border-radius:20px}
  .gstc-row{flex-direction:column}
  .gstc-toggle{width:100%}
  .gstc-toggle button{flex:1}
  .gstc-input{font-size:24px}
}
@media (prefers-reduced-motion:reduce){
  .gstc-root *,.gstc-root *::before{animation:none!important;transition:none!important}
}
`;
