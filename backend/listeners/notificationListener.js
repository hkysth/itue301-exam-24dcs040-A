const parcelEvents = require('../events/parcelEvents');

/**
 * Register async listener for 'parcel-booked'.
 * Runs decoupled from the HTTP response lifecycle; errors are caught so the process never crashes.
 */
parcelEvents.on('parcel-booked', async ({ trackingId, destinationCity, email }) => {
  try {
    console.log(`[NOTIFY] start ${new Date().toISOString()} ${trackingId}`);
    await new Promise((resolve) => setTimeout(resolve, 2000));
    console.log(
      `[NOTIFY] done ${new Date().toISOString()} ${trackingId} SMS sent for ${destinationCity} to ${email}`
    );
  } catch (err) {
    console.error(`[NOTIFY] error ${new Date().toISOString()} ${trackingId}:`, err.message);
  }
});
