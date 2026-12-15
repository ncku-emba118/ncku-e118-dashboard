/**
 * 結算單「⬇ 下載 PDF」：直接下載伺服器產生的 PDF（不依賴瀏覽器列印，App 內也能用）。
 */
export default function SettlementPdfLink({ slug, label = '⬇ 下載 PDF' }: { slug: string; label?: string }) {
  return (
    <a href={`/budget/settlement/${slug}/pdf`} download className="no-print" style={style}>
      {label}
    </a>
  );
}

const style: React.CSSProperties = {
  display: 'inline-block',
  textDecoration: 'none',
  border: '1px solid #8B1F2F',
  background: '#8B1F2F',
  color: '#fff',
  borderRadius: 4,
  padding: '9px 20px',
  fontSize: 13.5,
  fontWeight: 600,
  fontFamily: "'Noto Serif TC', 'PingFang TC', 'Songti TC', serif",
  cursor: 'pointer',
  letterSpacing: 0.5,
};
