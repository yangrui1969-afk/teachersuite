/**
 * Utility functions for camera access, permissions, and device enumeration.
 */

export type CameraPermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';

const AUTO_CAMERA_STORAGE_KEY = 'tm_auto_allow_camera';

/**
 * Checks if auto-camera is enabled in preferences. Defaults to true.
 */
export function isAutoCameraEnabled(): boolean {
  try {
    const val = localStorage.getItem(AUTO_CAMERA_STORAGE_KEY);
    return val !== 'false';
  } catch {
    return true;
  }
}

/**
 * Saves auto-camera preference.
 */
export function setAutoCameraEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_CAMERA_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch (e) {
    console.warn('Failed to save auto-camera preference to localStorage:', e);
  }
}

/**
 * Checks the current browser permission state for the camera if supported.
 */
export async function getCameraPermissionStatus(): Promise<CameraPermissionState> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return 'unsupported';
  }

  if (navigator.permissions && navigator.permissions.query) {
    try {
      // 'camera' name query is standard in modern Chromium and Gecko
      const status = await navigator.permissions.query({ name: 'camera' as PermissionName });
      return status.state as CameraPermissionState;
    } catch {
      // Browser doesn't support querying 'camera' permission directly via Permissions API
    }
  }

  return 'prompt';
}

/**
 * Requests camera stream with smart fallback.
 * Attempts requested facingMode first, then falls back to any available video stream.
 */
export async function requestCameraStream(
  preferredFacingMode: 'environment' | 'user' = 'environment'
): Promise<MediaStream> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('Webcam API is not available or blocked in this browser environment.');
  }

  try {
    return await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: preferredFacingMode,
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      audio: false
    });
  } catch (err: any) {
    // If environment or specific constraints failed (common on laptops/PCs), fallback to standard video: true
    console.warn(`Camera request with facingMode "${preferredFacingMode}" failed, attempting generic video:`, err);
    return await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: false
    });
  }
}

/**
 * Requests and immediately tests camera permission, returning status and device count.
 */
export async function testAndRequestCameraPermission(): Promise<{
  success: boolean;
  permissionState: CameraPermissionState;
  deviceCount: number;
  errorMessage?: string;
}> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return {
      success: false,
      permissionState: 'unsupported',
      deviceCount: 0,
      errorMessage: 'Camera API is not supported in this browser or iframe environment.'
    };
  }

  try {
    const stream = await requestCameraStream('environment');
    // Stop all tracks immediately so we don't hold the camera light on
    stream.getTracks().forEach(track => track.stop());

    let deviceCount = 1;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      deviceCount = devices.filter(d => d.kind === 'videoinput').length || 1;
    } catch {
      // Ignore enumeration failure
    }

    return {
      success: true,
      permissionState: 'granted',
      deviceCount
    };
  } catch (err: any) {
    console.error('Camera permission request error:', err);
    const isDenied = err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError';
    return {
      success: false,
      permissionState: isDenied ? 'denied' : 'unsupported',
      deviceCount: 0,
      errorMessage: isDenied
        ? 'Camera permission was denied. Please allow camera access in your browser address bar settings.'
        : err.message || 'Unable to access camera.'
    };
  }
}
