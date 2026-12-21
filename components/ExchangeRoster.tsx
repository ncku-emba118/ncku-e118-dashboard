'use client';

/**
 * 兩班通訊錄（E118 × E119）— client 端互動：兩班切換、搜尋、產業／地區／班別篩選、排序。
 * 資料由 server component（app/exchange/page.tsx）以 props 傳入，不在 client bundle 內靜態打包。
 * 視覺與互動對照 交換名冊_v5.html；樣式在 app/exchange/exchange.css（全部 .x- 前綴，避免汙染班網其他頁）。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type RosterPerson = {
  n: string; // 姓名
  b: string; // 班別（南班／北班）
  c: string; // 公司（可為空字串）
  t: string; // 職稱（可為空字串）
  i: string; // 產業
  ct?: string; // 公司所在地區（E119 沒有）
  g?: string; // 組別（E119 才有，目前不顯示）
};
export type RosterData = { e118: RosterPerson[]; e119: RosterPerson[] };
type ClassCode = 'e118' | 'e119';
type SortKey = 'orig' | 'surname' | 'ind' | 'city';
type Row = { x: RosterPerson; i: number };

const CATS = [
  '製造業 / 精密加工',
  '半導體 / 科技',
  '服務業 / 零售 / 餐飲',
  '工程 / 建築 / 機電',
  '醫療 / 生技',
  '貿易 / 跨境',
  '金融 / 會計 / 顧問',
  '能源 / 永續',
  '其他',
];
const SORTS: { k: SortKey; label: string }[] = [
  { k: 'orig', label: '原始' },
  { k: 'surname', label: '姓氏' },
  { k: 'ind', label: '產業' },
  { k: 'city', label: '地區' },
];

function pad(n: number) {
  return (n < 10 ? '00' : n < 100 ? '0' : '') + n;
}

function Hl({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>;
  const lo = text.toLowerCase();
  const ql = q.toLowerCase();
  const out: React.ReactNode[] = [];
  let i = 0;
  let k: number;
  let key = 0;
  while ((k = lo.indexOf(ql, i)) > -1) {
    if (k > i) out.push(text.slice(i, k));
    out.push(<mark key={key++}>{text.slice(k, k + q.length)}</mark>);
    i = k + q.length;
  }
  out.push(text.slice(i));
  return <>{out}</>;
}

function Card({ r, q, showInd }: { r: Row; q: string; showInd: boolean }) {
  const { x } = r;
  return (
    <article className="x-card">
      <div className="x-top">
        <span className="x-idx">{pad(r.i + 1)}</span>
        <span className="x-tags">
          {showInd && <span className="x-ind">{x.i}</span>}
          <span className={'x-bd' + (x.b === '北班' ? ' x-n' : '')}>{x.b}</span>
        </span>
      </div>
      <h3 className="x-nm"><Hl text={x.n} q={q} /></h3>
      {x.c ? <p className="x-co"><Hl text={x.c} q={q} /></p> : null}
      {x.t ? <p className="x-ti"><Hl text={x.t} q={q} /></p> : null}
    </article>
  );
}

export default function ExchangeRoster({ data }: { data: RosterData }) {
  const [cur, setCur] = useState<ClassCode>('e118');
  const [q, setQ] = useState('');
  const [inputVal, setInputVal] = useState('');
  const [ind, setInd] = useState<string | null>(null);
  const [ct, setCt] = useState<string | null>(null);
  const [br, setBr] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>('orig');
  const [mobile, setMobile] = useState(false);
  const [open, setOpen] = useState(false);
  const composing = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);

  const list = data[cur];
  const hasCt = useMemo(() => list.some((x) => !!x.ct), [list]);
  const effSort: SortKey = sort === 'city' && !hasCt ? 'orig' : sort;

  const coll = useMemo(() => {
    try {
      return new Intl.Collator('zh-Hant-u-co-stroke');
    } catch {
      return new Intl.Collator('zh-Hant');
    }
  }, []);

  const cityOrder = useMemo(() => {
    const c: Record<string, number> = {};
    const o: string[] = [];
    list.forEach((x) => {
      if (!x.ct) return;
      if (!(x.ct in c)) {
        c[x.ct] = 0;
        o.push(x.ct);
      }
      c[x.ct]++;
    });
    return o.sort((a, b) => c[b] - c[a]);
  }, [list]);

  const counts = useMemo(() => {
    const ci: Record<string, number> = {};
    const cc: Record<string, number> = {};
    const nb: Record<string, number> = {};
    list.forEach((x) => {
      ci[x.i] = (ci[x.i] || 0) + 1;
      if (x.ct) cc[x.ct] = (cc[x.ct] || 0) + 1;
      nb[x.b] = (nb[x.b] || 0) + 1;
    });
    return { ci, cc, nb };
  }, [list]);

  const rows = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const out: Row[] = [];
    list.forEach((x, i) => {
      if (ind && x.i !== ind) return;
      if (ct && x.ct !== ct) return;
      if (br && x.b !== br) return;
      if (ql && `${x.n}\n${x.c}\n${x.t}\n${x.i}`.toLowerCase().indexOf(ql) < 0) return;
      out.push({ x, i });
    });
    return out;
  }, [list, q, ind, ct, br]);

  const qTrim = q.trim();

  const groups = useMemo(() => {
    if (effSort === 'orig') return null;
    const keyf =
      effSort === 'ind'
        ? (r: Row) => r.x.i
        : effSort === 'city'
          ? (r: Row) => r.x.ct || ''
          : (r: Row) => r.x.n.charAt(0);
    const map: Record<string, Row[]> = {};
    let keys: string[] = [];
    rows.forEach((r) => {
      const k = keyf(r);
      if (!(k in map)) {
        map[k] = [];
        keys.push(k);
      }
      map[k].push(r);
    });
    if (effSort === 'ind') keys = CATS.filter((k) => map[k]);
    else if (effSort === 'city') keys = cityOrder.filter((k) => map[k]);
    else keys.sort((a, b) => coll.compare(a, b));
    return keys.map((k) => ({ k, rows: map[k] }));
  }, [rows, effSort, cityOrder, coll]);

  // 響應式：900px 以下改成手機版（頂部 sticky 搜尋列＋篩選面板）
  useEffect(() => {
    const mq = window.matchMedia('(max-width:900px)');
    const on = () => {
      setMobile(mq.matches);
      if (!mq.matches) setOpen(false);
    };
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const switchTo = useCallback((code: ClassCode, scroll = true) => {
    setCur(code);
    setInd(null);
    setCt(null);
    setBr(null);
    setQ('');
    setInputVal('');
    setOpen(false);
    try {
      history.replaceState(null, '', '#' + code);
    } catch {
      /* ignore */
    }
    if (scroll) window.scrollTo(0, 0);
  }, []);

  // 初始 hash（#e119）與 hashchange
  useEffect(() => {
    const read = () => {
      const m = /^#(e11[89])/i.exec(location.hash);
      return m ? (m[1].toLowerCase() as ClassCode) : null;
    };
    const first = read();
    if (first && first !== 'e118') switchTo(first, false);
    const h = () => {
      const c = read();
      if (c) setCur((prev) => {
        if (prev === c) return prev;
        setInd(null); setCt(null); setBr(null); setQ(''); setInputVal(''); setOpen(false);
        window.scrollTo(0, 0);
        return c;
      });
    };
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, [switchTo]);

  // 手機左右滑動切班
  useEffect(() => {
    let sx = 0, sy = 0, t0 = 0, ok = false;
    const ts = (e: TouchEvent) => {
      const t = e.touches[0];
      sx = t.clientX; sy = t.clientY; t0 = Date.now();
      const el = e.target as Element | null;
      ok = e.touches.length === 1 && !el?.closest('input,.x-sections,.x-sort');
    };
    const te = (e: TouchEvent) => {
      if (!ok) return;
      ok = false;
      const t = e.changedTouches[0];
      const dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 80 && Math.abs(dx) > Math.abs(dy) * 1.8 && Date.now() - t0 < 700) {
        const next: ClassCode = dx < 0 ? 'e119' : 'e118';
        setCur((prev) => {
          if (prev === next) return prev;
          setInd(null); setCt(null); setBr(null); setQ(''); setInputVal(''); setOpen(false);
          try { history.replaceState(null, '', '#' + next); } catch { /* ignore */ }
          window.scrollTo(0, 0);
          return next;
        });
      }
    };
    document.addEventListener('touchstart', ts, { passive: true });
    document.addEventListener('touchend', te, { passive: true });
    return () => {
      document.removeEventListener('touchstart', ts);
      document.removeEventListener('touchend', te);
    };
  }, []);

  // 點面板外關閉（手機）
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      const el = e.target as Element | null;
      if (el && el.isConnected && !el.closest('#x-bar')) setOpen(false);
    };
    document.addEventListener('click', h);
    return () => document.removeEventListener('click', h);
  }, [open]);

  useEffect(() => {
    document.title = `${cur.toUpperCase()} · E118 × E119 通訊錄`;
  }, [cur]);

  const onInput = (v: string) => {
    setInputVal(v);
    if (composing.current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setQ(v), 80);
  };

  const filterCount = (ind ? 1 : 0) + (ct ? 1 : 0) + (br ? 1 : 0);

  const searchBox = (
    <div className={'x-search' + (inputVal ? ' x-has' : '')}>
      <input
        type="search"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        placeholder="搜尋姓名、公司、職稱"
        aria-label="搜尋姓名、公司、職稱"
        value={inputVal}
        onChange={(e) => onInput(e.target.value)}
        onCompositionStart={() => { composing.current = true; }}
        onCompositionEnd={(e) => {
          composing.current = false;
          setQ((e.target as HTMLInputElement).value);
        }}
      />
      <button
        type="button"
        className="x-x"
        aria-label="清除搜尋"
        onClick={() => { setInputVal(''); setQ(''); }}
      >
        ×
      </button>
    </div>
  );

  const opt = (kind: 'ind' | 'ct' | 'br', v: string, n: number, on: boolean) => (
    <button
      key={kind + v}
      type="button"
      className="x-opt"
      aria-pressed={on}
      onClick={() => {
        if (kind === 'ind') setInd(on ? null : v);
        else if (kind === 'ct') setCt(on ? null : v);
        else setBr(on ? null : v);
      }}
    >
      <span>{v}</span>
      <i>{n}</i>
    </button>
  );

  const sections = (
    <div className={'x-sections' + (open ? ' x-open' : '')} id="x-sections" onClick={(e) => e.stopPropagation()}>
      <div className="x-sect">
        <h4>Industry<em>產業</em></h4>
        <div>{CATS.filter((c) => counts.ci[c]).map((c) => opt('ind', c, counts.ci[c], ind === c))}</div>
      </div>
      {hasCt && (
        <div className="x-sect">
          <h4>City<em>公司所在地</em></h4>
          <div>{cityOrder.map((c) => opt('ct', c, counts.cc[c], ct === c))}</div>
        </div>
      )}
      <div className="x-sect">
        <h4>Class<em>班別</em></h4>
        <div>
          {opt('br', '南班', counts.nb['南班'] || 0, br === '南班')}
          {opt('br', '北班', counts.nb['北班'] || 0, br === '北班')}
        </div>
      </div>
      <button type="button" className="x-done" onClick={() => setOpen(false)}>完成</button>
    </div>
  );

  const sortTabs = (
    <div className="x-sort" role="group" aria-label="排序">
      {SORTS.filter((s) => s.k !== 'city' || hasCt).map((s) => (
        <button
          key={s.k}
          type="button"
          className="x-stab"
          aria-pressed={effSort === s.k}
          onClick={() => setSort(s.k)}
        >
          {s.label}
        </button>
      ))}
    </div>
  );

  const showInd = effSort !== 'ind';

  return (
    <div className="xr" data-theme={cur}>
      <header className="x-mast">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="國立成功大學 EMBA 高階管理碩士在職專班" src="/assets/ncku-emba-logo.png" />
      </header>
      <div className="x-wrap">
        <div className="x-notice">僅供 E118／E119 同學交流使用，請勿外流</div>
        <div className="x-switch" role="tablist" aria-label="切換班別">
          {(['e118', 'e119'] as ClassCode[]).map((c) => (
            <button
              key={c}
              type="button"
              role="tab"
              id={'tab-' + c}
              aria-selected={cur === c}
              onClick={() => { if (c !== cur) switchTo(c); }}
            >
              {c.toUpperCase()}<small>NCKU EMBA</small>
            </button>
          ))}
        </div>
      </div>

      <div className="x-page x-wrap">
        {mobile && (
          <div className="x-bar" id="x-bar" ref={barRef}>
            <div className="x-row">
              {searchBox}
              <button
                type="button"
                className={'x-fbtn' + (filterCount > 0 ? ' x-act' : '')}
                aria-expanded={open}
                aria-controls="x-sections"
                onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
              >
                篩選<span className="x-n">{filterCount}</span>
              </button>
            </div>
            <div>{sortTabs}</div>
            {sections}
          </div>
        )}
        <div className="x-layout">
          {!mobile && (
            <aside className="x-side">
              {searchBox}
              {sections}
            </aside>
          )}
          <div>
            <div className="x-head">
              <div className="x-cnt">
                <b>{rows.length}</b> 位同學
                {rows.length !== list.length && <span>／ 共 {list.length} 位</span>}
              </div>
              {!mobile && sortTabs}
            </div>
            <div className="x-list">
              {rows.length === 0 ? (
                <div className="x-empty">沒有符合的同學</div>
              ) : groups === null ? (
                <div className="x-grid">
                  {rows.map((r) => <Card key={r.i} r={r} q={qTrim} showInd />)}
                </div>
              ) : (
                groups.map((g) => (
                  <section className="x-sec" key={g.k}>
                    <h2>{g.k}<span>{g.rows.length} 位</span></h2>
                    <div className="x-grid">
                      {g.rows.map((r) => <Card key={r.i} r={r} q={qTrim} showInd={showInd} />)}
                    </div>
                  </section>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
      <footer className="x-foot"><b>E118 × E119 通訊錄</b>NCKU EMBA · 僅供同學交流</footer>
    </div>
  );
}
