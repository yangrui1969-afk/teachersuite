import React, { useState, useRef } from 'react';
import { Camera, Upload, X, Loader2, CheckCircle2, AlertCircle, Scan } from 'lucide-react';
import { compressImage } from '../utils/imageCompression';

interface OMRRecognizerProps {
  isOpen: boolean;
  onClose: () => void;
  onResult: (answers: Record<string, string>) => void;
  testTitle?: string;
}

export const OMRRecognizer: React.FC<OMRRecognizerProps> = ({
  isOpen,
  onClose,
  onResult,
  testTitle
}) => {
  const [image, setImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recognizedAnswers, setRecognizedAnswers] = useState<Record<string, string> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setError(null);
      // For OMR we need better resolution than 200x200
      const compressed = await compressImage(file, 1200, 1600, 0.85);
      setImage(compressed);
      setRecognizedAnswers(null);
    } catch (err) {
      setError("Failed to process image file.");
    }
  };

  const handleRecognize = async () => {
    if (!image) return;

    setIsProcessing(true);
    setError(null);

    try {
      // Convert base64 to blob for upload
      const res = await fetch(image);
      const blob = await res.blob();
      
      const formData = new FormData();
      formData.append('image', blob, 'answersheet.jpg');

      const response = await fetch('/api/omr/recognize', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        throw new Error("Failed to connect to recognition service.");
      }

      const data = await response.json();
      if (data.error) throw new Error(data.error);

      setRecognizedAnswers(data.answers);
    } catch (err: any) {
      setError(err.message || "An error occurred during recognition.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirm = () => {
    if (recognizedAnswers) {
      onResult(recognizedAnswers);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 bg-indigo-600 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scan className="w-5 h-5" />
            <h3 className="font-bold text-sm">AI Answer Sheet Recognition</h3>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-indigo-500 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {!image ? (
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-200 rounded-2xl p-12 flex flex-col items-center justify-center gap-4 hover:border-indigo-400 hover:bg-indigo-50/30 transition-all cursor-pointer group"
            >
              <div className="w-16 h-16 rounded-full bg-indigo-50 flex items-center justify-center group-hover:scale-110 transition-transform">
                <Upload className="w-8 h-8 text-indigo-600" />
              </div>
              <div className="text-center">
                <p className="text-sm font-bold text-slate-800">Upload Answer Sheet Photo</p>
                <p className="text-xs text-slate-500 mt-1">PNG, JPG or JPEG up to 10MB</p>
              </div>
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="image/*" 
                onChange={handleFileUpload} 
              />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative aspect-[3/4] bg-slate-100 rounded-xl overflow-hidden border border-slate-200 mx-auto max-w-md">
                <img src={image} alt="Preview" className="w-full h-full object-contain" />
                {!recognizedAnswers && !isProcessing && (
                   <button 
                    onClick={() => setImage(null)}
                    className="absolute top-2 right-2 p-1.5 bg-white/90 hover:bg-white text-rose-600 rounded-full shadow-md backdrop-blur-sm"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {error && (
                <div className="p-3 bg-rose-50 border border-rose-100 text-rose-700 rounded-lg flex items-center gap-2 text-xs font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {error}
                </div>
              )}

              {recognizedAnswers ? (
                <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 animate-in fade-in slide-in-from-bottom-2">
                  <h4 className="text-xs font-bold text-slate-700 mb-3 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    Recognition Result (Found {Object.keys(recognizedAnswers).length} answers)
                  </h4>
                  <div className="grid grid-cols-5 gap-2 max-h-60 overflow-y-auto p-1">
                    {Object.entries(recognizedAnswers).map(([q, ans]) => (
                      <div key={q} className="bg-white border border-slate-200 rounded-lg p-2 flex flex-col items-center">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Q{q}</span>
                        <span className={`text-sm font-black ${ans === 'INVALID' ? 'text-rose-500' : 'text-indigo-600'}`}>
                          {ans}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-4 italic">
                    * Please verify accuracy before confirming. AI may occasionally misread faint markings.
                  </p>
                </div>
              ) : (
                <div className="flex justify-center">
                  <button
                    onClick={handleRecognize}
                    disabled={isProcessing}
                    className="flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-bold rounded-xl shadow-lg shadow-indigo-200 transition-all active:scale-95"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        AI is Analyzing...
                      </>
                    ) : (
                      <>
                        <Scan className="w-5 h-5" />
                        Start AI Recognition
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
          <button 
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-700 transition-colors"
          >
            Cancel
          </button>
          {recognizedAnswers && (
            <button
              onClick={handleConfirm}
              className="px-6 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg shadow-md transition-all flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              Confirm & Apply Answers
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
