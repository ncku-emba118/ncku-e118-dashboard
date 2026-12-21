/**
 * 班費預算資料層 — 南班版（80 人）
 * 適用期間：2026–2028（全期）
 *
 * 設計原則：
 * 1. 所有數字集中於此，頁面只負責呈現；改數字不用動 page
 * 2. 比例 80:15（南:北）= 84.21% : 15.79%；合辦活動實際結算後按此比例請款
 * 3. 預備金「備而不用」、期末按比例退回
 *
 * v5（2026-09-12）分攤基準調整：
 * 南班扣 3 人（休學 2、未註冊 1）、北班扣 1 人（休學）。
 * 原列為未註冊的 1 位南班同學已於同日確定回來就讀，故不計入排除名單——
 * 他已繳費且將實際受益，本就該留在分攤基準內。
 * 個別同學名單屬個資，不寫入本檔與任何公開頁面；名冊見秘書處內部文件
 * 「2026-09-11 南北分攤調整（幹部版）」。
 */

export const META = {
  className: 'NCKU EMBA E118 南班',
  period: '2026 – 2028',
  /** 分攤人數基準＝仍在學者；休學/未註冊同學不再受益，不計入 */
  southMembers: 80,
  northMembers: 15,
  totalMembers: 95,
  southRatio: 80 / 95, // ≈ 0.8421
  northRatio: 15 / 95, // ≈ 0.1579
  /** 收入基準＝繳費人數，與 southMembers 一致。 */
  payingMembers: 80,
  feePerPerson: 30000,
  version: 'v5',
  updatedAt: '2026-09-12',
  drafter: '秘書長',
} as const;

// 全域預算備註 — 適用所有活動頁與表格
export const BUDGET_DISCLAIMER =
  '本頁所有費用皆為預估金額；實際費用將依活動接近時的市場狀況、廠商報價、出席人數等實際情形調整預算後再行收費或結算。';

// 80:15 比例攤分（四捨五入）
export const split = (amount: number) => ({
  total: amount,
  south: Math.round((amount * META.southMembers) / META.totalMembers),
  north: Math.round((amount * META.northMembers) / META.totalMembers),
});

// ──────────────────────────────────────────────────────────────────────────────
// 收入端
// ──────────────────────────────────────────────────────────────────────────────
export const INCOME = {
  perPerson: META.feePerPerson,
  members: META.payingMembers,
  total: META.feePerPerson * META.payingMembers,
  rationale:
    '統一收費 30,000 元/人；包含必要支出（保守估）+ 安全水位（多收沉澱、三年期末按人頭退回）。',
};

// ──────────────────────────────────────────────────────────────────────────────
// 活動詳細資料
// ──────────────────────────────────────────────────────────────────────────────
export type LineItem = { name: string; qty?: number; unit?: string; unitPrice?: number; amount: number; note?: string };

export type ActivityType = 'co-hosted' | 'south-only' | 'fixed-cost';
export type ActivityStatus = 'planning' | 'preparing' | 'in-progress' | 'settled';

export type Activity = {
  slug: string;
  name: string;
  shortName: string;
  type: ActivityType;
  date: string;
  dateNote?: string;
  location: string;
  organizer: string;
  organizerNote?: string;
  audience: string;
  estimatedAttendance: string;
  overview: string;
  highlights?: string[];
  budgetBasis: string;
  /** 統一備註：本場活動費用為預估、實際以結算為準（顯示在表格上方） */
  budgetDisclaimer?: string;
  expense: { items: LineItem[]; total: number };
  /** 收入 line items 採樂觀全額；若有保守口徑請用 conservativeIncome 表示 */
  income: { items: LineItem[]; total: number };
  /** 收入保守估算（與 income.total 不同時填）；net 與 burden 一律用保守口徑 */
  conservativeIncome?: number;
  conservativeIncomeNote?: string;
  /** 班費淨負擔（採保守口徑：expense.total - (conservativeIncome ?? income.total)） */
  net: number;
  netNote?: string;
  southBurden: number;
  northBurden: number;
  status: ActivityStatus;
  statusNote?: string;
  historicalReference?: string;
  /** 結算欄位（活動結束後填入） */
  actualExpense?: number;
  /** actualExpense 卡片下方的說明；未填時自動顯示與預算的差額 */
  actualExpenseNote?: string;
  actualIncome?: number;
  settledAt?: string;
  settlementNote?: string;
  /**
   * 實際結算分攤。填入後，分攤區與北班分攤表改以實際結算金額呈現，
   * 取代預算階段的估算數。
   */
  actualSplit?: ActualSplit;
  /**
   * 分期結算項目：actualSplit 只涵蓋「本期」金額（例：校友會費每年 18,000，全期 360,000）。
   * 為 true 時彙總與北班估算仍用全期 net / burden，避免總額被本期金額取代而低估。
   */
  partialSettlement?: boolean;
  /** 結算單內容；填入後可於 /budget/settlement/[slug] 產出正式結算單 */
  settlement?: SettlementStatement;
  notes?: string[];
};

/** 差異原因分類 — 強制歸因，避免結算單只寫「超支」卻說不出所以然 */
export type VarianceKind = '數量變動' | '單價變動' | '項目增減' | '出席人數' | '其他';

/**
 * 活動結算單。對北班請款與存查用；一張單對應一場活動的一個版次。
 * 有更正時 revision 遞增並填 revisionNote，避免收件人不確定哪張才算數。
 */
export type SettlementStatement = {
  /** 結算單編號，格式 E118-S-<年>-<流水號> */
  no: string;
  /** 版次；初版為 1，每次更正遞增 */
  revision: number;
  /** 製表日期 YYYY-MM-DD（固定值，不用執行期時間，確保重印內容一致） */
  issuedAt: string;
  /** 本次更正說明（revision > 1 時必填） */
  revisionNote?: string;
  /** 廠商 / 供應商 */
  vendor?: string;
  /** 廠商帳單總額（尚未扣除個人自費） */
  invoiceTotal: number;
  /** 個人自費 / 代收代付，不計入班費負擔 */
  selfPaid?: number;
  selfPaidNote?: string;
  /** 實際收入（無則省略） */
  actualIncome?: number;
  /** 差異原因；金額加總應等於「帳單總額 − 預算編列數」 */
  variances?: { kind: VarianceKind; text: string; amount: number }[];
  /** 附件 A：品項明細；金額加總應等於帳單總額 */
  lineItems?: { name: string; unitPrice: number; qty: number; amount: number; note?: string }[];
  /** 匯款期限 */
  paymentDue?: string;
  /**
   * 預繳（代管）部分。用於分期項目由某一方選擇一次繳清：
   * 已實際撥付的部分走 actualSplit（真正的結算），尚未撥付的年度走這裡，
   * 兩者必須分開列，否則帳上會出現尚未發生的支出。
   * 收到的預繳款為「代管款」，不是班費收入。
   */
  prepaid?: {
    /** 涵蓋範圍說明，例：第 2–20 年（19 年 × 18,000） */
    label: string;
    /** 預繳部分的全額 */
    total: number;
    south: number;
    north: number;
    /** 保管與撥付方式 */
    custodyNote: string;
  };
  /**
   * 預算對照用的比較基準。未填時用 activity.expense.total。
   * 分期項目（校友會費按年撥款）或編列方式有變更（教師節禮品由 3 年改一次性）時，
   * 直接拿全期預算比會失真，故可在此指定要比的數字與說明。
   */
  budgetForComparison?: { amount: number; label: string };
  /**
   * 線上覆核紀錄——本單的 PDF 已走 /finance/signoff 會簽完成。
   * 填了就把簽署區的紙本簽名線換成線上覆核註記；沒填則維持手簽線。
   * docId 是簽核系統的 UUID，頁面只顯示前 8 碼，完整值留在此供幹部查件。
   */
  signoffRef?: {
    docId: string;
    /** 全員簽畢日期 YYYY-MM-DD */
    approvedAt: string;
    /** name 選填——公開頁預設只列職務，要具名再填 */
    signers: { role: string; name?: string }[];
  };
};

