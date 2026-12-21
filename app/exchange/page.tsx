/**
 * /exchange — 兩班通訊錄（E118 × E119：姓名・公司・職稱）。
 *
 * 存取控制（兩層，缺一不可）：
 *   1. middleware 的班級密碼閘門（deny-by-default；但只套在 App 專用網址 / preview / 本機，
 *      主站 emba.aqualux.dev 依既有拍板維持公開，見 lib/auth/class-gate.ts isClassGatedHost）。
 *   2. 本頁自己再驗一次班級 cookie：因為名冊含同學姓名／公司／職稱，不能因為「主站不套閘門」
 *      而公開。沒有有效班級 cookie（任何 host）→ 導去 /class-login?next=/exchange。
 *      fail-closed：CLASS_GATE_SECRET 沒設 → verify 一律 false → 一律導去登入頁。
 * 資料在 lib/exchange/data.json（不放 public/），由 server 讀取後以 props 傳給 client 元件，
 * 本頁因讀 cookie 而是動態渲染（不會被預先產成公開的靜態 HTML）。
 */
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Breadcrumb from '@/components/Breadcrumb';
import ExchangeRoster, { type RosterData } from '@/components/ExchangeRoster';
import { CLASS_COOKIE_NAME, CLASS_LOGIN_PATH, verifyClassToken } from '@/lib/auth/class-gate';
import rosterJson from '@/lib/exchange/data.json';
import './exchange.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'E118 × E119 通訊錄',
  description: 'E118／E119 兩班同學姓名、公司、職稱（僅供同學交流）。',
  robots: { index: false, follow: false, nocache: true },
};

export default async function ExchangePage() {
  const token = (await cookies()).get(CLASS_COOKIE_NAME)?.value;
  if (!(await verifyClassToken(token))) {
    redirect(`${CLASS_LOGIN_PATH}?next=${encodeURIComponent('/exchange')}`);
  }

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
