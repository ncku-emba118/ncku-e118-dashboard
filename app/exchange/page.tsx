/**
 * /exchange — 兩班通訊錄（E118 × E119：姓名・公司・職稱）。
 * 與班級成員圖鑑同層級資料，依既有拍板主站維持公開（不加班級登入）；noindex。
 * 資料在 lib/exchange/data.json，由 server 讀取後以 props 傳給 client 元件。
 */
import type { Metadata } from 'next';
import Breadcrumb from '@/components/Breadcrumb';
import ExchangeRoster, { type RosterData } from '@/components/ExchangeRoster';
import rosterJson from '@/lib/exchange/data.json';
import './exchange.css';

export const metadata: Metadata = {
  title: 'E118 × E119 通訊錄',
  description: 'E118／E119 兩班同學姓名、公司、職稱（僅供同學交流）。',
  robots: { index: false, follow: false, nocache: true },
};

export default function ExchangePage() {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link
        href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&display=swap"
        rel="stylesheet"
      />
      <Breadcrumb items={[{ label: '班級面板', href: '/' }, { label: '兩班通訊錄' }]} />
      <ExchangeRoster data={rosterJson as RosterData} />
    </>
  );
}
