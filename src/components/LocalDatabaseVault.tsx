import React, { useState, useEffect } from 'react';
import { Database, HardDrive, ShieldCheck, Download, Upload, Trash2, Lock, CheckCircle, RefreshCw, AlertTriangle, XCircle, Sparkles, Server, Check } from 'lucide-react';
import { safeStorage } from '../utils/storage';

interface LocalDatabaseVaultProps {
  isOpen: boolean;
  onClose: () => void;
  onDataRestored?: () => void;
}

export default function LocalDatabaseVault({ isOpen, onClose, onDataRestored }: LocalDatabaseVaultProps) {
  const [storageItems, setStorageItems] = useState<Array<{ key: string; label: string; size: string; count: number; raw: any }>>([]);
  const [localFirstMode, setLocalFirstMode] = useState<boolean>(() => {
    return safeStorage.getItem("tm_local_first_mode") === "true";
  });
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const scanLocalStorage = () => {
    const keysToTrack = [
      { key: 'tm_classes', label: 'Classrooms & Student Rosters' },
      { key: 'tm_tests', label: 'Tests & Table of Specifications' },
      { key: 'tm_lesson_plans', label: 'Lesson Plans & Materials' },
      { key: 'tm_school_years', label: 'School Years & Terms' },
      { key: 'tm_school_profile', label: 'School Profile & Metadata' },
      { key: 'tm_election_config', label: 'Election & Voting Configuration' },
      { key: 'tm_election_voter_records', label: 'Voter Registry Records' },
      { key: 'tm_election_candidates', label: 'Election Candidates' },
      { key: 'tm_election_votes', label: 'Cast Votes & Ballots' },
      { key: 'tm_adviser_override_grades', label: 'Gradebook Manual Overrides' },
      { key: 'tm_app_pin', label: 'Security PIN Code' },
    ];

    const results = keysToTrack.map(item => {
      const val = safeStorage.getItem(item.key) || localStorage.getItem(item.key);
      let count = 0;
      let sizeBytes = 0;
      if (val) {
        sizeBytes = new Blob([val]).size;
        try {
          const parsed = JSON.parse(val);
          if (Array.isArray(parsed)) count = parsed.length;
          else if (typeof parsed === 'object' && parsed !== null) count = Object.keys(parsed).length;
          else count = 1;
        } catch {
          count = 1;
        }
      }

      const sizeStr = sizeBytes > 1024 ? `${(sizeBytes / 1024).toFixed(1)} KB` : `${sizeBytes} B`;

      return {
        key: item.key,
        label: item.label,
        size: val ? sizeStr : 'Empty',
        count: val ? count : 0,
        raw: val ? JSON.parse(val) : null
      };
    });

    setStorageItems(results);
  };

  useEffect(() => {
    if (isOpen) {
      scanLocalStorage();
    }
  }, [isOpen]);

  const handleToggleLocalFirst = (val: boolean) => {
    setLocalFirstMode(val);
    safeStorage.setItem("tm_local_first_mode", String(val));
    setBackupStatus(val ? "Local-First Storage Enabled: Firestore cloud sync bypassed. All data saves 100% locally." : "Cloud Sync Mode Active.");
    setTimeout(() => setBackupStatus(null), 4000);
  };

  const handleExportMasterBackup = () => {
    try {
      const masterData: Record<string, any> = {
        exportedAt: new Date().toISOString(),
        version: "7.4.0-PRO-LOCAL",
      };

      storageItems.forEach(item => {
        if (item.raw !== null) {
          masterData[item.key] = item.raw;
        }
      });

      const blob = new Blob([JSON.stringify(masterData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `teachers_suite_master_local_vault_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setBackupStatus("Master Local Vault backup exported successfully!");
      setTimeout(() => setBackupStatus(null), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to export master vault backup.");
    }
  };

  const handleRestoreMasterBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);

        let restoredCount = 0;
        Object.keys(parsed).forEach(key => {
          if (key !== 'exportedAt' && key !== 'version') {
            safeStorage.setItem(key, JSON.stringify(parsed[key]));
            restoredCount++;
          }
        });

        scanLocalStorage();
        setBackupStatus(`Successfully restored ${restoredCount} database collections into Local Vault!`);
        if (onDataRestored) onDataRestored();
        setTimeout(() => setBackupStatus(null), 5000);
      } catch (err: any) {
        setErrorMsg("Invalid master vault JSON file. Please check format.");
      }
    };
    reader.readAsText(file);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[200] flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col text-white animate-fade-in font-sans">
        
        {/* Header */}
        <div className="p-6 border-b border-slate-800 flex items-center justify-between bg-slate-950/40">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 text-white p-2.5 rounded-xl shadow-lg">
              <Database size={24} />
            </div>
            <div>
              <h3 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
                Local Database Vault & Storage Center
                <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/30 font-mono">100% Local</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Centralized storage area where all your classes, tests, student rosters, and databases reside safely on this device.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-2 hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
          >
            <XCircle size={20} />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-6 flex-1 overflow-y-auto">

          {/* Success / Error Banners */}
          {backupStatus && (
            <div className="flex items-center gap-3 p-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold rounded-xl animate-fade-in">
              <CheckCircle size={16} className="shrink-0" />
              <span>{backupStatus}</span>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-center gap-3 p-4 bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-bold rounded-xl">
              <AlertTriangle size={16} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Local-First Protection Toggle */}
          <div className="p-4 bg-indigo-950/30 border border-indigo-900/50 rounded-2xl flex items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-indigo-400" />
                <h4 className="text-xs font-black uppercase tracking-wider text-white">Local-First Persistence Shield</h4>
              </div>
              <p className="text-[11px] text-slate-400">
                Prevent remote Firestore or cloud sync issues from overwriting or wiping your local databases. Keeps browser storage as the absolute source of truth.
              </p>
            </div>
            <button
              onClick={() => handleToggleLocalFirst(!localFirstMode)}
              className={`w-12 h-6 rounded-full transition-all relative shrink-0 cursor-pointer ${localFirstMode ? 'bg-indigo-600' : 'bg-slate-800'}`}
            >
              <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${localFirstMode ? 'left-7' : 'left-1'}`} />
            </button>
          </div>

          {/* Master Vault Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              onClick={handleExportMasterBackup}
              className="px-4 py-3.5 bg-indigo-650 hover:bg-indigo-600 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-lg cursor-pointer flex items-center justify-center gap-2.5 transition-all"
            >
              <Download size={15} />
              <span>Export Master Vault (.JSON)</span>
            </button>

            <label className="px-4 py-3.5 bg-slate-800 hover:bg-slate-750 border border-slate-700 text-slate-200 font-bold text-xs uppercase tracking-wider rounded-xl shadow-lg cursor-pointer flex items-center justify-center gap-2.5 transition-all text-center">
              <Upload size={15} className="text-indigo-400" />
              <span>Restore Vault from File</span>
              <input type="file" accept=".json" onChange={handleRestoreMasterBackup} className="hidden" />
            </label>
          </div>

          {/* Database Inventory Table */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                <HardDrive size={14} className="text-indigo-400" />
                <span>Active Local Database Collections</span>
              </h4>
              <button
                onClick={scanLocalStorage}
                className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-mono font-bold cursor-pointer"
              >
                <RefreshCw size={12} />
                <span>Refresh Status</span>
              </button>
            </div>

            <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950/60 divide-y divide-slate-800/80">
              {storageItems.map((item) => (
                <div key={item.key} className="p-3.5 flex items-center justify-between hover:bg-slate-900/50 transition-colors">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-white block">{item.label}</span>
                    <span className="text-[10px] font-mono text-slate-500">{item.key}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <span className={`text-xs font-black font-mono block ${item.count > 0 ? 'text-emerald-400' : 'text-slate-500'}`}>
                        {item.count > 0 ? `${item.count} records` : 'Empty'}
                      </span>
                      <span className="text-[10px] font-mono text-slate-500">{item.size}</span>
                    </div>
                    {item.count > 0 ? (
                      <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                    ) : (
                      <div className="w-2 h-2 rounded-full bg-slate-700" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between text-xs text-slate-400">
          <span>All local databases are guaranteed persistent in browser LocalStorage.</span>
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl transition-colors cursor-pointer"
          >
            Close Vault
          </button>
        </div>

      </div>
    </div>
  );
}