/**
 * 結算後的實際分攤金額。分攤基準與預算階段相同（全班人數、南北 80:15），
 * 只是把基數從預算數換成實際數；south/north 以未取整的每人金額計算後四捨五入。
 */
export type ActualSplit = {
  /** 班費實際支付金額（已扣除個人自費部分） */
  paidByFund: number;
  /** 分攤人數基準：全班人數，不因個人是否領取而異 */
  members: number;
  /** 每人分攤（顯示用四捨五入值） */
  perPerson: number;
  south: { count: number; amount: number };
  north: { count: number; amount: number };
  basisNote?: string;
  /** 某些項目只由單邊承擔、不納入南北分攤時的說明（結算單「南北分攤」區會顯示） */
  exclusionNote?: string;
  northNote?: string;
  /** 北班實際匯款日期，填了就代表已核對銀行入帳、確認收款完畢（非請款提醒） */
  northPaidAt?: string;
};

export const ACTIVITIES: Activity[] = [
  // 1. 119 新生報到 ────────────────────────────────────────────────────────────
  {
    slug: 'freshmen-registration-2026',
    name: 'E119 新生報到',
    shortName: '新生報到',
    type: 'co-hosted',
    date: '2026 年 11 月',
    location: '成大管理學院',
    organizer: '詹培梅（總籌）',
    audience: '119 新生、師長、E118 工作人員',
    estimatedAttendance: '約 160 人（新生 100 + 師長 20 + 工作人員 40）',
    overview:
      '119 新生開學前的迎新報到活動，由 E118 承接主辦，負責名片套、新生餐具組、拍照背板與工作人員餐飲。南北班共同分攤。',
    budgetBasis: '2026/06 立案預算估算 51,600；結算依實際採購 51,790',
    expense: {
      items: [
        { name: '名片套＋錬條', qty: 1, unit: '式', unitPrice: 2_080, amount: 2_080, note: '150 組（1151012）' },
        { name: '名片套＋錬條（補印）', qty: 1, unit: '式', unitPrice: 560, amount: 560, note: '40 組（1151123）' },
        { name: '新生餐具組', qty: 1, unit: '式', unitPrice: 35_000, amount: 35_000, note: '100 份 × 350（1151103）' },
        { name: '拍照背板輸出', qty: 1, unit: '式', unitPrice: 5_325, amount: 5_325, note: '（1151103）' },
        { name: '拍照背板鐵架', qty: 1, unit: '個', unitPrice: 1_968, amount: 1_968, note: '（1151103）' },
        { name: '魔鬼氈', qty: 1, unit: '批', unitPrice: 427, amount: 427, note: '（1151124）' },
        { name: '飲料', qty: 1, unit: '式', unitPrice: 1_430, amount: 1_430, note: '40 人份（1151127）' },
        { name: '工作人員便當', qty: 1, unit: '式', unitPrice: 5_000, amount: 5_000, note: '40 個 × 125（1151127）' },
      ],
      total: 51_790,
    },
    income: { items: [], total: 0 },
    net: 51_790,
    southBurden: Math.round((51_790 * META.southMembers) / META.totalMembers),
    northBurden: Math.round((51_790 * META.northMembers) / META.totalMembers),
    status: 'settled',
    statusNote: '2026/12/21 更正（第 2 版），北班應付 7,162',
    settledAt: '2026-12-15',
    actualExpense: 51_790,
    actualExpenseNote:
      '分攤項目 8 項合計 51,790。另有工作人員晚餐 33,000 由廠商直接收取，北班未出席，不分攤、不列入本班費。',
    settlementNote:
      '分攤項目實際採購 51,790，原預算估算 51,600，差 190。其中工作人員便當 5,000、飲料 1,430（合計 6,430）北班未用餐，由南班承擔、不向北班分攤；'
      + '其餘 45,360 依南 80／北 15（共 95 人）按人數分攤：北班 7,162。班費實付 51,790，南班承擔 44,628。'
      + '工作人員晚餐 33,000 為廠商直付，不在本結算範圍。',
    actualSplit: {
      paidByFund: 51_790,
      members: 95,
      perPerson: 477,
      south: { count: 80, amount: 44_628 },
      north: { count: 15, amount: 7_162 },
      basisNote:
        '新生報到為南北合辦活動。工作人員便當 5,000 與飲料 1,430（共 6,430）北班未用餐，由南班承擔；'
        + '其餘 45,360 依在學人數 95 人（南 80 / 北 15）分攤，45,360 ÷ 95 ≈ 477。',
      exclusionNote:
        '例外：工作人員便當 5,000、飲料 1,430（共 6,430）北班未用餐，由南班全額承擔、不向北班分攤；上列分攤基準僅適用其餘 45,360（45,360 × 15/95 ≈ 7,162）。',
      northNote: '北班應付 7,162，匯款對象：培梅（總籌）',
    },
    settlement: {
      no: 'E118-S-2026-004',
      revision: 2,
      issuedAt: '2026-12-21',
      revisionNote:
        '第 1 版將工作人員便當 5,000、飲料 1,430（共 6,430）併入全班分攤，北班應付 8,177。'
        + '經北班反映未用餐，本版改由南班承擔該兩項，北班僅分攤其餘 45,360，應付金額調整為 7,162（減少 1,015）。'
        + '第 1 版作廢，以本版為準；北班尚未匯款，請依本版金額匯款。',
      vendor: '多家廠商（見項目）',
      invoiceTotal: 51_790,
      budgetForComparison: { amount: 51_600, label: '2026/06 立案預算估算' },
      variances: [
        { kind: '其他', text: '原估 51,600，實際採購 51,790，增加 190', amount: 190 },
      ],
      lineItems: [
        { name: '名片套＋錬條', unitPrice: 2_080, qty: 1, amount: 2_080, note: '150 組（1151012）' },
        { name: '名片套＋錬條（補印）', unitPrice: 560, qty: 1, amount: 560, note: '40 組（1151123）' },
        { name: '新生餐具組', unitPrice: 35_000, qty: 1, amount: 35_000, note: '100 份 × 350（1151103）' },
        { name: '拍照背板輸出', unitPrice: 5_325, qty: 1, amount: 5_325, note: '（1151103）' },
        { name: '拍照背板鐵架', unitPrice: 1_968, qty: 1, amount: 1_968, note: '（1151103）' },
        { name: '魔鬼氈', unitPrice: 427, qty: 1, amount: 427, note: '（1151124）' },
        { name: '飲料', unitPrice: 1_430, qty: 1, amount: 1_430, note: '40 人份（1151127）' },
        { name: '工作人員便當', unitPrice: 5_000, qty: 1, amount: 5_000, note: '40 個 × 125（1151127）' },
      ],
    },
  },
  // 2. 聖誕晚會 ──────────────────────────────────────────────────────────────────
  {
    slug: 'christmas-2026',
    name: 'E118 聖誕晚宴',
    shortName: '聖誕晚宴',
    type: 'south-only',
    date: '2026 年 12 月 19 日（週六）18:00 – 21:00',
    location: '台南晶英酒店',
    organizer: '陳亭穎（總召）',
    organizerNote: '參考歷史資料，由陳亭穎總召編列預算',
    audience:
      '系所師長、校友總會大家長、校友會 96–115 屆學長姐、在校生 116–118、119 新生（早鳥）',
    estimatedAttendance: '最多 30 桌共 300 人，目標出席 270 人（出席率 60%）',
    overview:
      'E118 上任後第一場大型對外公關晚宴，承擔 EMBA 校友會與系所師長的常態招待傳統，並作為 119 新生的歡迎場合。本班 1 桌 12 位、本班同學目標出席率 60%（保守試算用）。',
    highlights: [
      '校友總會固定 2 萬贊助 + 2 桌備位（理事長、秘書長、榮譽理事桌）',
      '系所師長（院長、執行長等）由本班全額招待',
      '校友總會 + 校友會社團（舞蹈、熱舞）+ 116/117 兄弟班為 EMBA 鐵律招待',
      '119 新生早鳥報名（截至 11/30），目標 60 位',
      '雙主唱樂團 / 專業主持音控 / 現場拍照背板',
    ],
    budgetBasis:
      '由本班聖誕晚宴總召陳亭穎編列預算；出席率打 6 折、早鳥目標 60 人均採保守估算',
    expense: {
      items: [
        { name: '宴會廳桌菜', qty: 30, unit: '桌', unitPrice: 14850, amount: 445500, note: '含 10% 服務費、現打果汁暢飲' },
        { name: '精選紅酒（黑皮諾）', qty: 30, unit: '瓶', unitPrice: 950, amount: 28500 },
        { name: '宴會廳佈置', qty: 1, unit: '式', unitPrice: 38000, amount: 38000, note: '主題拍照背板 400×250 cm' },
        { name: '外包主持人與音控', qty: 1, unit: '式', unitPrice: 28000, amount: 28000, note: '主持 + 流程規劃 + 演唱彈性調整 + 專業音控' },
        { name: '活動組道具', qty: 1, unit: '式', unitPrice: 2000, amount: 2000 },
        { name: '遊戲獎品', qty: 1, unit: '式', unitPrice: 3000, amount: 3000 },
        { name: '晚宴報到小禮物', qty: 1, unit: '式', unitPrice: 3000, amount: 3000 },
        { name: '活動宣傳品', qty: 1, unit: '式', unitPrice: 4000, amount: 4000, note: '報到姓名卡、座位佈置、桌卡、海報' },
        { name: '活動當天預備金', qty: 1, unit: '式', unitPrice: 30000, amount: 30000, note: '突發加點、開瓶清潔、雜支' },
        { name: '招待：系所師長', qty: 10, unit: '位', unitPrice: 1200, amount: 12000, note: '院長、執行長等' },
        { name: '招待：校友總會', qty: 20, unit: '位', unitPrice: 1200, amount: 24000, note: 'EMBA 鐵律由本班招待' },
        { name: '招待：校友會社團', qty: 20, unit: '位', unitPrice: 1200, amount: 24000, note: '舞蹈社 + 熱舞社' },
        { name: '招待：E116 級', qty: 10, unit: '位', unitPrice: 1200, amount: 12000 },
        { name: '招待：E117 級', qty: 30, unit: '位', unitPrice: 1200, amount: 36000 },
      ],
      total: 690_000,
    },
    income: {
      // 樂觀全額：上述各筆預估收入完整呈現（不藏折扣），共 260,000
      items: [
        { name: '校友總會贊助', qty: 1, unit: '式', unitPrice: 20000, amount: 20000, note: '理事長、秘書長、榮譽理事桌' },
        { name: '個人報名費（學長姐）', qty: 90, unit: '位', unitPrice: 1200, amount: 108000, note: '90 位 × 1,200 元' },
        { name: '眷屬報名費', qty: 20, unit: '位', unitPrice: 1200, amount: 24000, note: '6 歲以下不收費' },
        { name: '個人認桌贊助', qty: 3, unit: '桌', unitPrice: 12000, amount: 36000, note: '視贊助情況' },
        { name: 'E119 新生早鳥', qty: 60, unit: '位', unitPrice: 1200, amount: 72000, note: '11/30 前，目標 60 名' },
      ],
      total: 260_000,
    },
    conservativeIncome: 156_000,
    conservativeIncomeNote:
      '收入採保守估算：本班同學目標出席率僅 60%（90×1,200×60% ≈ 64,800），其餘各項按比例打折後合計約 156,000；班費淨負擔以此口徑計算',
    net: 534_000,
    netNote: '690,000（支出）− 156,000（保守收入）= 534,000；由南班獨自負擔（v3 起改為南班自辦，不向北班分攤）；若樂觀收入 260,000 達標則淨負擔降至 430,000',
    southBurden: 534_000,
    northBurden: 0,
    status: 'preparing',
    statusNote: '2026/06 已立案、訂金作業中；活動結束後全數退回班費公帳',
  },
  // 3. 116 畢業午宴 ──────────────────────────────────────────────────────────────
  {
    slug: 'e116-lunch-2027',
    name: 'E116 畢業午宴',
    shortName: '116 畢業午宴',
    type: 'co-hosted',
    date: '2027 年 6 月',
    location: '台南（場地待定）',
    organizer: '待定',
    audience: 'E116 畢業生、師長、E117/E118 在校生代表',
    estimatedAttendance: '待定',
    overview:
      '對直屬學長班 E116 的畢業致敬午宴，由 E117、E118 共同贊助。E118 部分為「對學長班的小額贊助」性質，金額穩定、不需修正。',
    highlights: ['延續 EMBA 兄弟班傳統', '參考 E114 學長姐預算規模'],
    budgetBasis: '參考 E114 學長姐預算，金額穩定，不調整',
    expense: {
      items: [{ name: 'E116 畢業午宴贊助', qty: 1, unit: '式', amount: 89100, note: '對學長班小額贊助' }],
      total: 89_100,
    },
    income: { items: [], total: 0 },
    net: 89_100,
    southBurden: Math.round((89_100 * META.southMembers) / META.totalMembers),
    northBurden: Math.round((89_100 * META.northMembers) / META.totalMembers),
    status: 'planning',
    statusNote: '細部規格待 2027 年初確認',
    historicalReference: '參考 E114 學長姐預算',
  },
  // 4. 119 新生營 ──────────────────────────────────────────────────────────────
  {
    slug: 'freshmen-camp-2027',
    name: 'E119 新生營',
    shortName: '新生營',
    type: 'co-hosted',
    date: '2027 年 7 月（兩天一夜）',
    location: '參考 E114 主辦規格（飯店住宿 + 會議廳）',
    organizer: 'E118（主辦班級）',
    audience: 'E119 新生、E118 工作人員、系所師長、E114 校友會',
    estimatedAttendance: '約 150 人（新生 100 + 工作 50）',
    overview:
      'E118 主辦的 119 新生營，兩天一夜活動。流程包含開營、團康、晚宴、隊旗、遊戲關卡、品酒大賽等。住宿與會議廳為主要支出，餐點分為中餐、下午茶、晚宴三段。',
    highlights: [
      '住宿 70 間客房（單雙人房 56 + 三人房 10 + 四人房 4）',
      '會議廳三個時段（地球廳）',
      '晚宴 16 桌（含素食位、獨立包廂）',
      '四人樂團 + 音響設備 + 舞台搭建',
      '隊旗、獎旗、工作吊繩、戶外關卡道具',
      '系辦活動補助 150,000 + 導師房費 6,000',
    ],
    budgetBasis:
      '參考 E114 學長姐 2025 年實際數字 + 6% 漲幅（保守估）；E114 在帳「續用酒水 55,000」屬一次性沖抵、118 版本歸零',
    expense: {
      items: [
        { name: '住宿（70 間房）', qty: 1, unit: '式', amount: 443200, note: '單雙 56 間、三人 10 間、四人 4 間' },
        { name: '住宿（提前布置 + 額外房）', qty: 1, unit: '式', amount: 70220, note: '提前布置 2 間 + 額外 1 + 額外 10 間（含折扣）' },
        { name: '會議廳租用', qty: 3, unit: '時段', unitPrice: 14000, amount: 42000, note: '地球廳，圓桌型' },
        { name: '中餐便當', qty: 297, unit: '份', unitPrice: 150, amount: 44550, note: '7/1: 147 份 / 7/2: 150 份' },
        { name: '下午茶', qty: 150, unit: '份', unitPrice: 150, amount: 22500, note: '咖啡、蛋糕、甜點' },
        { name: '7-11 餐盒', qty: 150, unit: '個', amount: 20062, note: '7/2 中段' },
        { name: '晚宴桌菜', qty: 16, unit: '桌', amount: 124900, note: '7000/桌 + 300 開瓶 × 16 桌 + 素食位 + 獨立包廂 + 樂團電力' },
        { name: '餐廳酒水', qty: 1, unit: '式', amount: 10270, note: '金牌啤酒 78 瓶 + 綠茶 36 + 麥茶 24 + 果汁' },
        { name: '自備酒水', qty: 1, unit: '式', amount: 32100, note: '水、運動飲料、紅酒、威士忌（續用酒水 55,000 已歸零）' },
        { name: '慶生蛋糕', qty: 1, unit: '式', amount: 1855 },
        { name: '遊戲用品（品酒大賽）', qty: 1, unit: '式', amount: 254 },
        { name: '樂團（建達文創）', qty: 1, unit: '式', amount: 38000, note: '四人樂團 + 音響設備（原 43000 優惠 38000）' },
        { name: '舞台搭建（昇億嚮度）', qty: 1, unit: '式', amount: 13000, note: '560×360×30，原 15000 優惠 13000' },
        { name: '隊旗（8 面 + 畫布）', qty: 1, unit: '式', amount: 1741 },
        { name: '獎旗（88 面）', qty: 1, unit: '式', amount: 3614 },
        { name: '工作吊繩（160 條）', qty: 1, unit: '式', amount: 1777 },
        { name: '名牌桌卡印製', qty: 1, unit: '式', amount: 1890 },
        { name: '計分卡', qty: 1, unit: '式', amount: 1324 },
        { name: '塑膠球（戶外關卡）', qty: 1, unit: '式', amount: 105 },
        { name: '魔王關卡（唱歌）', qty: 1, unit: '式', amount: 280 },
        { name: '礦泉水（戶外關卡）', qty: 1, unit: '式', amount: 621 },
        { name: '保守 +6% 漲幅', qty: 1, unit: '式', amount: 52456, note: '對照 E114 實價的保守緩衝' },
      ],
      total: 926_719,
    },
    income: {
      items: [
        { name: 'E119 新生房費收取', qty: 1, unit: '式', amount: 384800, note: 'E114 版本：115 收 384,800' },
        { name: '校友會房費贊助', qty: 1, unit: '式', amount: 47200 },
        { name: '校友會贊助晚宴', qty: 1, unit: '式', amount: 10000, note: '南校友會 10,000' },
        { name: '系辦活動補助', qty: 1, unit: '式', amount: 150000 },
        { name: '導師房費', qty: 1, unit: '式', amount: 6000, note: '單人房一晚' },
        { name: '剩餘房費收取（114 對沖）', qty: 1, unit: '式', amount: 51742 },
      ],
      total: 649_742,
    },
    net: 276_977,
    netNote: 'E114 樂觀淨支出 169,521；E118 保守估 = 支出 +6% 漲幅 − 續用酒水 55,000 歸零 = 276,977',
    southBurden: Math.round((276_977 * META.southMembers) / META.totalMembers),
    northBurden: Math.round((276_977 * META.northMembers) / META.totalMembers),
    status: 'planning',
    statusNote: '2027/07 執行，2026 末啟動籌備',
    historicalReference: 'E114 主辦 115 新生營實際決算',
  },
  // 5. 南班迎新晚會 ────────────────────────────────────────────────────────────
  {
    slug: 'south-welcome-2026',
    name: 'E119 迎新晚會（南班自辦）',
    shortName: '南迎新',
    type: 'south-only',
    date: '2027 年 9 月',
    location: '台南（場地待定）',
    organizer: '南班活動長 + 公關長',
    audience: 'E119 新生、E118 南班同學、系所師長、校友會代表',
    estimatedAttendance: '約 100 人（含 119 新生、118 南班、師長、樂團、攝影）',
    overview:
      '南班自辦的 119 迎新晚會，承擔南台灣場次的歡迎傳統。費用全由南班負擔、不向北班分攤。',
    highlights: [
      '桌菜（19 桌）含素食位 + 樂團便當 + 攝影師素餐',
      '威士忌（慕赫 12 年）× 12 瓶',
      '師長服裝配件（吊帶 + 領結）8 位師長',
      '雙主唱樂團 + 小提琴',
      '視覺設計：背板設計 + 安裝拆卸 + 姓名貼紙',
      '靜態攝影師 1 位（含車馬費）',
    ],
    budgetBasis: '參考 E115 學姐 2025 年實際數字 + 6% 漲幅',
    expense: {
      items: [
        { name: '桌菜 + 素食', qty: 1, unit: '式', amount: 187088, note: '19 桌 × 8000+10% + 200/桌清潔 + 素食 6 位 × 800 + 便當（樂團 6、攝影師素 1）' },
        { name: '威士忌（慕赫 12 年）', qty: 12, unit: '瓶', unitPrice: 1380, amount: 16560 },
        { name: '師長服裝配件', qty: 8, unit: '位', unitPrice: 435, amount: 3480, note: '吊帶 360 + 領結 75' },
        { name: '慶生蛋糕（葡吉）', qty: 1, unit: '式', amount: 1500 },
        { name: '樂團（雙主唱 + 小提琴）', qty: 1, unit: '式', amount: 32000 },
        { name: '音響設備', qty: 1, unit: '式', amount: 10000 },
        { name: '視覺設計', qty: 1, unit: '式', amount: 15000, note: '背板設計 + 安裝 + 姓名貼紙' },
        { name: '靜態攝影', qty: 1, unit: '式', amount: 4300, note: '攝影師 3800 + 車馬費 500' },
        { name: '保守 +6% 漲幅', qty: 1, unit: '式', amount: 16196, note: '對照 E115 實價的保守緩衝（269,928 × 6%）' },
      ],
      total: 286_124,
    },
    income: {
      items: [{ name: 'EMBA 校友會贊助餐費', qty: 1, unit: '式', amount: 30000 }],
      total: 30_000,
    },
    net: 256_124,
    netNote: '286,124（支出含 6% 漲幅）− 30,000（收入）= 256,124；由南班獨自負擔',
    southBurden: 256_124,
    northBurden: 0,
    status: 'planning',
    statusNote: '南班自辦、北班不分攤',
    historicalReference: 'E115 學姐迎新晚會實際決算',
  },
  // 6. E117 畢業相關（典禮、晚會、謝師宴）— E118 幫 E117 學長班舉辦 ─────────────
  {
    slug: 'graduation-2028',
    name: 'E117 畢業相關（典禮、晚會、謝師宴）',
    shortName: '117 畢業相關',
    type: 'co-hosted',
    date: '2028 年 6 月（待確認）',
    location: '台南（場地待確認；參考 E113 採晶英）',
    organizer: 'E118 公關組 + 活動長共同籌備（幫 E117 學長班舉辦）',
    audience: 'E117 學長姐畢業生、師長、E116/E118 在校生代表、親屬、校友會',
    estimatedAttendance: '參考 E113：晚宴 24 桌、親屬 19 位、學弟妹班 9 位 + 7 位',
    overview:
      'E118 幫 E117 學長班舉辦的畢業相關活動，含畢業典禮、畢業晚會、謝師宴三段。這是 E118 在學期間最大的對外公關活動，承擔對學長班「傳承」的責任。班費負擔淨額由南北班按 83:16 分攤，校友會餐費部分自付 + 招待校友會 2 桌。',
    highlights: [
      '視覺設計 + 樂團（含畢業典禮、晚宴布置）',
      '攝影團隊（動態 1 + 靜態 1）',
      '晶英晚宴 24 桌（含酒水、素食、便當）',
      'LED 牆（含電力）',
      '紀念禮：威士忌杯禮盒（參考 E113 700 × 94 = 65,800）',
    ],
    budgetBasis: '參考 E113 學長姐 2024 年實際數字 + 6% 漲幅；時間地點細部規格待 2027 年下旬確認',
    expense: {
      items: [
        { name: '視覺設計及樂團', qty: 1, unit: '式', amount: 158000, note: '含畢業典禮 + 晚宴布置 + 樂團' },
        { name: '攝影團隊', qty: 1, unit: '式', amount: 21000, note: '動態 1 位 + 靜態 1 位' },
        { name: '晶英晚宴', qty: 1, unit: '式', amount: 338660, note: '24 桌 + 酒水 + 素食 + 便當' },
        { name: 'LED 牆', qty: 1, unit: '式', amount: 41000, note: '36000 + 電 5000' },
        { name: '紀念禮（畢業禮盒）', qty: 94, unit: '個', unitPrice: 700, amount: 65800, note: '威士忌杯禮盒' },
        { name: '保守 +6% 漲幅', qty: 1, unit: '式', amount: 37468, note: '對照 E113 實價的保守緩衝' },
      ],
      total: 661_928,
    },
    income: {
      items: [
        { name: '系辦經費', qty: 1, unit: '式', amount: 75000, note: '50,000 場布給建達 + 25,000 餐費給晶英' },
        { name: '113 學長班贊助', qty: 1, unit: '式', amount: 120000 },
        { name: '113 親屬餐費', qty: 19, unit: '位', unitPrice: 1500, amount: 28500 },
        { name: 'LED 牆（113 自付）', qty: 1, unit: '式', amount: 41000 },
        { name: '115 級餐費', qty: 9, unit: '位', unitPrice: 1500, amount: 13500 },
        { name: '116 級餐費', qty: 7, unit: '位', unitPrice: 1500, amount: 10500 },
        { name: '校友會餐費', qty: 1, unit: '式', amount: 30000, note: '自付 2 桌、招待 1 桌' },
      ],
      total: 318_500,
    },
    net: 343_428,
    netNote: 'E113 實際淨支出 305,960；E118 保守 +6% 漲幅 = 343,428',
    southBurden: Math.round((343_428 * META.southMembers) / META.totalMembers),
    northBurden: Math.round((343_428 * META.northMembers) / META.totalMembers),
    status: 'planning',
    statusNote: '時間地點規格未確認，預算採 E113 參考 +6% 漲幅；2027 下旬正式啟動',
    historicalReference: 'E113 學長姐畢業典禮 + 晚宴決算',
  },
  // 7. 班服 ───────────────────────────────────────────────────────────────────
  {
    slug: 'uniform',
    name: '班服',
    shortName: '班服',
    type: 'fixed-cost',
    date: '2026 年（首發）',
    location: '—',
    organizer: '班服統籌小組',
    audience: 'E118 全班 99 人',
    estimatedAttendance: '—',
    overview:
      '班服為三年共用的班級識別物資，三項品項一次發放，後續視需求補製。班服費用為班級共同支出，由全班 99 人按南北 83:16 分攤。',
    highlights: ['POLO 衫', 'T-shirt', '帽子'],
    budgetBasis: '依現有統計數據（細項款式 / 廠商 / 設計理念待補）',
    expense: {
      items: [{ name: '班服三項合計', qty: 1, unit: '式', amount: 118380, note: 'POLO + T-shirt + 帽子（預算，依原估 99 人份規劃）' }],
      total: 118_380,
    },
    income: { items: [], total: 0 },
    net: 118_380,
    // 已於 2026-07-19 按當時比例 83:16 結算並向北班請款完畢，
    // 不隨 v5 的 79:15 重算，否則已收款項與帳面對不起來。
    southBurden: 99_264, // 118,380 × 83/99
    northBurden: 19_116, // 118,380 × 16/99
    status: 'settled',
    statusNote: '已完成訂製與發放，合計 326 件（POLO + T-shirt + 帽子，含師長與備用庫存）',
    settledAt: '2026-07-19',
    actualExpense: 123_480,
    actualExpenseNote: '廠商帳單總額；其中個人自費加購 480，班費實付 NT$ 123,000',
    settlementNote:
      '廠商帳單合計 NT$ 123,480，較預算 NT$ 118,380 增加 NT$ 5,100，全數來自件數調整、單價與預算書完全相同（POLO 480／T-shirt 280／帽 350）：①送師長的 POLO 由原估 20 件增為實際 24 件（+1,920）；②加留備用庫存 POLO 3、T-shirt 2、帽 2，供尺寸落差臨時更換（+2,700）；③另有同學自費加購 1 件（+480），由本人另行支付、不列入班費。班費實際支出為 NT$ 123,000。',
    actualSplit: {
      paidByFund: 123_000,
      members: 99,
      perPerson: 1_242,
      south: { count: 83, amount: 103_121 },
      north: { count: 16, amount: 19_879 },
      basisNote:
        '班服為班級共同支出（含同學衣服、師長致贈與備用庫存），與其他班費項目一樣由全班 99 人共同分攤，不因個人是否領取而異，仍按南北人數 83:16 攤分。每人 NT$ 123,000 ÷ 99 ≈ 1,242。南北合計依未取整金額計算，與「每人 × 人數」會有數元進位差。',
      northNote: '請北班窗口彙整後轉南班財務',
      northPaidAt: '2026-08-03',
    },
    settlement: {
      no: 'E118-S-2026-001',
      revision: 1,
      issuedAt: '2026-07-19',
      vendor: '盛銘時尚',
      invoiceTotal: 123_480,
      selfPaid: 480,
      selfPaidNote: '同學自費加購 1 件，由本人另行支付，不計入班費負擔',
      variances: [
        { kind: '數量變動', text: '師長致贈 POLO 由原估 20 件增為實際 24 件', amount: 1_920 },
        { kind: '數量變動', text: '加留備用庫存 POLO 3、T-shirt 2、帽 2，供尺寸落差臨時更換', amount: 2_700 },
        { kind: '其他', text: '同學自費加購 1 件（已於下方扣除，不計入班費）', amount: 480 },
      ],
      lineItems: [
        { name: 'POLO 衫', unitPrice: 480, qty: 126, amount: 60_480, note: '同學 98 ＋ 師長 24 ＋ 備用 3 ＋ 自費 1' },
        { name: 'T-shirt（排汗衫）', unitPrice: 280, qty: 100, amount: 28_000, note: '同學 98 ＋ 備用 2' },
        { name: '帽子', unitPrice: 350, qty: 100, amount: 35_000, note: '同學 98 ＋ 備用 2' },
      ],
    },
  },
  // 8. 校友會費 ────────────────────────────────────────────────────────────────
  {
    slug: 'alumni-fee',
    name: '校友會費',
    shortName: '校友會費',
    type: 'fixed-cost',
    date: '2026 年起每年撥付（共 20 年）',
    location: '—',
    organizer: '財務部',
    audience: 'E118 全班 99 人',
    estimatedAttendance: '—',
    overview:
      'EMBA 校友總會費為一次性繳款，由本班統一收齊後，財務部於後續年度逐年撥付校友總會。屬於長期義務性支出，由南北班按 83:16 比例分攤。',
    highlights: ['一次收齊', '財務部逐年撥付校友總會', '同班同學享校友會 20 年資源'],
    budgetBasis: '校友總會公定費率',
    expense: {
      items: [{ name: '校友會費（全班）', qty: 1, unit: '式', amount: 360000, note: '一次收齊，後續逐年撥付' }],
      total: 360_000,
    },
    income: { items: [], total: 0 },
    net: 360_000,
    southBurden: Math.round((360_000 * META.southMembers) / META.totalMembers),
    northBurden: Math.round((360_000 * META.northMembers) / META.totalMembers),
    status: 'planning',
    statusNote: '全期 20 年、每年撥付 18,000；2026 年第 1 年已撥款，北班已一次繳清全期份額',
    partialSettlement: true,
    actualSplit: {
      paidByFund: 18_000,
      members: 95,
      perPerson: 189,
      south: { count: 80, amount: 15_158 },
      north: { count: 15, amount: 2_842 },
      basisNote:
        '本期（2026 年第 1 年）18,000 依在學人數 95 人（南 80 / 北 15）分攤。'
        + '校友總會班聯費不隨人數增減，全年級固定一份。',
      northNote: '北班已一次繳清全期 20 年份額 NT$ 56,842（含本期已結算 2,842 ＋ 第 2–20 年預繳代管 54,000）',
      northPaidAt: '2026-09-22',
    },
    settlementNote:
      '校友總會班聯費為 18,000 元／年、共 20 年，全年級固定一份、不隨人數增減。'
      + '南班按年撥付校友總會；北班於 2026-09-12 決議一次繳清全期份額 56,842，'
      + '其中已撥付年度 2,842 為結算款，未撥付的第 2–20 年 54,000 併入班費公帳，'
      + '於執行追蹤表逐年登記沖抵、不列為班費收入。',
    settlement: {
      no: 'E118-S-2026-002',
      revision: 2,
      issuedAt: '2026-09-12',
      revisionNote:
        '第 1 版僅就 2026 年度已撥付的 18,000 向北班請款。北班於 2026-09-12 決議一次繳清全期 20 年份額，'
        + '改版為「已結算 + 預繳」兩段式；同日 1 位原列未註冊的南班同學確定回來就讀，'
        + '分攤基準由 79:15/94 修正為 80:15/95，本版即以修正後基準計算，北班應匯總額為 56,842。第 1 版作廢，以本版為準。',
      vendor: '成大 EMBA 校友總會',
      invoiceTotal: 18_000,
      budgetForComparison: { amount: 18_000, label: '本年度編列（全期 360,000 ÷ 20 年）' },
      prepaid: {
        label: '第 2–20 年（19 年 × 18,000）',
        total: 342_000,
        south: 288_000,
        north: 54_000,
        custodyNote:
          '本欄為尚未撥付之年度，北班選擇一次繳清。收到之 54,000 併入班費公帳、不是班費收入，'
          + '每年撥付校友總會後於執行追蹤表登記沖抵一年份（北班份額 2,842／年），沖完即結清，不另設專戶。',
      },
      signoffRef: {
        docId: 'feaa241a-0a3c-4920-a632-9487c9412538',
        approvedAt: '2026-08-22',
        signers: [{ role: '秘書長' }, { role: '財務' }],
      },
    },
  },
  // 9. 教師節禮品（南北合辦、固定費用）— v3 新增 ────────────────────────────
  {
    slug: 'teacher-day-gifts',
    name: '教師節禮品',
    shortName: '教師節禮品',
    type: 'fixed-cost',
    date: '2026 年 9 月（一次性）',
    location: '—',
    organizer: '南班公關組',
    audience: '管理學院師長 24 位',
    estimatedAttendance: '—',
    overview:
      '由公關組統籌準備教師節禮品贈與管院師長。原編列為 2026／2027／2028 每年 36,000、三年合計 108,000；'
      + 'v5 改為只於 2026 年致贈一次、單次規格提高至 72,000，全期總額因此由 108,000 降為 72,000。'
      + '屬南北合辦固定費用，由南北班按 80:15 比例分攤。',
    highlights: [
      '改為只致贈一次（原編列三年三次）',
      '三家廠商組合禮盒，管院 24 位師長、平均每位 3,000 元',
      '全期總額由 108,000 降為 72,000，減少 36,000',
      '對象：系所教授群（南北班共同享有的師長關係）',
    ],
    budgetBasis: 'v5 決議改為一次性致贈；金額依三家廠商實際報價合計',
    expense: {
      items: [
        { name: '教師節禮品 — 珍泰興', qty: 1, unit: '式', amount: 16800, note: '管院 24 位師長' },
        { name: '教師節禮品 — 巴克氏', qty: 1, unit: '式', amount: 22800, note: '管院 24 位師長' },
        { name: '教師節禮品 — 歐樂沃／宥泓', qty: 1, unit: '式', amount: 32400, note: '管院 24 位師長' },
      ],
      total: 72_000,
    },
    income: { items: [], total: 0 },
    net: 72_000,
    southBurden: Math.round((72_000 * META.southMembers) / META.totalMembers),
    northBurden: Math.round((72_000 * META.northMembers) / META.totalMembers),
    status: 'settled',
    statusNote: 'v5 改為一次性致贈；2026-09-10 由公關長送出三張經費單',
    settledAt: '2026-09-11',
    actualExpense: 72_000,
    actualExpenseNote: '三家廠商合計；原編列為三年共 108,000，改一次性後全期減少 36,000',
    settlementNote:
      '教師節禮品原編列 36,000／年 × 3 年共 108,000。經決議改為僅於 2026 年致贈一次，'
      + '單次規格提高至 72,000（三家廠商組合禮盒、管院 24 位師長、平均每位 3,000）。'
      + '全期總額由 108,000 降為 72,000，整體減少 36,000；南班分攤減少 30,255、北班減少 5,966。',
    actualSplit: {
      paidByFund: 72_000,
      members: 95,
      perPerson: 758,
      south: { count: 80, amount: 60_632 },
      north: { count: 15, amount: 11_368 },
      basisNote:
        '教師節禮品致贈對象為南北班共同享有的系所師長關係，屬南北合辦固定費用，'
        + '按在學人數 95 人（南 80 / 北 15）分攤。每人 NT$ 72,000 ÷ 95 ≈ 758。',
      northNote: '請北班窗口彙整後轉南班財務',
      northPaidAt: '2026-09-22',
    },
    settlement: {
      no: 'E118-S-2026-003',
      revision: 1,
      issuedAt: '2026-09-11',
      vendor: '珍泰興、巴克氏、歐樂沃／宥泓（3 家）',
      invoiceTotal: 72_000,
      budgetForComparison: { amount: 108_000, label: '原全期編列（36,000／年 × 3 年）' },
      variances: [
        { kind: '單價變動', text: '單次禮品改為三家廠商組合禮盒致贈管院 24 位師長，單次金額由 36,000 提高為 72,000', amount: 36_000 },
        { kind: '項目增減', text: '改為僅致贈一次，取消 2027、2028 兩年度各 36,000 之編列', amount: -72_000 },
      ],
      lineItems: [
        { name: '珍泰興', unitPrice: 16_800, qty: 1, amount: 16_800, note: '管院 24 位師長教師節禮物' },
        { name: '巴克氏', unitPrice: 22_800, qty: 1, amount: 22_800, note: '管院 24 位師長教師節禮物' },
        { name: '歐樂沃／宥泓', unitPrice: 32_400, qty: 1, amount: 32_400, note: '管院 24 位師長教師節禮物' },
      ],
    },
  },
];

