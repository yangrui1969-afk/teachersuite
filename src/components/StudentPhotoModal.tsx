import React, { useState, useRef } from 'react';
import { Camera, Upload, Trash2, X, User } from 'lucide-react';
import { compressImage } from '../utils/imageCompression';
import { WebcamCaptureModal } from './WebcamCaptureModal';

interface StudentPhotoModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: { id: string; name: string; avatar?: string; gender?: string } | null;
  onUpdateAvatar: (studentId: string, base64Image?: string) => void;
  isLocked?: boolean;
}

const getInitials = (name: string) => {
  if (!name) return '??';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

const getAvatarGradient = (id: string) => {
  const gradients = [
    'bg-gradient-to-br from-indigo-150 to-indigo-100 text-indigo-805',
    'bg-gradient-to-br from-emerald-150 to-emerald-100 text-emerald-805',
    'bg-gradient-to-br from-amber-150 to-amber-100 text-amber-805',
    'bg-gradient-to-br from-sky-150 to-sky-100 text-sky-805',
    'bg-gradient-to-br from-rose-150 to-rose-100 text-rose-805',
    'bg-gradient-to-br from-purple-150 to-purple-100 text-purple-805',
  ];
  let sum = 0;
  for (let i = 0; i < id.length; i++) {
    sum += id.charCodeAt(i);
  }
  return gradients[sum % gradients.length];
};

export const StudentPhotoModal: React.FC<StudentPhotoModalProps> = ({
  isOpen,
  onClose,
  student,
  onUpdateAvatar,
  isLocked = false,
}) => {
  const [isWebcamOpen, setIsWebcamOpen] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen || !student) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsCompressing(true);
    try {
      const compressedUrl = await compressImage(file, 200, 200, 0.82);
      onUpdateAvatar(student.id, compressedUrl);
      onClose();
    } catch (err) {
      console.error("Failed to process uploaded file:", err);
    } finally {
      setIsCompressing(false);
    }
  };

  const handleRemovePhoto = () => {
    onUpdateAvatar(student.id, undefined);
    onClose();
  };

  return (
    <>
      <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-sm w-full overflow-hidden flex flex-col">
          {/* Modal Header */}
          <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <User className="w-5 h-5 text-indigo-400" />
              <h3 className="font-bold text-sm">Student Photo</h3>
            </div>
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Student Info & Photo Display */}
          <div className="p-6 flex flex-col items-center bg-slate-50 border-b border-slate-100">
            <div className="relative mb-3">
              {student.avatar ? (
                <img
                  src={student.avatar}
                  alt={student.name}
                  className="w-32 h-32 rounded-full object-cover border-4 border-white shadow-md"
                />
              ) : (
                <div
                  className={`w-32 h-32 rounded-full flex items-center justify-center text-4xl font-black tracking-tight border-4 border-white shadow-md ${getAvatarGradient(student.id)}`}
                >
                  {getInitials(student.name)}
                </div>
              )}
            </div>
            <h4 className="font-bold text-base text-slate-800 text-center">{student.name}</h4>
            {student.gender && (
              <span className="text-xs font-semibold text-slate-500 mt-0.5">{student.gender}</span>
            )}
          </div>

          {/* Actions */}
          <div className="p-4 space-y-2 bg-white">
            {isLocked ? (
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-xl text-center font-semibold">
                Photo modifications are disabled while gradebook matrix is locked.
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setIsWebcamOpen(true)}
                  className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition-all shadow-sm flex items-center justify-center gap-2"
                >
                  <Camera className="w-4 h-4" /> Take Photo with Webcam
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileUpload}
                />
                <button
                  type="button"
                  disabled={isCompressing}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2"
                >
                  <Upload className="w-4 h-4 text-slate-500" />
                  {isCompressing ? 'Processing...' : 'Upload Photo File'}
                </button>

                {student.avatar && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="w-full py-2 px-4 hover:bg-red-50 text-red-600 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 pt-3 border-t border-slate-100"
                  >
                    <Trash2 className="w-4 h-4" /> Remove Current Photo
                  </button>
                )}
              </>
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold text-xs rounded-lg transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>

      {/* Embedded Webcam Modal */}
      <WebcamCaptureModal
        isOpen={isWebcamOpen}
        onClose={() => setIsWebcamOpen(false)}
        onCapture={(imgData) => {
          onUpdateAvatar(student.id, imgData);
          onClose();
        }}
        studentName={student.name}
      />
    </>
  );
};
