/**
 * 結算單 PDF 產生器（直接下載用）。
 *
 * 與 /budget/settlement/[slug] 頁面同源資料（lib/budget/data.ts），版面對齊頁面的段落順序：
 * 標題 → 活動資訊 → 收支結算 ①–⑤ → 預算對照 → 南北分攤與北班匯款金額 → 附件 A 品項明細。
 *
 * 字型沿用簽核 PDF 引擎的 NotoSansTC（subset:false，見 lib/signoff/pdf.ts 檔頭的 CJK 踩雷說明）。
 * 簽核狀態只反映 data.ts 的靜態 signoffRef；頁面上的即時簽核（DB）不在 PDF 內。
 */
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { wrapTextToWidth } from '../signoff/pdf';
import type { Activity } from './data';

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 48;
const CONTENT_W = PAGE_W - MARGIN * 2;
const BOTTOM_Y = 56;

const INK = rgb(0.1, 0.09, 0.07);
const MUTE = rgb(0.45, 0.42, 0.38);
const WINE = rgb(0.545, 0.122, 0.184);
const RULE = rgb(0.78, 0.74, 0.68);

const FONT_PATH = path.join(process.cwd(), 'lib/signoff/assets/NotoSansTC-Regular.ttf');
let fontBytes: Buffer | null = null;
function loadFont(): Buffer {
  if (!fontBytes) fontBytes = fs.readFileSync(FONT_PATH);
  return fontBytes;
}

const money = (n: number) => `NT$ ${Math.round(n).toLocaleString('en-US')}`;
const num = (n: number) => Math.round(n).toLocaleString('en-US');

type Settlement = NonNullable<Activity['settlement']>;

class Writer {
  pdf!: PDFDocument;
  font!: PDFFont;
  page!: PDFPage;
  y = 0;
  pages: PDFPage[] = [];

  async init() {
    this.pdf = await PDFDocument.create();
    this.pdf.registerFontkit(fontkit);
    this.font = await this.pdf.embedFont(loadFont(), { subset: false });
    this.newPage();
  }

  newPage() {
    this.page = this.pdf.addPage([PAGE_W, PAGE_H]);
    this.pages.push(this.page);
    this.y = PAGE_H - MARGIN;
  }

  ensure(h: number) {
    if (this.y - h < BOTTOM_Y) this.newPage();
  }

  text(str: string, x: number, size: number, color = INK) {
    this.page.drawText(str, { x, y: this.y - size, size, font: this.font, color });
  }

  textRight(str: string, rightX: number, size: number, color = INK) {
    const w = this.font.widthOfTextAtSize(str, size);
    this.page.drawText(str, { x: rightX - w, y: this.y - size, size, font: this.font, color });
  }

  rule(color = RULE, thickness = 0.6) {
    this.page.drawLine({
      start: { x: MARGIN, y: this.y },
      end: { x: PAGE_W - MARGIN, y: this.y },
      thickness,
      color,
    });
    this.y -= 8;
  }

  heading(title: string) {
    this.ensure(34);
    this.y -= 10;
    this.text(title, MARGIN, 12, WINE);
    this.y -= 18;
    this.rule(WINE, 0.8);
    this.y -= 2;
  }

  /** 標籤＋值（值可換行），用於活動資訊與分攤說明。 */
  kv(label: string, value: string, labelW = 120) {
    const valueW = CONTENT_W - labelW;
    const lines = wrapTextToWidth(value, this.font, 10.5, valueW);
    this.ensure(14 * Math.max(1, lines.length) + 4);
    this.text(label, MARGIN, 10, MUTE);
    lines.forEach((line, i) => {
      this.page.drawText(line, {
        x: MARGIN + labelW,
        y: this.y - 10.5 - i * 14,
        size: 10.5,
        font: this.font,
        color: INK,
      });
    });
    this.y -= 14 * lines.length + 4;
  }

  /** 金額列：左標題，右金額（可選附註小字）。 */
  amountRow(label: string, amount: string, opts: { note?: string; strong?: boolean } = {}) {
    this.ensure(opts.note ? 30 : 18);
    const size = opts.strong ? 12 : 10.5;
    this.text(label, MARGIN, size, opts.strong ? INK : INK);
    this.textRight(amount, PAGE_W - MARGIN, size, opts.strong ? WINE : INK);
    this.y -= size + 4;
    if (opts.note) {
      const lines = wrapTextToWidth(opts.note, this.font, 9, CONTENT_W - 10);
      lines.forEach((line) => {
        this.ensure(12);
        this.text(line, MARGIN + 10, 9, MUTE);
        this.y -= 12;
      });
    }
  }