// ──────────────────────────────────────────────────────────────────────────────
// 預備金（南班自理區塊）
// ──────────────────────────────────────────────────────────────────────────────
export type Reserve = {
  slug: string;
  name: string;
  amount: number;
  purpose: string;
  trigger: string[];
  approvers: string;
  refundPolicy: string;
  examples?: string[];
};

export const RESERVES: Reserve[] = [
  {
    slug: 'leisure-fund',
    name: '聯誼機動金',
    amount: 150_000,
    purpose: '南班內部聯誼活動的「補助池」，採補助制（不全額買單，參加者再自付差額），鼓勵班遊、聚餐、年節等凝聚感情的活動。',
    trigger: ['班遊、班級聚餐、年節聚會', '南班自辦的小型主題活動（例：家庭日、雙年慶）'],
    approvers: '活動長提案 → 財務長核',
    refundPolicy: '三年期末未動用部分按南班 83 人比例退回',
    examples: [
      '春季班遊兩天一夜：補助每人 1,500，活動長另收參加者自付差額',
      '期末聚餐：補助桌費 50%，參加者自付飲料、加菜',
      '跨年小聚：補助場地與餐費上限 10,000',
    ],
  },
  {
    slug: 'emergency-fund',
    name: '緊急預備金',
    amount: 150_000,
    purpose: '突發醫療、意外、重大公務支出的兜底資金，備而不用。',
    trigger: ['同學突發醫療需求（住院、急難）', '南班公務性意外事件', '活動現場重大超支或臨時加場（先撥用、事後核銷）'],
    approvers: '秘書長 + 班代 + 財務長三方確認',
    refundPolicy: '三年期末未動用部分按南班 83 人比例退回',
  },
  {
    slug: 'condolence',
    name: '婚喪喜慶',
    amount: 36_000,
    purpose: '同學人生大事的祝賀與致意，全班共同的人情往來。',
    trigger: [
      '同學本人或配偶結婚：6,000 元（雙數）',
      '同學本人或配偶生子：3,600 元（雙數）',
      '同學本人直系親屬喪事：5,000 元（單數）',
    ],
    approvers: '秘書長 + 財務長雙簽',
    refundPolicy: '三年期末未動用部分按南班 83 人比例退回',
    examples: [
      '直系親屬範圍：父母、配偶、子女、本人；岳父母 / 公婆視同直系',
      '旁系（兄弟姐妹、祖父母、叔伯姑舅）原則不列；如人情濃厚，秘書處個案簽核 1,000–3,000 致意金',
    ],
  },
  {
    slug: 'north-participation',
    name: '南班參與北班活動補助',
    amount: 50_000,
    purpose: '鼓勵南班同學上去參加北班的事務，補助參加者的車馬費與餐費，促進南北班交流。',
    trigger: ['北班招生說明會聚餐（2027 年 9 月）', '北班聖誕晚會（2026 年 12 月）'],
    approvers: '活動結束後由活動長 / 秘書長依實際出席人數核算撥款，不需正式申請',
    refundPolicy:
      '每場補助上限 25,000 元，超過部分由參加者自行攤付；三年活動結束後未動用部分按南班 83 人比例退回',
    examples: [
      '補助項目：高鐵 / 油資 / 停車 + 該場餐費',
      '撥款方式：活動結束後活動長依出席人數核算，撥入南班財務帳戶後再轉發給參加者',
      '公告方式：每場結束後在幹部群組公告（出席人數、補助總額、平均每人補助多少）',
    ],
  },
];

