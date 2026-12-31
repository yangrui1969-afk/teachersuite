import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getFirestore, 
  initializeFirestore, 
  persistentLocalCache, 
  setLogLevel,
  doc as fsDoc, 
  getDoc as fsGetDoc, 
  setDoc as fsSetDoc, 
  deleteDoc as fsDeleteDoc, 
  collection as fsCollection, 
  query as fsQuery, 
  where as fsWhere, 
  getDocs as fsGetDocs, 
  serverTimestamp as fsServerTimestamp, 
  onSnapshot as fsOnSnapshot, 
  addDoc as fsAddDoc, 
  orderBy as fsOrderBy, 
  limit as fsLimit, 
  updateDoc as fsUpdateDoc, 
  deleteField as fsDeleteField, 
  writeBatch as fsWriteBatch 
} from 'firebase/firestore';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import * as localFs from './localFirestore';

try {
  setLogLevel('error');
} catch (e) {
  // Ignore in environments where setLogLevel isn't available
}

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
googleProvider.addScope('https://www.googleapis.com/auth/drive.file');

let firestoreInstance: any;
try {
  firestoreInstance = initializeFirestore(app, {
    localCache: persistentLocalCache({})
  }, firebaseConfig.firestoreDatabaseId);
} catch {
  try {
    firestoreInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  } catch (e) {
    console.warn("Firestore initialization fallback:", e);
    firestoreInstance = getFirestore(app);
  }
}
export const db = firestoreInstance;

// Check if we previously detected a quota exceeded event
let wasQuotaExceeded = false;
try {
  wasQuotaExceeded = typeof localStorage !== 'undefined' && localStorage !== null && localStorage.getItem('tm_firestore_quota_exceeded') === 'true';
} catch (e) {
  console.warn("localStorage is not accessible:", e);
}

export const STORAGE_CONFIG = {
  // Can be 'firebase' or 'local', fallback dynamically if wasQuotaExceeded is true
  mode: (wasQuotaExceeded ? 'local' : 'firebase') as 'firebase' | 'local'
};

// Listeners for offline state change
const modeListeners = new Set<(mode: 'firebase' | 'local') => void>();

export function getStorageMode(): 'firebase' | 'local' {
  return STORAGE_CONFIG.mode;
}

export function setStorageMode(mode: 'firebase' | 'local') {
  if (STORAGE_CONFIG.mode !== mode) {
    STORAGE_CONFIG.mode = mode;
    try {
      if (typeof localStorage !== 'undefined' && localStorage !== null) {
        localStorage.setItem('tm_firestore_quota_exceeded', mode === 'local' ? 'true' : 'false');
      }
    } catch (e) {
      console.warn("Could not set item in localStorage:", e);
    }
    modeListeners.forEach(listener => listener(mode));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('storage_mode_changed'));
    }
  }
}

export function subscribeToStorageMode(listener: (mode: 'firebase' | 'local') => void) {
  modeListeners.add(listener);
  return () => {
    modeListeners.delete(listener);
  };
}

// Function to check if an error is a Firebase quota limit or connection unavailable error
export function isOfflineOrQuotaError(error: any): boolean {
  if (!error) return false;
  const errMsg = String(
    error.message || 
    error.reason || 
    error.code || 
    (error.stack && error.stack.toString()) || 
    error
  ).toLowerCase();
  
  return (
    error.code === 'resource-exhausted' ||
    error.code === 'unavailable' ||
    error.code === 'deadline-exceeded' ||
    error.code === 'failed-precondition' ||
    errMsg.includes('quota') || 
    errMsg.includes('resource-exhausted') || 
    errMsg.includes('resource_exhausted') ||
    errMsg.includes('quota exceeded') ||
    errMsg.includes('exhausted') ||
    errMsg.includes('limit exceeded') ||
    errMsg.includes('could not reach cloud firestore') ||
    errMsg.includes('could not reach') ||
    errMsg.includes('unavailable') ||
    errMsg.includes('connection failed') ||
    errMsg.includes('offline') ||
    errMsg.includes('network') ||
    errMsg.includes('the operation could not be completed')
  );
}

export function isQuotaError(error: any): boolean {
  return isOfflineOrQuotaError(error);
}

// Automatically fallback to local mode if an error is detected
export function triggerQuotaFallback(error: any) {
  if (isOfflineOrQuotaError(error)) {
    console.warn('Firestore offline/quota condition detected. Operating in resilient storage mode.');
    
    // Set the flag in local storage immediately
    try {
      if (typeof localStorage !== 'undefined' && localStorage !== null) {
        localStorage.setItem('tm_firestore_quota_exceeded', 'true');
      }
    } catch (e) {
      console.warn("Could not set quota exceeded flag in localStorage:", e);
    }
    
    // Update config mode
    STORAGE_CONFIG.mode = 'local';
    
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('storage_mode_changed'));
    }
  }
}