  paragraph(str: string, size = 9.5, color = MUTE) {
    const lines = wrapTextToWidth(str, this.font, size, CONTENT_W);
    lines.forEach((line) => {
      this.ensure(size + 5);
      this.text(line, MARGIN, size, color);
      this.y -= size + 5;
    });
  }

  gap(h: number) {
    this.y -= h;
  }
}

export async function generateSettlementPdf(activity: Activity): Promise<Uint8Array> {
  const s: Settlement | undefined = activity.settlement;
  if (!s) throw new Error('activity has no settlement');

  const w = new Writer();
  await w.init();

  const selfPaid = s.selfPaid ?? 0;
  const income = s.actualIncome ?? 0;
  const actualCost = s.invoiceTotal - selfPaid;
  const netBurden = actualCost - income;
  const split = activity.actualSplit;
  const budget = s.budgetForComparison;
  const diff = budget ? s.invoiceTotal - budget.amount : undefined;

  // 標題
  w.text('E118 南班班費執行與結算', MARGIN, 9, MUTE);
  w.y -= 14;
  w.text('活 動 結 算 單', MARGIN, 20, WINE);
  w.y -= 28;
  w.text('STATEMENT OF ACTIVITY SETTLEMENT', MARGIN, 8.5, MUTE);
  w.y -= 16;
  w.rule(INK, 1);

  // 編號列
  w.text(`結算單編號 No. ${s.no}`, MARGIN, 11, INK);
  w.textRight(`第 ${s.revision} 版　製表日期 ${s.issuedAt}`, PAGE_W - MARGIN, 10, MUTE);
  w.y -= 22;

  // 更正說明（有更正時才出現，讓收件人知道哪張才算數）
  if (s.revision > 1 && s.revisionNote) {
    w.paragraph(`※ 本版更正說明：${s.revisionNote}`, 9.5, WINE);
    w.gap(8);
  }

  // 活動資訊
  w.heading('活動資訊');
  w.kv('活動名稱', activity.name);
  w.kv('活動日期', activity.date);
  w.kv('活動地點', activity.location);
  w.kv('主辦', activity.organizer);
  w.kv('廠商 / 供應商', s.vendor ?? '—');

  // 收支結算
  w.heading('收支結算（實際發生）');
  w.amountRow('① 廠商帳單總額', money(s.invoiceTotal));
  w.amountRow('② 減：個人自費 / 代收代付', money(selfPaid), {
    note: s.selfPaidNote,
  });
  w.amountRow('③ 班費實際支出 = ① − ②', money(actualCost));
  w.amountRow('④ 實際收入', money(income));
  w.amountRow('⑤ 班費淨負擔 = ③ − ④', money(netBurden), { strong: true });

  // 預算對照
  if (budget) {
    w.heading('預算對照與差異說明');
    w.amountRow('原預算編列數', money(budget.amount), { note: budget.label });
    w.amountRow('廠商帳單總額', money(s.invoiceTotal));
    if (diff !== undefined) {
      const sign = diff >= 0 ? '+' : '−';
      w.amountRow('較預算', `${sign}${money(Math.abs(diff))}`);
    }
    if (s.variances?.length) {
      w.gap(4);
      s.variances.forEach((v) => {
        const sign = v.amount >= 0 ? '+' : '−';
        w.ensure(14);
        w.text(v.kind, MARGIN + 10, 9.5, MUTE);
        w.textRight(`${sign}${num(Math.abs(v.amount))}`, PAGE_W - MARGIN, 9.5, INK);
        w.y -= 13;
        const lines = wrapTextToWidth(v.text, w.font, 9.5, CONTENT_W - 90);
        lines.forEach((line) => {
          w.ensure(13);
          w.text(line, MARGIN + 80, 9.5, INK);
          w.y -= 13;
        });
        w.gap(2);
      });
    }
  }

  // 南北分攤
  if (split) {
    const total = split.members;
    const southPct = ((split.south.count / total) * 100).toFixed(2);
    const northPct = ((split.north.count / total) * 100).toFixed(2);
    w.heading('南北分攤');
    w.paragraph(
      `分攤基準：全班 ${total} 人（南班 ${split.south.count} ／ 北班 ${split.north.count}），按 ${split.south.count}:${split.north.count} 攤分，不因個人是否參加或領取而異。`,
    );
    if (split.exclusionNote) {
      w.gap(2);
      w.paragraph(split.exclusionNote, 9.5, INK);
    }
    w.gap(4);
    w.amountRow(`南班應付（${split.south.count}/${total} ≈ ${southPct}%）`, money(split.south.amount), {
      note: `平均每人 NT$ ${num(split.perPerson)}`,
    });
    w.amountRow(`北班應付（${split.north.count}/${total} ≈ ${northPct}%）`, money(split.north.amount), {
      note: `平均每人 NT$ ${num(split.perPerson)}`,
    });
    w.gap(4);
    w.paragraph('南北金額依未取整的每人金額計算後四捨五入，與「每人 × 人數」會有數元進位差；兩者合計等於班費淨負擔。');
    w.gap(6);
    w.ensure(70); // 標題不落在頁底、與金額列分離
    w.heading('撥款指示');
    w.amountRow('北班需匯款金額', money(split.north.amount), {
      note: '匯款戶名與帳號由南班財務長另行私訊提供，不列於本單。',
      strong: true,
    });
  }

  // 附件 A
  const items = s.lineItems ?? [];
  if (items.length) {
    w.ensure(120); // 表頭不落在頁底、與第一列分離
    w.heading('附件 A — 品項明細');
    const colUnit = PAGE_W - MARGIN - 150; // 單價右緣
    const colQty = PAGE_W - MARGIN - 85; // 數量右緣
    const colAmt = PAGE_W - MARGIN; // 金額右緣
    w.ensure(16);
    w.text('品項', MARGIN, 9, MUTE);
    w.textRight('單價', colUnit, 9, MUTE);
    w.textRight('數量', colQty, 9, MUTE);
    w.textRight('金額', colAmt, 9, MUTE);
    w.y -= 14;
    w.rule();
    let qtyTotal = 0;
    let amtTotal = 0;
    items.forEach((it) => {
      const nameLines = wrapTextToWidth(it.name, w.font, 10, CONTENT_W - 180);
      const noteLines = it.note ? wrapTextToWidth(it.note, w.font, 8.5, CONTENT_W - 180) : [];
      w.ensure(14 * nameLines.length + 11 * noteLines.length + 8);
      nameLines.forEach((line, i) => {
        w.text(line, MARGIN, 10, INK);
        if (i === 0) {
          w.textRight(num(it.unitPrice), colUnit, 10, INK);
          w.textRight(num(it.qty), colQty, 10, INK);
          w.textRight(num(it.amount), colAmt, 10, INK);
        }
        w.y -= 14;
      });
      noteLines.forEach((line) => {
        w.text(line, MARGIN + 10, 8.5, MUTE);
        w.y -= 11;
      });
      w.y -= 4;
      qtyTotal += it.qty;
      amtTotal += it.amount;
    });
    w.rule();
    w.ensure(16);
    w.text('合計', MARGIN, 10.5, INK);
    w.textRight(num(qtyTotal), colQty, 10.5, INK);
    w.textRight(num(amtTotal), colAmt, 10.5, WINE);
    w.y -= 18;
  }

  // 簽核狀態與頁尾
  w.heading('簽核狀態');
  const signed = s.signoffRef !== undefined;
  w.paragraph(
    signed
      ? `已簽核（簽核單 ${s.signoffRef?.docId ?? ''}，簽核單位：${s.signoffRef?.signers.map((x) => x.role).join('、') ?? ''}）。`
      : '待幹部簽核。本單於班網「經費單簽核」完成幹部會簽後，簽核狀態會更新。',
    9.5,
    INK,
  );
  w.gap(6);
  w.paragraph(`E118-S-2026 結算單　${s.no}　第 ${s.revision} 版　製表 ${s.issuedAt}`, 8.5, MUTE);

  // 頁碼
  const total = w.pages.length;
  w.pages.forEach((p, i) => {
    const label = `${i + 1} / ${total}`;
    const size = 8;
    const lw = w.font.widthOfTextAtSize(label, size);
    p.drawText(label, { x: PAGE_W - MARGIN - lw, y: 28, size, font: w.font, color: MUTE });
  });

  return w.pdf.save();
}