// ──────────────────────────────────────────────────────────────────────────────
// 收支總表（南班視角）— 改用一次性 computed 物件，避免突變污染
// 計算精度：A 區合辦項目「先把全班 net 加總、最後一次乘 83/99 再四捨五入」
// 避免逐場捨入累積誤差（Codex P0 #1）
// ──────────────────────────────────────────────────────────────────────────────
const CO_HOSTED = ACTIVITIES.filter((a) => a.type === 'co-hosted' || a.type === 'fixed-cost');
const SOUTH_ONLY = ACTIVITIES.filter((a) => a.type === 'south-only');

// 已結算項目用實際數（actualSplit），未結算才用預算淨額估算，
// 否則彙總會停留在預算階段、與已發出的結算單對不起來。
const CO_HOSTED_TOTAL_NET = CO_HOSTED.reduce((s, a) => s + (a.partialSettlement ? a.net : a.actualSplit?.paidByFund ?? a.net), 0);
const CO_HOSTED_SOUTH_SHARE = CO_HOSTED.reduce(
  (s, a) =>
    s +
    (a.partialSettlement || !a.actualSplit
      ? Math.round((a.net * META.southMembers) / META.totalMembers)
      : a.actualSplit.south.amount),
  0,
);

const SOUTH_ONLY_TOTAL = SOUTH_ONLY.reduce((s, a) => s + a.southBurden, 0);
const RESERVES_TOTAL = RESERVES.reduce((s, r) => s + r.amount, 0);

