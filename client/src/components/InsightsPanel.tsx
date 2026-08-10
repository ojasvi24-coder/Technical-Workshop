import type { DataScienceInsights, ReconciliationSummary } from '../types/inventory';

interface InsightsPanelProps {
  insights: DataScienceInsights | null;
  reconciliation: ReconciliationSummary | null;
  isLoading: boolean;
}

export function InsightsPanel({ insights, reconciliation, isLoading }: InsightsPanelProps) {
  return (
    <div className="panel insights-panel">
      <div className="panel-header">
        <div>
          <h2>Inventory Insights</h2>
          <p>Data science &amp; ML reconciliation, computed from live inventory and shelf observations.</p>
        </div>
      </div>

      {isLoading ? (
        <div className="state-card">Loading insights...</div>
      ) : (
        <div className="insights-columns">
          <div className="insight-column">
            <h3>Declared Inventory <span className="muted">(database state)</span></h3>
            {insights ? (
              <ul className="insight-list">
                <li><span>Categories</span><strong>{insights.categoryCount}</strong></li>
                <li><span>Low stock items</span><strong>{insights.lowStock}</strong></li>
                <li><span>Out of stock items</span><strong>{insights.outOfStock}</strong></li>
              </ul>
            ) : (
              <p className="muted">No data-science summary available.</p>
            )}
            {insights && insights.byCategory.length > 0 ? (
              <div className="category-breakdown">
                {insights.byCategory.map((entry) => (
                  <div className="category-bar-row" key={entry.category}>
                    <span>{entry.category}</span>
                    <div className="category-bar-track">
                      <div
                        className="category-bar-fill"
                        style={{ width: `${Math.min(100, (entry.totalQuantity / (insights.totalUnits || 1)) * 100)}%` }}
                      />
                    </div>
                    <span className="muted">{entry.totalQuantity} units</span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="insight-column">
            <h3>Observed Inventory <span className="muted">(shelf / ML state)</span></h3>
            {reconciliation && reconciliation.available && reconciliation.counts ? (
              <>
                <ul className="insight-list">
                  <li>
                    <span>Verified observations</span>
                    <strong className="tone-good">{reconciliation.counts.verified}</strong>
                  </li>
                  <li>
                    <span>Discrepancies</span>
                    <strong className="tone-bad">{reconciliation.counts.discrepancy}</strong>
                  </li>
                  <li>
                    <span>Manual review needed</span>
                    <strong className="tone-warn">{reconciliation.counts.uncertain}</strong>
                  </li>
                </ul>
                <p className="muted small">
                  Confidence threshold {reconciliation.threshold ?? '—'} · scene {reconciliation.scene_id ?? '—'} · generated{' '}
                  {reconciliation.generated_at ? new Date(reconciliation.generated_at).toLocaleString() : '—'}
                </p>
              </>
            ) : (
              <div className="state-card small">
                <p>{reconciliation?.message || 'ML reconciliation has not been run yet.'}</p>
                <p className="muted small">Run <code>python ml_pipeline/reconcile.py</code> to generate results.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
