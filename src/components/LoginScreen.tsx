import React, { useState, useEffect, useRef } from 'react';
import { Lock, ShieldCheck, Delete, ArrowRight, Mail, Key, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  browserLocalPersistence,
  setPersistence,
  signInWithPopup
} from 'firebase/auth';
import { auth, db, googleProvider, handleFirestoreError, OperationType, collection, addDoc, serverTimestamp, query, where, getDocs, STORAGE_CONFIG } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { UserProfile } from '../types';

interface LoginScreenProps {
  onUnlock: () => void;
  storedPin: string;
  loginAsCustomProfile?: (profile: any) => void;
  mode?: 'admin' | 'terminal';
}

export default function LoginScreen({ onUnlock, storedPin, loginAsCustomProfile: propLogin, mode: propMode = 'admin' }: LoginScreenProps) {
  const { loginAsCustomProfile: contextLogin } = useAuth();
  const loginAsCustomProfile = propLogin || contextLogin;
  const [viewMode, setViewMode] = useState<'pin' | 'email'>('pin');
  const [emailAction, setEmailAction] = useState<'signin' | 'signup'>('signin');
  const [pin, setPin] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [checking, setChecking] = useState(false);

  const handleNumberClick = (num: string) => {
    if (pin.length < 4) {
      setPin(prev => prev + num);
      setError(false);
    }
  };

  const handleDelete = () => {
    setPin(prev => prev.slice(0, -1));
    setError(false);
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    setAuthSuccess(null);
    try {
      await setPersistence(auth, browserLocalPersistence);
      if (emailAction === 'signup') {
        await createUserWithEmailAndPassword(auth, email, password);
        setAuthSuccess("Account successfully registered and signed in!");
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
      setIsUnlocked(true);
      setTimeout(() => {
        onUnlock();
      }, 600);
    } catch (err: any) {
      if (emailAction === 'signin' && (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential')) {
        // If sign in fails but they might be a new user, let's try to automatically sign them up
        // to make the onboarding friction-free, or if that fails show a clear error
        try {
          await createUserWithEmailAndPassword(auth, email, password);
          setAuthSuccess("New account automatically registered and signed in!");
          setIsUnlocked(true);
          setTimeout(() => {
            onUnlock();
          }, 600);
          return;
        } catch (regErr: any) {
          // If auto sign-up also fails, present a clear message
          if (regErr.code === 'auth/email-already-in-use') {
            setAuthError("Incorrect password. This email is already registered.");
          } else if (regErr.code === 'auth/weak-password') {
            setAuthError("Weak password. Password should be at least 6 characters.");
          } else {
            setAuthError("Incorrect password or login credentials. Please double check.");
          }
        }
      } else {
        let msg = err.message;
        if (err.code === 'auth/invalid-credential') {
          msg = "Incorrect password or email does not exist. If you are new, click the 'Register' tab below.";
        } else if (err.code === 'auth/email-already-in-use') {
          msg = "This email is already registered. Please select the 'Sign In' tab.";
        } else if (err.code === 'auth/weak-password') {
          msg = "Password should be at least 6 characters.";
        } else if (err.code === 'auth/invalid-email') {
          msg = "Please enter a valid email address.";
        }
        setAuthError(msg);
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email) {
      setAuthError("Please enter your email address first.");
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    setAuthSuccess(null);
    try {
      await sendPasswordResetEmail(auth, email);
      setAuthSuccess("Password reset email sent! Please check your inbox.");
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthLoading(true);
    setAuthError(null);
    setAuthSuccess(null);
    try {
      await setPersistence(auth, browserLocalPersistence);
      await signInWithPopup(auth, googleProvider);
      setIsUnlocked(true);
      setTimeout(() => {
        onUnlock();
      }, 600);
    } catch (err: any) {
      console.error("Google login error:", err);
      setAuthError(err.message || "Failed to sign in with Google.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleNumberClickRef = useRef(handleNumberClick);
  const handleDeleteRef = useRef(handleDelete);

  useEffect(() => {
    handleNumberClickRef.current = handleNumberClick;
    handleDeleteRef.current = handleDelete;
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isUnlocked || viewMode !== 'pin') return;
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleNumberClickRef.current(e.key);
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        handleDeleteRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isUnlocked, viewMode]);

  useEffect(() => {
    if (pin.length === 4 && !checking && !isUnlocked) {
      const verifyAndUnlock = async () => {
        setChecking(true);
        const inputPin = String(pin).trim();
        const globalPin = String(storedPin).trim();
        
        let isSuccess = inputPin === globalPin;
        let matchedProfile: any = null;

        // ALWAYS try to find a matching personal profile, even if it matches global PIN
        try {
          console.log("Checking personal PIN:", inputPin);
          const q = query(collection(db, 'users'), where('pin', '==', inputPin));
          const snap = await getDocs(q);
          
          if (!snap.empty) {
            matchedProfile = snap.docs[0].data();
            isSuccess = true;
          } else {
            // Manual fallback if query is empty
            const allUsersSnap = await getDocs(collection(db, 'users'));
            const manualMatch = allUsersSnap.docs.find(d => {
              const dData = d.data();
              return dData.pin && String(dData.pin).trim() === inputPin;
            });
            
            if (manualMatch) {
              matchedProfile = manualMatch.data();
              isSuccess = true;
            }
          }
        } catch (e) {
          console.error("Error querying user personal PIN, trying manual fallback:", e);
          try {
            const allUsersSnap = await getDocs(collection(db, 'users'));
            const manualMatch = allUsersSnap.docs.find(d => {
              const dData = d.data();
              return dData.pin && String(dData.pin).trim() === inputPin;
            });
            
            if (manualMatch) {
              matchedProfile = manualMatch.data();
              isSuccess = true;
            }
          } catch (fallbackErr) {
            console.error("Manual fallback failed:", fallbackErr);
          }
        }

        // Write entry log to Firestore - Don't await it to prevent blocking UI
        const logData = {
          timestamp: serverTimestamp(),
          status: isSuccess ? 'SUCCESS' : 'FAILED',
          enteredPin: pin,
          userAgent: navigator.userAgent,
          attemptedAt: new Date().toISOString(),
          userEmail: matchedProfile ? matchedProfile.email : (isSuccess ? 'GLOBAL_PIN_ADMIN' : 'INVALID_ATTEMPT'),
          userRole: matchedProfile ? matchedProfile.role : (isSuccess ? 'system_admin' : 'none'),
          displayName: matchedProfile ? matchedProfile.displayName : (isSuccess ? 'System Admin (Global)' : 'Unauthorized'),
          type: matchedProfile ? 'PERSONAL_PIN' : (isSuccess ? 'GLOBAL_PIN' : 'INVALID')
        };
        
        addDoc(collection(db, 'terminal_pin_logs'), logData).catch(err => {
          console.error("Failed to write PIN entry log:", err);
        });

        if (isSuccess) {
          if (matchedProfile && loginAsCustomProfile) {
            loginAsCustomProfile(matchedProfile);
          } else if (inputPin === globalPin && loginAsCustomProfile) {
            // If Global PIN used and NO specific user found, clear any existing custom profile 
            // to revert to Firebase Admin account (if logged in)
            const wasCustomProfile = !!localStorage.getItem('tm_custom_profile');
            localStorage.removeItem('tm_custom_profile');
            
            // Only reload if we are actually IN a custom profile, otherwise just unlock
            if (wasCustomProfile) {
              window.location.reload(); 
              return;
            }
          }
          setIsUnlocked(true);
          setTimeout(() => {
            onUnlock();
            setChecking(false);
          }, 600);
        } else {
          setChecking(false);
          setError(true);
          // Haptic-like vibration effect via state
          setTimeout(() => {
            setPin('');
            setError(false);
          }, 800);
        }
      };

      verifyAndUnlock();
    }
  }, [pin, storedPin, onUnlock, loginAsCustomProfile, checking, isUnlocked]);

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950 flex flex-col items-center justify-center p-6 overflow-hidden">
      {/* Background Ambience */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[20%] -left-[10%] w-[60%] h-[60%] bg-indigo-600/10 blur-[120px] rounded-full" />
        <div className="absolute -bottom-[20%] -right-[10%] w-[60%] h-[60%] bg-emerald-600/10 blur-[120px] rounded-full" />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm flex flex-col items-center z-10"
      >
        {/* Header Section */}
        <div className="mb-10 text-center">
          <div className="w-16 h-16 bg-slate-900 border border-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-2xl">
            {isUnlocked ? (
              <motion.div initial={{ scale: 0.5 }} animate={{ scale: 1 }}>
                <ShieldCheck className="text-emerald-500" size={32} />
              </motion.div>
            ) : checking ? (
              <RefreshCw className="text-indigo-400 animate-spin" size={32} />
            ) : (
              <Lock className={error ? "text-rose-500 animate-shake" : "text-indigo-500"} size={32} />
            )}
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight mb-2">Teacher Diagnostic Terminal</h1>
          {(email?.toLowerCase() === 'yangrui.1969@gmail.com' || auth.currentUser?.email?.toLowerCase() === 'yangrui.1969@gmail.com') && viewMode === 'email' && (
            <div className="mb-4 inline-block px-3 py-1 bg-amber-500/10 border border-amber-500/20 rounded-full">
              <span className="text-[10px] font-black text-amber-500 uppercase tracking-widest">Superuser Identified</span>
            </div>
          )}
          <p className="text-slate-400 text-sm font-medium">
            {viewMode === 'pin' ? 'Enter secure access PIN to proceed' : 'Sign in with your school email'}
          </p>
          {viewMode === 'pin' && (
            <p className="text-[10px] text-slate-500 font-mono mt-2 uppercase tracking-widest leading-relaxed">
              Use your personal or administrator 4-digit PIN to unlock
            </p>
          )}
        </div>

        {viewMode === 'pin' ? (
          <>
            {/* PIN Indicators */}
            <div className="flex gap-4 mb-12">
              {[0, 1, 2, 3].map((i) => (
                <motion.div
                  key={i}
                  animate={error ? { x: [0, -5, 5, -5, 5, 0] } : {}}
                  transition={{ duration: 0.4 }}
                  className={`w-4 h-4 rounded-full border-2 transition-all duration-300 ${
                    pin.length > i 
                      ? (isUnlocked ? 'bg-emerald-500 border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.5)]' : 'bg-indigo-500 border-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.5)]')
                      : 'border-slate-800 bg-slate-900'
                  }`}
                />
              ))}
            </div>

            {/* Numeric Keypad */}
            <div className="grid grid-cols-3 gap-4 w-full px-4">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                <button
                  key={num}
                  onClick={() => handleNumberClick(num.toString())}
                  disabled={pin.length >= 4 || isUnlocked}
                  className="h-16 rounded-2xl bg-slate-900/50 border border-slate-800 text-white text-xl font-bold hover:bg-slate-800 hover:border-slate-700 active:scale-95 transition-all shadow-sm flex items-center justify-center cursor-pointer"
                >
                  {num}
                </button>
              ))}
              <div className="flex items-center justify-center">
                {/* Space for layout */}
              </div>
              <button
                onClick={() => handleNumberClick('0')}
                disabled={pin.length >= 4 || isUnlocked}
                className="h-16 rounded-2xl bg-slate-900/50 border border-slate-800 text-white text-xl font-bold hover:bg-slate-800 hover:border-slate-700 active:scale-95 transition-all shadow-sm flex items-center justify-center cursor-pointer"
              >
                0
              </button>
              <button
                onClick={handleDelete}
                disabled={isUnlocked}
                className="h-16 rounded-2xl bg-slate-900/30 border border-transparent text-slate-400 hover:text-white hover:bg-slate-800 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
              >
                <Delete size={24} />
              </button>
            </div>

            {/* Quick Access School Account Sign-In */}
            <div className="w-full px-4 mt-6">
              <div className="relative py-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-800"></div>
                </div>
                <div className="relative flex justify-center text-[10px] uppercase font-black tracking-widest">
                  <span className="bg-slate-950 px-4 text-slate-600">OR QUICK ACCESS</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={authLoading || isUnlocked}
                className="w-full h-14 bg-white hover:bg-slate-100 text-slate-900 rounded-xl font-black uppercase tracking-widest shadow-lg transition-all flex items-center justify-center gap-3 cursor-pointer disabled:opacity-50"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path
                    fill="currentColor"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="currentColor"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-1 .67-2.28 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="currentColor"
                    d="M5.84 14.09c-.22-.67-.35-1.39-.35-2.09s.13-1.42.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                  />
                  <path
                    fill="currentColor"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>Sign In with GMail / School Account</span>
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={handleEmailLogin} className="w-full space-y-4 px-4">
            {/* Segmented Tab Selector for Sign In vs Register */}
            <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setEmailAction('signin');
                  setAuthError(null);
                  setAuthSuccess(null);
                }}
                className={`flex-1 py-2 text-xs font-black uppercase tracking-wider rounded-lg transition-all cursor-pointer ${
                  emailAction === 'signin'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmailAction('signup');
                  setAuthError(null);
                  setAuthSuccess(null);
                }}
                className={`flex-1 py-2 text-xs font-black uppercase tracking-wider rounded-lg transition-all cursor-pointer ${
                  emailAction === 'signup'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Register / New User
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                <input 
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. name@gmail.com"
                  required
                  className="w-full bg-slate-900/50 border border-slate-800 rounded-xl py-3.5 pl-12 pr-4 text-white placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 transition-all"
                />
              </div>
              <p className="text-[10px] text-slate-400 leading-relaxed ml-1">
                Personal Gmail accounts are fully supported. Perfect if school/DepEd emails have domain restriction policies.
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Password</label>
              <div className="relative">
                <Key className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                <input 
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full bg-slate-900/50 border border-slate-800 rounded-xl py-3.5 pl-12 pr-4 text-white placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 transition-all"
                />
              </div>
            </div>

            {authError && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-bold animate-shake">
                {authError}
              </div>
            )}

            {authSuccess && (
              <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold">
                {authSuccess}
              </div>
            )}

            <div className="flex justify-end px-1">
              <button
                type="button"
                onClick={handleForgotPassword}
                disabled={authLoading}
                className="text-[10px] font-black text-indigo-400 hover:text-indigo-300 uppercase tracking-widest transition-colors"
              >
                Forgot Password?
              </button>
            </div>

            <button
              type="submit"
              disabled={authLoading || isUnlocked}
              className="w-full h-14 bg-indigo-600 hover:bg-indigo-500 active:scale-[0.98] text-white rounded-xl font-black uppercase tracking-widest shadow-lg shadow-indigo-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {authLoading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <span>{emailAction === 'signup' ? 'Create Account & Sign In' : 'Sign In'}</span>
                  <ArrowRight size={18} />
                </>
              )}
            </button>

            {/* Google Login Option */}
            <div className="relative py-4">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-800"></div>
              </div>
              <div className="relative flex justify-center text-[10px] uppercase font-black tracking-widest">
                <span className="bg-slate-950 px-4 text-slate-600">OR</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={authLoading || isUnlocked}
              className="w-full h-14 bg-white hover:bg-slate-100 text-slate-900 rounded-xl font-black uppercase tracking-widest shadow-lg transition-all flex items-center justify-center gap-3 cursor-pointer disabled:opacity-50"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="currentColor"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-1 .67-2.28 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="currentColor"
                  d="M5.84 14.09c-.22-.67-.35-1.39-.35-2.09s.13-1.42.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                />
                <path
                  fill="currentColor"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>Sign In with GMail / School Account</span>
            </button>
          </form>
        )}

        <button
          onClick={() => setViewMode(viewMode === 'pin' ? 'email' : 'pin')}
          className="mt-8 text-indigo-400 hover:text-indigo-300 text-xs font-bold uppercase tracking-widest transition-colors cursor-pointer"
        >
          {viewMode === 'pin' ? 'Switch to Email Access' : 'Switch to PIN Access'}
        </button>

        {/* Footer info */}
        <p className="mt-12 text-[10px] uppercase tracking-[0.2em] font-black text-slate-600">
          Secure Environment • {new Date().getFullYear()}
        </p>
      </motion.div>

      {/* Unlocked Overlay Transition */}
      <AnimatePresence>
        {isUnlocked && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-indigo-600 z-[110] flex items-center justify-center"
          >
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="flex flex-col items-center gap-4 text-white"
            >
              <div className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center">
                <ShieldCheck size={48} />
              </div>
              <span className="text-xl font-black tracking-widest uppercase">Verified</span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }
        .animate-shake {
          animation: shake 0.2s ease-in-out 0s 2;
        }
      `}} />
    </div>
  );
}