export const SUMMARY = {
  coHosted: {
    label: 'A 合辦項目分攤（79/94）',
    items: ['班服', '116 畢業午宴', '119 新生報到', '119 新生營', '117 畢業相關', '校友會費', '教師節禮品'],
    totalNet: CO_HOSTED_TOTAL_NET,
    total: CO_HOSTED_SOUTH_SHARE,
  },
  southOnly: {
    label: 'B 南班自辦',
    items: ['119 迎新晚會（南班）', '聖誕晚會（v3 改南班自辦）'],
    total: SOUTH_ONLY_TOTAL,
  },
  reserves: {
    label: 'C 南班自理（預備金 / 補助）',
    items: RESERVES.map((r) => r.name),
    total: RESERVES_TOTAL,
  },
} as const;

export const TOTAL_EXPENSE = SUMMARY.coHosted.total + SUMMARY.southOnly.total + SUMMARY.reserves.total;
export const NECESSARY_PER_PERSON = Math.round(TOTAL_EXPENSE / META.payingMembers);
export const SURPLUS = INCOME.total - TOTAL_EXPENSE;
export const SURPLUS_PER_PERSON = Math.round(SURPLUS / META.payingMembers);

// ──────────────────────────────────────────────────────────────────────────────
// 北班分攤估算（給北班的通知用）
// ──────────────────────────────────────────────────────────────────────────────
export const NORTH_ALLOCATION = CO_HOSTED.map((a) => ({
  slug: a.slug,
  name: a.shortName,
  date: a.date,
  southNet: a.partialSettlement ? a.southBurden : a.actualSplit?.south.amount ?? a.southBurden,
  northEstimate: a.partialSettlement ? a.northBurden : a.actualSplit?.north.amount ?? a.northBurden,
  totalNet: a.partialSettlement ? a.net : a.actualSplit?.paidByFund ?? a.net,
  /** 已結算項目：金額為實際請款數，非比例估算；分期項目（校友會費）仍算未結清 */
  settled: a.actualSplit !== undefined && !a.partialSettlement,
  // 注意：fmt 定義在本檔後段，模組初始化時尚在 TDZ，此處改用 toLocaleString
  settledNote: a.partialSettlement && a.actualSplit && a.settlement?.prepaid
    ? `北班已一次繳清全期份額 NT$ ${(a.actualSplit.north.amount + a.settlement.prepaid.north).toLocaleString('en-US')}`
      + `（已結算 ${a.actualSplit.north.amount.toLocaleString('en-US')} ＋ 預繳代管 ${a.settlement.prepaid.north.toLocaleString('en-US')}）`
    : a.partialSettlement && a.actualSplit
    ? `本期已撥款 NT$ ${a.actualSplit.paidByFund.toLocaleString('en-US')}，北班本期應付 NT$ ${a.actualSplit.north.amount.toLocaleString('en-US')}（左列為全期估算）`
    : a.actualSplit
    ? `實際結算：全班 ${a.actualSplit.members} 人分攤，每人 NT$ ${a.actualSplit.perPerson.toLocaleString('en-US')}`
    : undefined,
}));

