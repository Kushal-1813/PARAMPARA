/**
 * Wraps async Express handlers so rejected promises flow cleanly
 * into the centralised error middleware instead of crashing Node.
 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
