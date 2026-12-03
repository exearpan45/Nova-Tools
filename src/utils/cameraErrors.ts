export function getCameraErrorMessage(error: unknown): string {
  const details = error && typeof error === 'object'
    ? error as { name?: string; message?: string }
    : {};

  switch (details.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Camera permission was denied. Allow camera access for this site in your browser settings, then try again.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No camera was found on this device. Connect a camera or try another device.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'The camera is already in use or unavailable. Close other camera apps and try again.';
    case 'OverconstrainedError':
    case 'ConstraintNotSatisfiedError':
      return 'This camera cannot use the requested mode. Try another camera or browser.';
    case 'AbortError':
      return 'Camera startup was interrupted. Please try again.';
    default:
      return details.message || 'Camera access failed. Check browser permissions and try again.';
  }
}