// 北班總額：已結算項目用實際請款數，未結算項目先彙總 net 再乘 16/99（避免逐場捨入誤差）
const CO_HOSTED_PENDING_NET = CO_HOSTED.filter((a) => a.partialSettlement || !a.actualSplit).reduce((s, a) => s + a.net, 0);
const NORTH_SETTLED_TOTAL = CO_HOSTED.reduce((s, a) => s + (a.partialSettlement ? 0 : a.actualSplit?.north.amount ?? 0), 0);
/**
 * 最近一次結算日。執行與結算區的頁尾掛這個值，而非預算書版次——
 * 該區數字隨每場結算更新，與預算書 v 版本各自獨立。
 */
export const LAST_SETTLED_AT =
  ACTIVITIES.map((a) => a.settledAt)
    .filter((d): d is string => Boolean(d))
    .sort()
    .at(-1) ?? null;

export const NORTH_TOTAL_ESTIMATE =
  Math.round((CO_HOSTED_PENDING_NET * META.northMembers) / META.totalMembers) + NORTH_SETTLED_TOTAL;

// ──────────────────────────────────────────────────────────────────────────────
// 工具函式
// ──────────────────────────────────────────────────────────────────────────────
export const fmt = (n: number) => n.toLocaleString('en-US');
export const fmtNTD = (n: number) => `NT$ ${n.toLocaleString('en-US')}`;

