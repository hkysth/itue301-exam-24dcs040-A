const STATUS_COLOURS = {
  booked: { bg: 'var(--status-booked-bg)', text: 'var(--status-booked-fg)' },
  'in-transit': { bg: 'var(--status-transit-bg)', text: 'var(--status-transit-fg)' },
  'out-for-delivery': { bg: 'var(--status-delivery-bg)', text: 'var(--status-delivery-fg)' },
  delivered: { bg: 'var(--status-delivered-bg)', text: 'var(--status-delivered-fg)' },
  cancelled: { bg: 'var(--status-cancelled-bg)', text: 'var(--status-cancelled-fg)' },
};

const STEPS = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];

export default function ParcelCard({
  trackingId,
  destinationCity,
  weightKg,
  serviceType,
  status,
  charge,
  onCancel,
}) {
  const badgeStyle = STATUS_COLOURS[status] || STATUS_COLOURS.cancelled;
  const activeIdx = STEPS.indexOf(status);

  return (
    <article className="parcel-card">
      <div className="parcel-top">
        <span className="tracking-id">{trackingId}</span>
        <div className="badges">
          {serviceType === 'express' && <span className="pill express-tag">EXPRESS</span>}
          <span className="pill" style={{ backgroundColor: badgeStyle.bg, color: badgeStyle.text }}>
            {status}
          </span>
        </div>
      </div>

      <div className="parcel-meta">
        <div>
          Destination: <strong>{destinationCity}</strong>
        </div>
        <div>
          Weight: <strong>{weightKg} kg</strong>
        </div>
        <div>
          Service: <strong>{serviceType}</strong>
        </div>
        <div>
          Charge: <strong>₹{charge}</strong>
        </div>
      </div>

      {status === 'cancelled' ? (
        <div className="tracker-cancelled">Shipment cancelled</div>
      ) : (
        <div className="tracker" aria-label="Delivery progress">
          {STEPS.map((step, idx) => (
            <div key={step} className={`tracker-step ${idx <= activeIdx ? 'done' : ''}`}>
              <div className="tracker-bar" />
              <span>{step.replace(/-/g, ' ')}</span>
            </div>
          ))}
        </div>
      )}

      {status === 'booked' && (
        <div className="parcel-actions">
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => onCancel(trackingId)}
          >
            Cancel
          </button>
        </div>
      )}
    </article>
  );
}
