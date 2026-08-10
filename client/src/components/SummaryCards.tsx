interface SummaryCardsProps {
  totalItems: number;
  totalUnits: number;
  lowStock: number;
  categoryCount: number;
}

export function SummaryCards({ totalItems, totalUnits, lowStock, categoryCount }: SummaryCardsProps) {
  const cards = [
    { label: 'Total Items', value: totalItems },
    { label: 'Total Units', value: totalUnits },
    { label: 'Low Stock', value: lowStock, tone: lowStock > 0 ? 'warn' : undefined },
    { label: 'Categories', value: categoryCount }
  ];

  return (
    <section className="summary-grid" aria-label="Inventory summary">
      {cards.map((card) => (
        <article className="summary-card" key={card.label}>
          <span className="summary-label">{card.label}</span>
          <strong className={card.tone === 'warn' && card.value > 0 ? 'warn-value' : undefined}>{card.value}</strong>
        </article>
      ))}
    </section>
  );
}
