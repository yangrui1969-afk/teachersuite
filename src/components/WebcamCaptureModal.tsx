import React, { useState, useEffect, useRef } from 'react';
import { Camera, RefreshCw, X, AlertCircle, Check } from 'lucide-react';
import { compressImage } from '../utils/imageCompression';

interface WebcamCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (base64Image: string) => void;
  studentName?: string;
}

export const WebcamCaptureModal: React.FC<WebcamCaptureModalProps> = ({
  isOpen,
  onClose,
  onCapture,
  studentName = "Student"
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [currentDeviceIndex, setCurrentDeviceIndex] = useState<number>(0);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const startCamera = async (deviceId?: string) => {
    setIsInitializing(true);
    setError(null);
    setCapturedImage(null);

    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Camera API is not supported in this browser or environment.");
      }

      let newStream: MediaStream;
      if (deviceId) {
        newStream = await navigator.mediaDevices.getUserMedia({
          video: { deviceId: { exact: deviceId } },
          audio: false
        });
      } else {
        try {
          newStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } },
            audio: false
          });
        } catch {
          newStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }
      }
      setStream(newStream);

      if (videoRef.current) {
        videoRef.current.srcObject = newStream;
      }

      // Enumerate devices for camera switching
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cameras = devices.filter(d => d.kind === 'videoinput');
      setVideoDevices(cameras);
    } catch (err: any) {
      console.error("Camera error:", err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setError("Camera permission was denied. Please allow camera access in your browser site settings.");
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setError("No webcam or video input device was found on your system.");
      } else {
        setError(err.message || "Could not access the webcam device.");
      }
    } finally {
      setIsInitializing(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      startCamera();
    } else {
      stopCamera();
      setCapturedImage(null);
      setError(null);
    }
    return () => {
      stopCamera();
    };
  }, [isOpen]);

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
  };

  const handleSwitchCamera = () => {
    if (videoDevices.length <= 1) return;
    const nextIndex = (currentDeviceIndex + 1) % videoDevices.length;
    setCurrentDeviceIndex(nextIndex);
    startCamera(videoDevices[nextIndex].deviceId);
  };

  const takePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 400;
    canvas.height = video.videoHeight || 400;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Flip the canvas horizontally so the image matches the mirrored live preview
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);

    // Draw video frame
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setCapturedImage(dataUrl);
  };

  const handleConfirmPhoto = async () => {
    if (!capturedImage) return;
    setIsSaving(true);
    try {
      // Fetch blob from dataUrl to run through our standard image compression utility
      const res = await fetch(capturedImage);
      const blob = await res.blob();
      const compressed = await compressImage(blob, 200, 200, 0.82);
      onCapture(compressed);
      onClose();
    } catch (err) {
      console.error("Failed to compress webcam photo:", err);
      onCapture(capturedImage);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const handleRetake = () => {
    setCapturedImage(null);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-xs animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-indigo-400" />
            <h3 className="font-bold text-sm">Take Student Photo: {studentName}</h3>
          </div>
          <button 
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Video / Capture Viewport */}
        <div className="relative bg-slate-950 aspect-square flex items-center justify-center overflow-hidden">
          {error ? (
            <div className="p-6 text-center flex flex-col items-center max-w-xs text-slate-300">
              <AlertCircle className="w-12 h-12 text-amber-500 mb-3 shrink-0 animate-bounce" />
              <p className="text-xs font-semibold text-slate-200 mb-4">{error}</p>
              <button 
                onClick={() => startCamera()}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Retry Connection
              </button>
            </div>
          ) : capturedImage ? (
            <img 
              src={capturedImage} 
              alt="Captured" 
              className="w-full h-full object-cover" 
            />
          ) : (
            <>
              {isInitializing && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/80 z-10 text-white">
                  <RefreshCw className="w-8 h-8 text-indigo-400 animate-spin mb-2" />
                  <span className="text-xs font-semibold tracking-wide">Starting webcam...</span>
                </div>
              )}
              <video 
                ref={videoRef} 
                autoPlay 
                playsInline 
                muted 
                className="w-full h-full object-cover transform scale-x-[-1]"
              />
            </>
          )}

          {/* Camera Switcher Float Button */}
          {!error && !capturedImage && videoDevices.length > 1 && (
            <button 
              onClick={handleSwitchCamera}
              title="Switch Camera Device"
              className="absolute top-3 right-3 p-2.5 bg-slate-900/70 hover:bg-slate-900 text-white rounded-full shadow-lg backdrop-blur-sm transition-all border border-white/10"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
          {capturedImage ? (
            <>
              <button 
                onClick={handleRetake}
                disabled={isSaving}
                className="flex-1 py-2.5 px-4 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 shadow-2xs"
              >
                <RefreshCw className="w-4 h-4" /> Retake
              </button>
              <button 
                onClick={handleConfirmPhoto}
                disabled={isSaving}
                className="flex-1 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 shadow-sm"
              >
                {isSaving ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Saving...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" /> Use Photo
                  </>
                )}
              </button>
            </>
          ) : (
            <>
              <button 
                onClick={onClose}
                className="py-2.5 px-4 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={takePhoto}
                disabled={isInitializing || !!error}
                className="flex-1 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:hover:bg-indigo-600 text-white font-bold text-xs rounded-xl transition-all shadow-sm flex items-center justify-center gap-2"
              >
                <Camera className="w-4 h-4" /> Capture Photo
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
