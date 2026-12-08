const EventEmitter = require('events');

class ParcelEvents extends EventEmitter {}

// Export a single shared EventEmitter instance across the process
module.exports = new ParcelEvents();
