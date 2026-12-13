/** Score ring drawn with CSS conic-gradient (no SVG). */
export function ScoreRing({ score, size = 64, label }: { score: number; size?: number; label?: string }) {
  const hue = score >= 80 ? '#12a150' : score >= 60 ? '#e59a00' : '#e0353b';
  return (
    <div className="ring" style={{ width: size, height: size, background: `conic-gradient(${hue} ${score * 3.6}deg, rgba(10,40,80,0.1) 0deg)` }}>
      <div className="ring-in">
        <b>{score}</b>
        {label && <small>{label}</small>}
      </div>
    </div>
  );
}