// Setup global error and unhandled rejection listeners to catch any untracked Firestore errors
if (typeof window !== 'undefined') {
  const handleGlobalError = (event: ErrorEvent) => {
    if (event.error && isOfflineOrQuotaError(event.error)) {
      triggerQuotaFallback(event.error);
    } else if (event.message && isOfflineOrQuotaError(event.message)) {
      triggerQuotaFallback(event.message);
    }
  };

  const handleGlobalRejection = (event: PromiseRejectionEvent) => {
    const reason = event.reason;
    if (reason && isOfflineOrQuotaError(reason)) {
      triggerQuotaFallback(reason);
    }
  };

  window.addEventListener('error', handleGlobalError);
  window.addEventListener('unhandledrejection', handleGlobalRejection);
}

// Proxied Firestore reference helpers
export const doc = (dbRef: any, collectionName: string, ...pathSegments: string[]) => {
  return STORAGE_CONFIG.mode === 'local' 
    ? localFs.doc(dbRef, collectionName, ...pathSegments) 
    : fsDoc(dbRef, collectionName, ...pathSegments);
};

export const collection = (dbRef: any, collectionName: string, ...pathSegments: string[]) => {
  return STORAGE_CONFIG.mode === 'local' 
    ? localFs.collection(dbRef, collectionName, ...pathSegments) 
    : fsCollection(dbRef, collectionName, ...pathSegments);
};

export const query = (collectionRef: any, ...constraints: any[]) => {
  return STORAGE_CONFIG.mode === 'local' 
    ? localFs.query(collectionRef, ...constraints) 
    : fsQuery(collectionRef, ...constraints);
};

export const where = (field: string, op: any, value: any) => {
  return STORAGE_CONFIG.mode === 'local' 
    ? localFs.where(field, op, value) 
    : fsWhere(field, op, value);
};

export const orderBy = (field: string, direction?: any) => {
  return STORAGE_CONFIG.mode === 'local' 
    ? localFs.orderBy(field, direction) 
    : fsOrderBy(field, direction);
};

export const limit = (n: number) => {
  return STORAGE_CONFIG.mode === 'local' 
    ? localFs.limit(n) 
    : fsLimit(n);
};

export const serverTimestamp = () => {
  return STORAGE_CONFIG.mode === 'local' 
    ? localFs.serverTimestamp() 
    : fsServerTimestamp();
};

export const deleteField = () => {
  return STORAGE_CONFIG.mode === 'local' 
    ? null 
    : fsDeleteField();
};

// Dynamic database CRUD proxies with automated cache-mirroring and error handling
export const getDoc = async (docRef: any) => {
  if (STORAGE_CONFIG.mode === 'local') {
    return localFs.getDoc(docRef);
  }
  try {
    const snap = await fsGetDoc(docRef);
    if (snap.exists()) {
      // Mirror to local storage cache in the background
      try {
        await localFs.setDoc(docRef, snap.data());
      } catch (cacheErr) {
        console.warn("Failed to cache doc locally:", cacheErr);
      }
    }
    return snap;
  } catch (error) {
    if (isQuotaError(error)) {
      triggerQuotaFallback(error);
      return localFs.getDoc(docRef);
    }
    handleFirestoreError(error, OperationType.GET, docRef.path || null);
  }
};

export const setDoc = async (docRef: any, data: any, options?: any) => {
  if (STORAGE_CONFIG.mode === 'local') {
    return localFs.setDoc(docRef, data, options);
  }
  try {
    await fsSetDoc(docRef, data, options);
    // Mirror to local storage cache as backup
    try {
      await localFs.setDoc(docRef, data, options);
    } catch (cacheErr) {
      console.warn("Failed to update cache doc locally:", cacheErr);
    }
  } catch (error) {
    if (isQuotaError(error)) {
      triggerQuotaFallback(error);
      return localFs.setDoc(docRef, data, options);
    }
    handleFirestoreError(error, OperationType.WRITE, docRef.path || null);
  }
};

export const updateDoc = async (docRef: any, data: any) => {
  if (STORAGE_CONFIG.mode === 'local') {
    return localFs.updateDoc(docRef, data);
  }
  try {
    await fsUpdateDoc(docRef, data);
    // Mirror to local storage cache as backup
    try {
      await localFs.updateDoc(docRef, data);
    } catch (cacheErr) {
      console.warn("Failed to update cache doc locally:", cacheErr);
    }
  } catch (error) {
    if (isQuotaError(error)) {
      triggerQuotaFallback(error);
      return localFs.updateDoc(docRef, data);
    }
    handleFirestoreError(error, OperationType.UPDATE, docRef.path || null);
  }
};

export const deleteDoc = async (docRef: any) => {
  if (STORAGE_CONFIG.mode === 'local') {
    return localFs.deleteDoc(docRef);
  }
  try {
    await fsDeleteDoc(docRef);
    // Mirror deletion to local storage cache
    try {
      await localFs.deleteDoc(docRef);
    } catch (cacheErr) {
      console.warn("Failed to delete cache doc locally:", cacheErr);
    }
  } catch (error) {
    if (isQuotaError(error)) {
      triggerQuotaFallback(error);
      return localFs.deleteDoc(docRef);
    }
    handleFirestoreError(error, OperationType.DELETE, docRef.path || null);
  }
};

