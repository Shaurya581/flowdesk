const Bar = ({ width }: { width: string }) => (
  <span className="bone" style={{ width }} />
);
export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="panel" role="status">
      <span className="sr-only">Loading requests…</span>
      {Array.from({ length: rows }, (_, i) => (
        <div className="bone-row" key={i}>
          <Bar width={["46%", "38%", "52%"][i % 3]} />
          <Bar width="12%" />
          <Bar width="14%" />
        </div>
      ))}
    </div>
  );
}
export function OverviewSkeleton({ cards }: { cards: number }) {
  return (
    <>
      <div className="stats">
        {Array.from({ length: cards }, (_, i) => (
          <div className="stat" key={i}>
            <Bar width="60%" />
            <span className="bone tall" style={{ width: "34%" }} />
            <span className="bone foot" style={{ width: "56%" }} />
          </div>
        ))}
      </div>
      <TableSkeleton />
    </>
  );
}
export function PageSkeleton({ list = false }: { list?: boolean }) {
  return (
    <>
      <div className="page-heading">
        <div className="bone-heading">
          <Bar width="110px" />
          <span className="bone tall" style={{ width: "260px" }} />
        </div>
      </div>
      {list ? (
        <TableSkeleton />
      ) : (
        <div className="panel bone-card" role="status">
          <span className="sr-only">Loading…</span>
          {["30%", "92%", "84%", "64%", "40%"].map((width) => (
            <Bar key={width} width={width} />
          ))}
        </div>
      )}
    </>
  );
}
