/**
 * GET /budget/settlement/[slug]/pdf — 直接下載結算單 PDF（與頁面同源資料）。
 * 結算單頁面本身公開，PDF 內容與頁面相同，故此路由不另加登入。
 */
import { ACTIVITIES } from '@/lib/budget/data';
import { generateSettlementPdf } from '@/lib/budget/settlement-pdf';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const activity = ACTIVITIES.find((a) => a.slug === slug && a.settlement);
  if (!activity || !activity.settlement) {
    return new Response('not found', { status: 404 });
  }
  const bytes = await generateSettlementPdf(activity);
  const filename = `${activity.settlement.no}.pdf`;
  return new Response(new Uint8Array(bytes), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
      'Cache-Control': 'no-store',
    },
  });
}