export const addDoc = async (collectionRef: any, data: any) => {
  if (STORAGE_CONFIG.mode === 'local') {
    return localFs.addDoc(collectionRef, data);
  }
  try {
    const docRef = await fsAddDoc(collectionRef, data);
    // Mirror to local storage cache
    try {
      const mockRef = { path: `${collectionRef.path}/${docRef.id}`, id: docRef.id };
      await localFs.setDoc(mockRef, data);
    } catch (cacheErr) {
      console.warn("Failed to cache newly added doc locally:", cacheErr);
    }
    return docRef;
  } catch (error) {
    if (isQuotaError(error)) {
      triggerQuotaFallback(error);
      return localFs.addDoc(collectionRef, data);
    }
    handleFirestoreError(error, OperationType.WRITE, collectionRef.path || null);
  }
};

export const getDocs = async (queryRef: any) => {
  if (STORAGE_CONFIG.mode === 'local') {
    return localFs.getDocs(queryRef);
  }
  try {
    const snap = await fsGetDocs(queryRef);
    // Mirror retrieved docs to local storage cache
    try {
      for (const document of snap.docs) {
        const fullPath = document.ref.path;
        const segments = fullPath.split('/');
        const colPath = segments.slice(0, -1).join('/');
        const docId = segments[segments.length - 1];
        const mockRef = { path: fullPath, id: docId, collectionName: colPath };
        await localFs.setDoc(mockRef, document.data());
      }
    } catch (cacheErr) {
      console.warn("Failed to cache query docs locally:", cacheErr);
    }
    return snap;
  } catch (error) {
    if (isQuotaError(error)) {
      triggerQuotaFallback(error);
      return localFs.getDocs(queryRef);
    }
    handleFirestoreError(error, OperationType.GET, queryRef.path || null);
  }
};

export const onSnapshot = (
  ref: any,
  onNext: (snapshot: any) => void,
  onError?: (error: any) => void
) => {
  if (STORAGE_CONFIG.mode === 'local') {
    return localFs.onSnapshot(ref, onNext);
  }
  return fsOnSnapshot(ref, (snap: any) => {
    // Mirror to local cache in the background
    try {
      if (snap.docs) {
        // Query snapshot
        for (const document of snap.docs) {
          const fullPath = document.ref.path;
          const segments = fullPath.split('/');
          const colPath = segments.slice(0, -1).join('/');
          const docId = segments[segments.length - 1];
          const mockRef = { path: fullPath, id: docId, collectionName: colPath };
          localFs.setDoc(mockRef, document.data());
        }
      } else if (snap.exists && typeof snap.exists === 'function' && snap.exists()) {
        // Document snapshot
        const fullPath = snap.ref.path;
        const segments = fullPath.split('/');
        const colPath = segments.slice(0, -1).join('/');
        const docId = segments[segments.length - 1];
        const mockRef = { path: fullPath, id: docId, collectionName: colPath };
        localFs.setDoc(mockRef, snap.data());
      }
    } catch (cacheErr) {
      console.warn("Failed to cache snapshot docs locally:", cacheErr);
    }
    onNext(snap);
  }, (error) => {
    if (isQuotaError(error)) {
      triggerQuotaFallback(error);
      localFs.onSnapshot(ref, onNext);
    } else if (onError) {
      onError(error);
    } else {
      console.error("onSnapshot error:", error);
    }
  });
};

export const writeBatch = (databaseInstance: any) => {
  if (STORAGE_CONFIG.mode === 'local') {
    return localFs.writeBatch(databaseInstance);
  }
  const realBatch = fsWriteBatch(databaseInstance);
  const operations: (() => void)[] = [];
  
  return {
    set: (docRef: any, data: any, options?: any) => {
      operations.push(() => localFs.setDoc(docRef, data, options));
      if (STORAGE_CONFIG.mode === 'firebase') {
        realBatch.set(docRef, data, options);
      }
    },
    update: (docRef: any, data: any) => {
      operations.push(() => localFs.updateDoc(docRef, data));
      if (STORAGE_CONFIG.mode === 'firebase') {
        realBatch.update(docRef, data);
      }
    },
    delete: (docRef: any) => {
      operations.push(() => localFs.deleteDoc(docRef));
      if (STORAGE_CONFIG.mode === 'firebase') {
        realBatch.delete(docRef);
      }
    },
    commit: async () => {
      if (STORAGE_CONFIG.mode === 'local') {
        for (const op of operations) {
          await op();
        }
        return;
      }
      try {
        await realBatch.commit();
        // Parallel mirror to local cache
        for (const op of operations) {
          await op();
        }
      } catch (error) {
        if (isQuotaError(error)) {
          triggerQuotaFallback(error);
          for (const op of operations) {
            await op();
          }
          return;
        }
        throw error;
      }
    }
  };
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified || null,
      isAnonymous: auth.currentUser?.isAnonymous || null,
      tenantId: auth.currentUser?.tenantId || null,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