// ──────────────────────────────────────────────────────────────────────────────
// 版本歷史 — 每次重大修訂在此新增一筆，最新版放最上面
// ──────────────────────────────────────────────────────────────────────────────
export type ChangelogEntry = {
  version: string;
  date: string;
  title: string;
  summary: string;
  changes: { type: 'new' | 'change' | 'fix' | 'remove'; text: string }[];
  numbers?: { label: string; before: string; after: string; delta: string }[];
};

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: 'v5',
    date: '2026-09-12',
    title: '分攤基準調整 + 教師節禮品改一次性',
    summary:
      '4 位同學異動（南班休學 2、未註冊 1；北班休學 1），分攤比例由 83:16 改為 80:15。'
      + '教師節禮品由三年三次改為只致贈一次，全期總額 108,000 → 72,000。'
      + '校友會費與教師節禮品分別開立結算單向北班請款；北班決議校友會費一次繳清全期 20 年份額。',
    changes: [
      { type: 'change', text: '分攤人數基準 99 → 95（南班 83 → 80、北班 16 → 15）；比例 83:16 → 80:15' },
      { type: 'change', text: '南班扣 3 人（休學 2、未註冊 1）、北班扣 1 人（休學）；名單屬個資，不列於公開頁' },
      { type: 'change', text: '教師節禮品改為只致贈一次：全期 108,000 → 72,000' },
      { type: 'new', text: '開立 E118-S-2026-002 校友會費結算單：本年 18,000，北班應付 2,842；北班決議一次繳清全期，本次應匯 56,842（已結算 2,842 ＋ 預繳 54,000）' },
      { type: 'new', text: '新增「預繳代管」機制：未撥付年度的預收款併入班費公帳，逐年於執行追蹤表登記沖抵，不列為班費收入' },
      { type: 'new', text: '開立 E118-S-2026-003 教師節禮品結算單：72,000，北班應付 11,368' },
      { type: 'change', text: '班服分攤凍結於舊比例 83:16（2026-07-19 已結算請款完畢，不重算）' },
    ],
    numbers: [
      { label: '班費收入', before: '2,490,000', after: '2,400,000', delta: '−90,000' },
      { label: '每人收費（不變）', before: '30,000', after: '30,000', delta: '—' },
      { label: '北班本次應匯（校友會費）', before: '—', after: '56,842', delta: '已結算 2,842 ＋ 預繳 54,000' },
      { label: '北班本次應匯（教師節禮品）', before: '—', after: '11,368', delta: '一次性結算' },
    ],
  },
  {
    version: 'v4',
    date: '2026-06-23',
    title: '南班人數調整 + 預備金用詞 + 簽核版',
    summary:
      '南班同學卓冠宏轉北班，南班 84 → 83 人、北班 15 → 16 人；合辦項目分攤比例由 84:15 改為 83:16。同時新增單頁式預算簽核書（供班代、執行副班代、幹部簽核），統一用詞「預備金」（取代「多收／退回」），避免同學誤解為等額退款。',
    changes: [
      { type: 'change', text: '南班人數 84 → 83（南班同學卓冠宏轉北班）；北班 15 → 16；合辦項目分攤比例改為 83:16' },
      { type: 'new', text: '單頁式預算簽核書（/budget/signoff）：A4 列印友善、含班代/執行副班代/幹部簽核欄、版本印記，供正式簽核使用' },
      { type: 'change', text: '用詞統一：原「多收／期末退回」改為「班費預備金／安全水位」，避免引發同學「等額退款」的誤解' },
    ],
    numbers: [
      { label: '南班總支出', before: '2,319,445', after: '2,305,834', delta: '−13,611' },
      { label: '南班必要支出/人', before: '27,612', after: '27,781', delta: '+169' },
      { label: '收費（不變）', before: '30,000', after: '30,000', delta: '—' },
      { label: '南班預備金/人', before: '2,388', after: '2,219', delta: '−169' },
      { label: '北班合辦分攤（給北班參考）', before: '204,164', after: '217,775', delta: '+13,611' },
    ],
  },
  {
    version: 'v3',
    date: '2026-06-22',
    title: '教師節禮品 + 主辦調整',
    summary:
      '新增公關組提案的教師節禮品（南北合辦、3 年共 108,000）；聖誕晚會由南北合辦改為南班自辦；E118 畢業相關活動正名為 E117 畢業相關（E118 幫 E117 學長班舉辦）。',
    changes: [
      { type: 'new', text: '新增「教師節禮品」項目：南北合辦、3 年共 108,000 元（每年 36,000），比照 E117 級規格，由南班公關組統籌' },
      { type: 'change', text: '聖誕晚會由「南北合辦」改為「南班自辦」：淨負擔 534,000 全由南班負擔，北班不分攤' },
      { type: 'change', text: '「E118 畢業晚會 / 謝師宴」更名為「E117 畢業相關（典禮、晚會、謝師宴）」— E118 幫 E117 學長班舉辦' },
    ],
    numbers: [
      { label: '南班總支出', before: '2,146,899', after: '2,319,445', delta: '+172,546' },
      { label: '南班必要支出/人', before: '25,558', after: '27,612', delta: '+2,054' },
      { label: '統一收費（不變）', before: '30,000', after: '30,000', delta: '—' },
      { label: '多收/人（沉澱期末退）', before: '4,442', after: '2,388', delta: '−2,054' },
      { label: '北班合辦分攤合計', before: '268,710', after: '204,164', delta: '−64,546' },
    ],
  },
  {
    version: 'v2',
    date: '2026-06-22',
    title: '南北分帳定案',
    summary:
      '南班 84 人 / 北班 15 人正式分帳：合辦項目按 84:15 攤、南班自辦的 119 迎新晚會獨立、預備金重新評估降低、南班新增「參與北班補助」項目。統一收費仍維持 30,000 元/人、多收沉澱期末按比例退回。',
    changes: [
      { type: 'change', text: '正式南北分帳：合辦活動結束後按 84:15 比例向北班請款（不再混算成全班一份預算）' },
      { type: 'new', text: '119 迎新晚會列為「南班自辦」（淨額 256,124 由南班獨自負擔，北班不分攤）' },
      { type: 'change', text: '預備金重整：聯誼機動金 200,000 → 150,000；南班緊急預備金 300,000 → 150,000；活動補助 100,000 → 50,000' },
      { type: 'remove', text: '北班緊急預備金 150,000 移出南班帳（由北班自決）' },
      { type: 'new', text: '新增「南班參與北班補助」50,000：補助南班同學參加北班招生聚餐、北班聖誕晚會的車馬費與餐費' },
      { type: 'change', text: '校友會費 360,000 按 84:15 拆分為南班 305,455 / 北班 54,545' },
      { type: 'change', text: '婚喪喜慶 36,000 列為南班自理（北班同學由北班自決）' },
    ],
    numbers: [
      { label: '全班舊預算', before: '30,000', after: '—', delta: '不再使用單一預算' },
      { label: '南班建議收費', before: '—', after: '30,000', delta: '同（多收 4,442 沉澱期末退）' },
      { label: '南班必要支出/人', before: '—', after: '25,558', delta: '新計算基礎' },
    ],
  },
  {
    version: 'v1',
    date: '2026-06-18',
    title: '初版（全班統一預算）',
    summary: '南北班合一份預算、全班 99 人統一收費 30,000 元/人、6 場活動 + 校友會費 + 班服，預備金 5 項：聯誼機動金 200k、婚喪喜慶 36k、活動補助 100k、南班緊急 300k、北班緊急 150k。',
    changes: [
      { type: 'new', text: '初版預算說明：6 場活動（新生報到、聖誕晚宴、116 畢業午宴、新生營、迎新晚會、118 畢業晚會）' },
      { type: 'new', text: '預備金 5 項：聯誼 200k、婚喪 36k、活動補助 100k、南緊急 300k、北緊急 150k' },
      { type: 'new', text: '校友會費 360k 一次性收齊、班服 118,380 共擔' },
      { type: 'new', text: '統一收費 30,000 元/人，未動用全數退回' },
    ],
  },
];
