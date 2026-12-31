import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  User,
  signOut
} from "firebase/auth";
import { auth } from "../lib/firebase";

// Use Google Auth Provider
const provider = new GoogleAuthProvider();
provider.addScope("https://www.googleapis.com/auth/drive.file");
provider.addScope("https://www.googleapis.com/auth/presentations");
provider.setCustomParameters({ prompt: 'select_account' });

// In-memory cache for OAuth access token
let cachedAccessToken: string | null = null;
let isSigningIn = false;

// Initialize auth listener
export const initDriveAuth = (
  onAuthSuccess: (user: User, token: string) => void,
  onAuthFailure: () => void
) => {
  return onAuthStateChanged(auth, async (user) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        // Token was lost or cleared (e.g. page refresh)
        onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure();
    }
  });
};

// Sign in via Google popup and extract the Drive API tokens
export const signInWithGoogleDrive = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error("Failed to retrieve Google Drive OAuth access token.");
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error) {
    console.error("Firebase Sign-In Error:", error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

// Clear cached credentials and sign out
export const signOutFromGoogle = async () => {
  try {
    await signOut(auth);
    cachedAccessToken = null;
  } catch (err) {
    console.error("Sign-Out Error:", err);
    throw err;
  }
};

// Retrieve in-memory cached token
export const getCachedToken = () => cachedAccessToken;

// Interacting with Google Drive API (v3)

export interface DriveBackupFile {
  id: string;
  name: string;
  modifiedTime: string;
}

const BACKUP_FILENAME = "testmetrics_database_backup.json";

/**
 * Lists backups in Google Drive with name matching our backup identifier.
 */
export const listBackupsInDrive = async (token: string): Promise<DriveBackupFile[]> => {
  const q = encodeURIComponent(`name = '${BACKUP_FILENAME}' and trashed = false`);
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&spaces=drive`;
  
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Failed to list backups: ${errText}`);
  }

  const data = await response.json();
  return data.files || [];
};

/**
 * Fetches the backup payload by file ID.
 */
export const downloadBackupFromDrive = async (token: string, fileId: string): Promise<any> => {
  const url = `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`;
  
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Failed to download backup data: ${errText}`);
  }

  return await response.json();
};

/**
 * Saves or updates a JSON backup file in Google Drive.
 */
export const uploadBackupToDrive = async (token: string, backupData: any): Promise<DriveBackupFile> => {
  // 1. Search for existing backup files
  const existingFiles = await listBackupsInDrive(token);
  const existing = existingFiles[0];

  if (existing) {
    // 2. Overwrite the existing file contents
    const updateUrl = `https://www.googleapis.com/upload/drive/v3/files/${existing.id}?uploadType=media`;
    const response = await fetch(updateUrl, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(backupData, null, 2)
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Failed to update Drive backup: ${errText}`);
    }

    const updatedMeta = await response.json();
    return {
      id: existing.id,
      name: BACKUP_FILENAME,
      modifiedTime: updatedMeta.modifiedTime || new Date().toISOString()
    };
  } else {
    // 3. Create a brand new file
    // Step A: Create metadata details
    const createMetaUrl = "https://www.googleapis.com/drive/v3/files";
    const metaResponse = await fetch(createMetaUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        name: BACKUP_FILENAME,
        mimeType: "application/json"
      })
    });

    if (!metaResponse.ok) {
      const errText = await metaResponse.text();
      throw new Error(`Failed to initialize Google Drive file metadata: ${errText}`);
    }

    const fileMeta = await metaResponse.json();
    const newId = fileMeta.id;

    // Step B: Stream the JSON file body in
    const uploadMediaUrl = `https://www.googleapis.com/upload/drive/v3/files/${newId}?uploadType=media`;
    const uploadResponse = await fetch(uploadMediaUrl, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(backupData, null, 2)
    });

    if (!uploadResponse.ok) {
      const errText = await uploadResponse.text();
      // Clean up the partial/empty file metadata if upload failed
      try {
        await fetch(`https://www.googleapis.com/drive/v3/files/${newId}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` }
        });
      } catch (e) {
        console.error("Cleanup failed", e);
      }
      throw new Error(`Failed to upload Google Drive file contents: ${errText}`);
    }

    return {
      id: newId,
      name: BACKUP_FILENAME,
      modifiedTime: new Date().toISOString()
    };
  }
};

/**
 * Saves or updates an arbitrary raw file (Blob or text string) in Google Drive under the drive.file scope.
 */
export const uploadRawFileToDrive = async (
  token: string,
  filename: string,
  mimeType: string,
  fileData: Blob | string
): Promise<DriveBackupFile> => {
  // 1. Search for existing file with that name
  const q = encodeURIComponent(`name = '${filename}' and trashed = false`);
  const listUrl = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&spaces=drive`;
  
  const listResponse = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!listResponse.ok) {
    const errText = await listResponse.text();
    throw new Error(`Failed to query Google Drive files: ${errText}`);
  }
  const listData = await listResponse.json();
  const existing = listData.files?.[0];

  if (existing) {
    // 2. Overwrite file
    const updateUrl = `https://www.googleapis.com/upload/drive/v3/files/${existing.id}?uploadType=media`;
    const response = await fetch(updateUrl, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": mimeType
      },
      body: fileData
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Failed to update '${filename}': ${errText}`);
    }

    const updatedMeta = await response.json();
    return {
      id: existing.id,
      name: filename,
      modifiedTime: updatedMeta.modifiedTime || new Date().toISOString()
    };
  } else {
    // 3. Create a brand new file metadata
    const createMetaUrl = "https://www.googleapis.com/drive/v3/files";
    const metaResponse = await fetch(createMetaUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        name: filename,
        mimeType: mimeType
      })
    });

    if (!metaResponse.ok) {
      const errText = await metaResponse.text();
      throw new Error(`Failed to create metadata for '${filename}': ${errText}`);
    }

    const fileMeta = await metaResponse.json();
    const newId = fileMeta.id;

    // Stream package body
    const uploadMediaUrl = `https://www.googleapis.com/upload/drive/v3/files/${newId}?uploadType=media`;
    const uploadResponse = await fetch(uploadMediaUrl, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": mimeType
      },
      body: fileData
    });

    if (!uploadResponse.ok) {
      const errText = await uploadResponse.text();
      try {
        await fetch(`https://www.googleapis.com/drive/v3/files/${newId}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` }
        });
      } catch (e) {
        console.error("Cleanup failed", e);
      }
      throw new Error(`Failed to upload media contents for '${filename}': ${errText}`);
    }

    return {
      id: newId,
      name: filename,
      modifiedTime: new Date().toISOString()
    };
  }
};

