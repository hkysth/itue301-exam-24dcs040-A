const STATUS_COLOURS = {
  booked: { bg: '#dbeafe', text: '#1e40af' },
  'in-transit': { bg: '#ffedd5', text: '#9a3412' },
  'out-for-delivery': { bg: '#f3e8ff', text: '#6b21a8' },
  delivered: { bg: '#dcfce7', text: '#166534' },
  cancelled: { bg: '#f3f4f6', text: '#4b5563' },
};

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

  return (
    <div className="parcel-card">
      <div className="parcel-top">
        <span className="tracking-id">{trackingId}</span>
        <div className="badges">
          {serviceType === 'express' && <span className="pill express-tag">EXPRESS</span>}
          <span
            className="pill"
            style={{ backgroundColor: badgeStyle.bg, color: badgeStyle.text }}
          >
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
    </div>
  );
}
