import { STORAGE_CONFIG } from './firebase';

// Simple mock for Firestore timestamps
export const serverTimestamp = () => Date.now();

// Mock for Firestore doc reference
export const doc = (db: any, collectionName: string, ...pathSegments: string[]) => {
  return {
    type: 'doc',
    collectionName,
    id: pathSegments.join('/'),
    path: `${collectionName}/${pathSegments.join('/')}`
  };
};

// Mock for Firestore collection reference
export const collection = (db: any, collectionName: string, ...pathSegments: string[]) => {
  const fullPath = pathSegments.length > 0 
    ? `${collectionName}/${pathSegments.join('/')}`
    : collectionName;
  return {
    type: 'collection',
    collectionName: fullPath
  };
};

// Mock for Firestore setDoc

const safeSetItem = (key: string, data: any) => {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e: any) {
    if (e.name === 'QuotaExceededError' || e.message.toLowerCase().includes('exceeded')) {
      console.warn('Storage quota exceeded for ' + key + '. Attempting global cleanup...');
      
      // 1. Try stripping current item's large fields first
      if (data && typeof data === 'object') {
        const cleaned = { ...data };
        let currentCleaned = false;
        if (cleaned.avatar) {
          delete cleaned.avatar;
          currentCleaned = true;
        }
        if (cleaned.photoURL) {
          delete cleaned.photoURL;
          currentCleaned = true;
        }
        if (cleaned.students && Array.isArray(cleaned.students)) {
          cleaned.students.forEach((s: any) => {
            if (s.avatar) delete s.avatar;
          });
          currentCleaned = true;
        }
        
        if (currentCleaned) {
          try {
            localStorage.setItem(key, JSON.stringify(cleaned));
            console.warn('Saved reduced version of ' + key);
            return;
          } catch (e2) {
            // Still failing, proceed to global cleanup
          }
        }
      }

      // 2. Global cleanup: Remove avatars from ALL cached objects
      try {
        const allKeys = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k?.startsWith('fs_')) allKeys.push(k);
        }

        allKeys.forEach(k => {
          try {
            const item = localStorage.getItem(k);
            if (!item) return;
            const parsed = JSON.parse(item);
            let changed = false;
            if (parsed.avatar) { delete parsed.avatar; changed = true; }
            if (parsed.photoURL) { delete parsed.photoURL; changed = true; }
            if (parsed.students && Array.isArray(parsed.students)) {
              parsed.students.forEach((s: any) => { if (s.avatar) { delete s.avatar; changed = true; } });
            }
            if (changed) localStorage.setItem(k, JSON.stringify(parsed));
          } catch (err) {}
        });

        // Try saving original data again after global cleanup
        localStorage.setItem(key, JSON.stringify(data));
        console.warn('Saved ' + key + ' after global storage cleanup.');
      } catch (e3) {
        console.error('CRITICAL: Storage quota completely full even after global cleanup for ' + key);
        
        // Final desperate attempt: save reduced version if original still fails
        if (data && typeof data === 'object') {
          const desperate = { ...data };
          if (desperate.avatar) delete desperate.avatar;
          if (desperate.students) desperate.students.forEach((s: any) => { if (s.avatar) delete s.avatar; });
          try {
            localStorage.setItem(key, JSON.stringify(desperate));
          } catch (e4) {}
        }
      }
    } else {
      throw e;
    }
  }
};

export const setDoc = async (docRef: any, data: any, options?: { merge?: boolean }) => {
  const key = `fs_${docRef.path}`;
  if (options?.merge) {
    const existing = localStorage.getItem(key);
    const existingData = existing ? JSON.parse(existing) : {};
    safeSetItem(key, { ...existingData, ...data });
  } else {
    safeSetItem(key, data);
  }
};

// Mock for Firestore getDoc
export const getDoc = async (docRef: any) => {
  const key = `fs_${docRef.path}`;
  const data = localStorage.getItem(key);
  return {
    exists: () => !!data,
    data: () => data ? JSON.parse(data) : null,
    id: docRef.id
  };
};

// Mock for Firestore updateDoc
export const updateDoc = async (docRef: any, data: any) => {
  const key = `fs_${docRef.path}`;
  const existing = localStorage.getItem(key);
  const existingData = existing ? JSON.parse(existing) : {};
  safeSetItem(key, { ...existingData, ...data });
};

// Mock for Firestore deleteDoc
export const deleteDoc = async (docRef: any) => {
  const key = `fs_${docRef.path}`;
  localStorage.removeItem(key);
};

// Mock for Firestore addDoc
export const addDoc = async (collectionRef: any, data: any) => {
  const id = Math.random().toString(36).substring(2, 15);
  const key = `fs_${collectionRef.collectionName}/${id}`;
  safeSetItem(key, data);
  return { id };
};

// Mock for Firestore query/where/getDocs
export const query = (collectionRef: any, ...constraints: any[]) => {
  return {
    type: 'query',
    collectionName: collectionRef.collectionName,
    constraints
  };
};

export const where = (field: string, op: string, value: any) => {
  return { field, op, value };
};

export const orderBy = (field: string, direction: 'asc' | 'desc' = 'asc') => {
  return { type: 'orderBy', field, direction };
};

export const limit = (n: number) => {
  return { type: 'limit', n };
};

export const getDocs = async (queryRef: any) => {
  const collectionName = queryRef.collectionName;
  const docs: any[] = [];
  
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(`fs_${collectionName}/`)) {
      const id = key.replace(`fs_${collectionName}/`, '');
      
      // Crucial fix: Do not match items in subcollections!
      // If the remaining id contains a slash, it belongs to a subcollection.
      if (id.includes('/')) {
        continue;
      }
      
      const data = JSON.parse(localStorage.getItem(key)!);
      
      // Basic filtering for 'where'
      let match = true;
      if (queryRef.constraints) {
        for (const c of queryRef.constraints) {
          if (c.op === '==') {
            if (data[c.field] !== c.value) match = false;
          }
          // Add more ops if needed
        }
      }
      
      if (match) {
        docs.push({
          id,
          data: () => data
        });
      }
    }
  }
  
  return {
    empty: docs.length === 0,
    docs
  };
};

// Mock for onSnapshot
export const onSnapshot = (ref: any, callback: (snapshot: any) => void) => {
  if (ref.type === 'query' || ref.type === 'collection') {
    getDocs(ref).then(callback);
  } else {
    getDoc(ref).then(callback);
  }
  return () => {};
};

// Mock for writeBatch
export const writeBatch = (db: any) => {
  const operations: (() => Promise<void>)[] = [];
  return {
    set: (docRef: any, data: any, options?: { merge?: boolean }) => {
      operations.push(() => setDoc(docRef, data, options));
    },
    update: (docRef: any, data: any) => {
      operations.push(() => updateDoc(docRef, data));
    },
    delete: (docRef: any) => {
      operations.push(() => deleteDoc(docRef));
    },
    commit: async () => {
      for (const op of operations) {
        await op();
      }
    }
  };
};
