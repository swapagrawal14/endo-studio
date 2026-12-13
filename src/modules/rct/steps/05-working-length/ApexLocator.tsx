/** Electronic apex locator readout (CSS only). Reading = mm from the file tip to the major foramen. */
export function ApexLocator({ reading }: { reading: number }) {
  const over = reading < 0;
  const marks = [3, 2.5, 2, 1.5, 1, 0.5, 0];
  return (
    <div className={`eal${over ? ' over' : reading <= 0.5 ? ' near' : ''}`} role="meter" aria-valuenow={reading} aria-label="Apex locator">
      <div className="eal-screen">
        <div className="eal-bars">
          {marks.map((m) => (
            <span key={m} className={`bar${reading <= m ? ' on' : ''}${m === 0.5 ? ' half' : ''}${m === 0 ? ' apex' : ''}`}>
              <small>{m === 0 ? 'APEX' : m}</small>
            </span>
          ))}
          <span className={`bar over${over ? ' on' : ''}`}><small>OVER</small></span>
        </div>
        <div className="eal-read">{over ? 'OVER' : reading > 3 ? '— — —' : reading.toFixed(1)}</div>
      </div>
    </div>
  );
}
