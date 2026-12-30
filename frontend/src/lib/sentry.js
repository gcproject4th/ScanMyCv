let sentryModulePromise = null;

function loadSentry() {
  if (!sentryModulePromise) {
    sentryModulePromise = import("@sentry/react");
  }
  return sentryModulePromise;
}

export async function initSentry() {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) {
    // Sentry remains completely dormant without a DSN and is not fetched on load
    return;
  }

  const Sentry = await loadSentry();
  Sentry.init({
    dsn,
    integrations: [
      Sentry.browserTracingIntegration(),
    ],
    tracesSampleRate: 0.2,
    environment: import.meta.env.MODE || "production",
  });
}

export function captureExceptionIfEnabled(error) {
  if (!error || !import.meta.env.VITE_SENTRY_DSN) {
    return;
  }
  loadSentry()
    .then((Sentry) => {
      Sentry.captureException(error);
    })
    .catch(() => {});
}
