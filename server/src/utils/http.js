// Small helpers for consistent HTTP responses.

// Log the real error on the server, but only send a generic message to the client
// unless the error was deliberately marked safe to show (see clientError).
const sendServerError = (res, error, fallback = "Something went wrong. Please try again.") => {
  console.error(error);
  res.status(error.status || 500).json({
    success: false,
    message: error.expose ? error.message : fallback,
  });
};

// An error whose message is safe to return to the client.
const clientError = (message, status = 400) => {
  const error = new Error(message);
  error.status = status;
  error.expose = true;
  return error;
};

const badRequest = (res, message) => res.status(400).json({ success: false, message });

const notFound = (res, what = "Resource") =>
  res.status(404).json({ success: false, message: `${what} not found` });

module.exports = { sendServerError, clientError, badRequest, notFound };
