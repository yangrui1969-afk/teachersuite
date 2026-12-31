import React, { useState, useEffect, useRef } from 'react';
import { 
  collection, 
  getDocs, 
  doc, 
  updateDoc,
  setDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  serverTimestamp,
  onSnapshot,
  db,
  handleFirestoreError,
  OperationType,
  STORAGE_CONFIG
} from '../lib/firebase';
import { safeStorage } from '../utils/storage';
import { requestCameraStream } from '../utils/cameraPermissions';
import { UserProfile, Role, SchoolYearConfig } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { 
  Users, 
  ShieldCheck, 
  User as UserIcon, 
  Search,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  UserPlus,
  Info,
  X,
  Trash2,
  Lock,
  Terminal,
  Activity,
  Save,
  Edit2,
  Maximize2,
  Minimize2,
  Camera,
  CalendarDays,
  ArrowUpDown,
  SortAsc,
  SortDesc,
  Upload,
  Image as ImageIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { getTrackerInfo, getTermDetails } from '../utils/dateUtils';

interface UserManagementProps {
  schoolYearConfigs?: SchoolYearConfig[];
  onUpdateSchoolYearConfigs?: (configs: SchoolYearConfig[]) => void;
}


export default function UserManagement({ schoolYearConfigs = [], onUpdateSchoolYearConfigs }: UserManagementProps) {
  const { isAdmin, user, profile } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Terminal Access States
  const [terminalPin, setTerminalPin] = useState('1234');
  const [activeTab, setActiveTab] = useState<'personnel' | 'profile'>('personnel');
  const [sortMode, setSortMode] = useState<'name-asc' | 'name-desc' | 'level-asc'>('name-asc');
  const [schoolProfile, setSchoolProfile] = useState({
    schoolName: '',
    schoolId: '',
    schoolAddress: '',
    district: '',
    division: '',
    region: '',
    schoolHeadName: '',
    schoolTypes: [] as string[],
    schoolLogo: '',
    depedLogo: '',
    officialDocLogo: '',
    sslgLogo: '',
    lsslgLogo: ''
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [requireTerminalPin, setRequireTerminalPin] = useState(true);
  const [updatingTerminalConfig, setUpdatingTerminalConfig] = useState(false);
  const [savingUserPinId, setSavingUserPinId] = useState<string | null>(null);
  const [draftPins, setDraftPins] = useState<Record<string, string>>({});
  const [savingUserRoleId, setSavingUserRoleId] = useState<string | null>(null);
  const [draftRoles, setDraftRoles] = useState<Record<string, Role>>({});

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>, key: 'schoolLogo' | 'depedLogo' | 'officialDocLogo' | 'sslgLogo' | 'lsslgLogo') => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    if (file.size > 1024 * 512) { // 512KB limit
      setStatusMessage({ type: 'error', text: 'Logo size must be less than 512KB.' });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      setSchoolProfile(prev => ({ 
        ...prev, 
        [key]: base64,
        ...(key === 'sslgLogo' || key === 'lsslgLogo' ? { sslgLogo: base64, lsslgLogo: base64 } : {})
      }));
    };
    reader.readAsDataURL(file);
  };

  // Custom prompt/confirm modal states to prevent iframe blockages
  const [showPinModal, setShowPinModal] = useState(false);
  const [tempPinInput, setTempPinInput] = useState('');
  const [userToDelete, setUserToDelete] = useState<UserProfile | null>(null);

  // Edit Personnel State
  const [userToEdit, setUserToEdit] = useState<UserProfile | null>(null);
  const [editForm, setEditForm] = useState({
    displayName: '',
    email: '',
    role: 'teacher' as Role,
    pin: '',
    photoURL: '',
    personnelType: 'teaching' as 'teaching' | 'ntp',
    teachingCategory: 'subject_teacher' as 'adviser' | 'co-adviser' | 'subject_teacher',
    ntpCategory: 'office_staff' as 'office_staff' | 'administrator',
    schoolEmail: '',
    deployedLevels: [] as ('Kinder' | 'Elementary' | 'JHS' | 'SHS')[],
    employeeNumber: '',
    facultyId: '',
    gsisBpNumber: '',
    philhealthNumber: '',
    pagibigNumber: '',
    sssNumber: '',
    landlineNumber: '',
    cellphoneNumber: '',
    emergencyContactPerson: '',
    emergencyContactNumber: '',
    isLeadDesignerJHS: false,
    isLeadDesignerSHS: false
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Add Personnel State
  const [newPersonnel, setNewPersonnel] = useState({
    email: '',
    displayName: '',
    role: 'teacher' as Role,
    pin: '',
    photoURL: '',
    personnelType: 'teaching' as 'teaching' | 'ntp',
    teachingCategory: 'subject_teacher' as 'adviser' | 'co-adviser' | 'subject_teacher',
    ntpCategory: 'office_staff' as 'office_staff' | 'administrator',
    schoolEmail: '',
    deployedLevels: [] as ('Kinder' | 'Elementary' | 'JHS' | 'SHS')[],
    employeeNumber: '',
    facultyId: '',
    gsisBpNumber: '',
    philhealthNumber: '',
    pagibigNumber: '',
    sssNumber: '',
    landlineNumber: '',
    cellphoneNumber: '',
    emergencyContactPerson: '',
    emergencyContactNumber: '',
    isLeadDesignerJHS: false,
    isLeadDesignerSHS: false
  });
  const [adding, setAdding] = useState(false);

  // Terminal Entry PIN logs state
  const [pinLogs, setPinLogs] = useState<any[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(true);

  // Full View State for Personnel List
  const [isFullView, setIsFullView] = useState(false);

  // Personnel Detail Modal
  const [selectedPersonnelDetail, setSelectedPersonnelDetail] = useState<UserProfile | null>(null);

  // Camera State
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraMode, setCameraMode] = useState<'add' | 'edit'>('add');
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  const fetchUsers = async () => {
    // Keep as a fallback but the real-time listener will handle updates automatically
    setLoading(true);
    try {
      const q = query(collection(db, 'users'), orderBy('email'));
      const snapshot = await getDocs(q);
      const userList = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          ...data,
          uid: data.uid || doc.id
        };
      }) as UserProfile[];
      setUsers(userList);
    } catch (error) {
      console.error('Error fetching users:', error);
      setStatusMessage({ type: 'error', text: 'Failed to load school personnel list.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    
    setLoading(true);
    const q = query(collection(db, 'users'), orderBy('email'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const userList = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          ...data,
          uid: data.uid || doc.id
        };
      }) as UserProfile[];
      setUsers(userList);
      setLoading(false);
    }, (error) => {
      console.error('Error listening to users:', error);
      setStatusMessage({ type: 'error', text: 'Failed to subscribe to school personnel updates.' });
      setLoading(false);
    });

    return () => unsubscribe();
  }, [isAdmin]);

  const handleUpdateRole = async (userId: string, newRole: Role) => {
    setSavingUserRoleId(userId);
    try {
      await updateDoc(doc(db, 'users', userId), {
        role: newRole,
        updatedAt: serverTimestamp()
      });
      
      setUsers(prev => prev.map(u => u.uid === userId ? { ...u, role: newRole } : u));
      setStatusMessage({ type: 'success', text: `Role updated to ${newRole} successfully.` });
      setDraftRoles(prev => {
        const copy = { ...prev };
        delete copy[userId];
        return copy;
      });
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (error) {
      console.error('Error updating role:', error);
      setStatusMessage({ type: 'error', text: 'Failed to update personnel role.' });
      handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
    } finally {
      setSavingUserRoleId(null);
    }
  };

  const handleUpdateUserPin = async (userId: string, newPin: string) => {
    // If PIN is provided, it must be 4 digits
    if (newPin && !/^\d{4}$/.test(newPin)) {
      setStatusMessage({ type: 'error', text: 'Terminal PIN must be exactly 4 digits.' });
      setTimeout(() => setStatusMessage(null), 4000);
      return;
    }

    const targetUser = users.find(u => u.uid === userId);
    if (targetUser && targetUser.pin === newPin) {
      setStatusMessage({ type: 'success', text: 'PIN is already up to date.' });
      setTimeout(() => setStatusMessage(null), 3000);
      
      // Clear draft since it matches current
      setDraftPins(prev => {
        const next = { ...prev };
        delete next[userId];
        return next;
      });
      return;
    }

    setSavingUserPinId(userId);
    try {
      await updateDoc(doc(db, 'users', userId), {
        pin: newPin || null,
        updatedAt: serverTimestamp()
      });
      
      // Local state update
      setUsers(prev => prev.map(u => u.uid === userId ? { ...u, pin: newPin } : u));
      
      // Clear draft for this user
      setDraftPins(prev => {
        const next = { ...prev };
        delete next[userId];
        return next;
      });
      
      setStatusMessage({ type: 'success', text: `Terminal passcode for "${targetUser?.displayName || 'user'}" updated successfully.` });
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (error) {
      console.error('Error updating PIN:', error);
      setStatusMessage({ type: 'error', text: 'Failed to update personnel PIN.' });
      handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
    } finally {
      setSavingUserPinId(null);
    }
  };

  
  useEffect(() => {
    if (!isAdmin) return;
    
    // Listen to global terminal config from firestore settings/terminal
    const unsubscribe = onSnapshot(doc(db, 'settings', 'terminal'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.pin !== undefined) {
          setTerminalPin(data.pin);
        }
        if (data.requirePin !== undefined) {
          setRequireTerminalPin(data.requirePin);
        }
      }
    }, (err) => {
      console.warn("Could not read terminal settings in UserManagement:", err);
    });
    
    return () => unsubscribe();
  }, [isAdmin]);

  // Subscribe to Terminal PIN Access Logs in real-time
  useEffect(() => {
    if (!isAdmin) return;
    const profileRef = doc(db, 'settings', 'school_profile');
    const unsubscribe = onSnapshot(profileRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setSchoolProfile(prev => ({ ...prev, ...data }));
        safeStorage.setItem('tm_school_profile', JSON.stringify(data));
        
        // Sync global school year configs to the app state if they exist
        if (data.schoolYearConfigs && Array.isArray(data.schoolYearConfigs)) {
          onUpdateSchoolYearConfigs?.(data.schoolYearConfigs);
        }
      }
    }, (err) => {
      console.warn("Could not read school profile:", err);
    });
    return () => unsubscribe();
  }, [isAdmin]);

  const handleSaveSchoolProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await setDoc(doc(db, 'settings', 'school_profile'), {
        ...schoolProfile,
        updatedAt: serverTimestamp()
      }, { merge: true });
      safeStorage.setItem('tm_school_profile', JSON.stringify(schoolProfile));
      setStatusMessage({ type: 'success', text: 'Global school profile updated successfully.' });
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (error) {
      console.error('Error updating school profile:', error);
      setStatusMessage({ type: 'error', text: 'Failed to update global school profile in cloud database.' });
    } finally {
      setSavingProfile(false);
    }
  };

  // Subscribe to Terminal PIN Access Logs in real-time
  useEffect(() => {
    if (!isAdmin) return;
    
    // Query last 20 logs, ordered by timestamp desc
    const logsQuery = query(
      collection(db, 'terminal_pin_logs'),
      orderBy('timestamp', 'desc'),
      limit(20)
    );
    
    const unsubscribe = onSnapshot(logsQuery, (snapshot) => {
      const logsList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setPinLogs(logsList);
      setLoadingLogs(false);
    }, (err) => {
      console.error("Failed to load terminal PIN logs:", err);
      setLoadingLogs(false);
      handleFirestoreError(err, OperationType.GET, 'terminal_pin_logs');
    });
    
    return () => unsubscribe();
  }, [isAdmin]);

  const formatLogDate = (log: any) => {
    if (log.timestamp && typeof log.timestamp.toDate === 'function') {
      const d = log.timestamp.toDate();
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' ' + d.toLocaleDateString();
    }
    if (log.attemptedAt) {
      const d = new Date(log.attemptedAt);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' ' + d.toLocaleDateString();
    }
    return 'Just now';
  };

  const handleUpdateTerminalPin = async (newPin: string) => {
    if (newPin.length !== 4 || isNaN(Number(newPin))) {
      setStatusMessage({ type: 'error', text: 'Terminal PIN must be a 4-digit number.' });
      return;
    }

    setUpdatingTerminalConfig(true);
    try {
      await setDoc(doc(db, 'settings', 'terminal'), {
        pin: newPin,
        updatedAt: serverTimestamp()
      }, { merge: true });
      safeStorage.setItem("tm_app_pin", newPin);
      setTerminalPin(newPin);
      setStatusMessage({ type: 'success', text: 'Terminal Access PIN updated successfully.' });
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (error) {
      console.error('Error updating terminal PIN:', error);
      setStatusMessage({ type: 'error', text: 'Failed to update Terminal Access PIN in cloud database.' });
    } finally {
      setUpdatingTerminalConfig(false);
    }
  };

  const handleToggleRequireTerminalPin = async () => {
    const newVal = !requireTerminalPin;
    setUpdatingTerminalConfig(true);
    try {
      await setDoc(doc(db, 'settings', 'terminal'), {
        requirePin: newVal,
        updatedAt: serverTimestamp()
      }, { merge: true });
      safeStorage.setItem("tm_require_pin", String(newVal));
      setRequireTerminalPin(newVal);
      setStatusMessage({ type: 'success', text: `Terminal PIN lock ${newVal ? 'enabled' : 'disabled'}.` });
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (error) {
      console.error('Error toggling terminal PIN requirement:', error);
      setStatusMessage({ type: 'error', text: 'Failed to update Terminal lock requirement.' });
    } finally {
      setUpdatingTerminalConfig(false);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>, isEdit: boolean) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setStatusMessage({ type: 'error', text: 'Image file too large. Max 2MB allowed.' });
      setTimeout(() => setStatusMessage(null), 4000);
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      if (isEdit && userToEdit) {
        setEditForm(prev => ({ ...prev, photoURL: reader.result as string }));
      } else {
        setNewPersonnel(prev => ({ ...prev, photoURL: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const startCamera = async (mode: 'add' | 'edit') => {
    try {
      const mediaStream = await requestCameraStream('user');
      setStream(mediaStream);
      setCameraMode(mode);
      setIsCameraActive(true);
    } catch (err: any) {
      console.error('Error accessing camera:', err);
      const isDenied = err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError';
      setStatusMessage({ 
        type: 'error', 
        text: isDenied 
          ? 'Camera permission was denied. Please allow camera access in your browser address bar.' 
          : 'Failed to access camera. Please check device connection and permissions.' 
      });
      setTimeout(() => setStatusMessage(null), 5000);
    }
  };

  useEffect(() => {
    if (isCameraActive && videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [isCameraActive, stream]);

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      if (context) {
        // Set canvas dimensions to match video
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        const photoDataUrl = canvas.toDataURL('image/jpeg', 0.8);
        
        if (cameraMode === 'edit') {
          setEditForm(prev => ({ ...prev, photoURL: photoDataUrl }));
        } else {
          setNewPersonnel(prev => ({ ...prev, photoURL: photoDataUrl }));
        }
        
        stopCamera();
      }
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setIsCameraActive(false);
  };

  const handleAddPersonnel = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log('handleAddPersonnel triggered');
    if (!newPersonnel.displayName) {
      setStatusMessage({ type: 'error', text: 'Please fill in all required fields (Name is required).' });
      return;
    }

    setAdding(true);
    console.log('Adding personnel:', newPersonnel);
    try {
      if (newPersonnel.email && newPersonnel.email.trim()) {
        const existingUser = users.find(u => u.email && u.email.toLowerCase() === newPersonnel.email.trim().toLowerCase());
        if (existingUser) {
          setStatusMessage({ type: 'error', text: 'User with this email already exists in the registry.' });
          setAdding(false);
          return;
        }
      }

      // Create a temporary ID
      const tempId = `temp_${Date.now()}`;
      const userRef = doc(db, 'users', tempId);
      
      // Determine the user role based on the selected personnel categorization
      let assignedRole: Role = 'teacher';
      if (newPersonnel.personnelType === 'ntp') {
        if (newPersonnel.ntpCategory === 'administrator') {
          assignedRole = 'admin';
        } else {
          assignedRole = 'staff';
        }
      } else {
        assignedRole = 'teacher';
      }

      const personnelEmail = newPersonnel.email ? newPersonnel.email.trim().toLowerCase() : '';
      const personnelSchoolEmail = newPersonnel.schoolEmail ? newPersonnel.schoolEmail.trim().toLowerCase() : personnelEmail;

      const personnelData = {
        uid: tempId,
        email: personnelEmail,
        displayName: newPersonnel.displayName,
        role: assignedRole,
        pin: newPersonnel.pin || null,
        photoURL: newPersonnel.photoURL || null,
        createdAt: serverTimestamp(),
        isPreRegistered: true,
        personnelType: newPersonnel.personnelType,
        teachingCategory: newPersonnel.personnelType === 'teaching' ? newPersonnel.teachingCategory : null,
        ntpCategory: newPersonnel.personnelType === 'ntp' ? newPersonnel.ntpCategory : null,
        schoolEmail: personnelSchoolEmail,
        isActive: !!personnelSchoolEmail,
        deployedLevels: newPersonnel.personnelType === 'teaching' ? newPersonnel.deployedLevels : [],
        employeeNumber: newPersonnel.employeeNumber || null,
        facultyId: newPersonnel.facultyId || null,
        gsisBpNumber: newPersonnel.gsisBpNumber || null,
        philhealthNumber: newPersonnel.philhealthNumber || null,
        pagibigNumber: newPersonnel.pagibigNumber || null,
        sssNumber: newPersonnel.sssNumber || null,
        landlineNumber: newPersonnel.landlineNumber || null,
        cellphoneNumber: newPersonnel.cellphoneNumber || null,
        emergencyContactPerson: newPersonnel.emergencyContactPerson || null,
        emergencyContactNumber: newPersonnel.emergencyContactNumber || null,
        isLeadDesignerJHS: newPersonnel.isLeadDesignerJHS || false,
        isLeadDesignerSHS: newPersonnel.isLeadDesignerSHS || false
      };

      console.log('Attempting setDoc:', personnelData);
      await setDoc(userRef, personnelData);
      console.log('setDoc successful');
      
      setStatusMessage({ type: 'success', text: `${newPersonnel.displayName} added to school registry.` });
      setShowAddModal(false);
      setNewPersonnel({
        email: '',
        displayName: '',
        role: 'teacher',
        pin: '',
        photoURL: '',
        personnelType: 'teaching',
        teachingCategory: 'subject_teacher',
        ntpCategory: 'office_staff',
        schoolEmail: '',
        deployedLevels: [],
        employeeNumber: '',
    facultyId: '',
        gsisBpNumber: '',
        philhealthNumber: '',
        pagibigNumber: '',
        sssNumber: '',
        landlineNumber: '',
        cellphoneNumber: '',
        emergencyContactPerson: '',
        emergencyContactNumber: '',
        isLeadDesignerJHS: false,
        isLeadDesignerSHS: false
      });
      fetchUsers();
    } catch (error) {
      console.error('Error adding personnel:', error);
      setStatusMessage({ type: 'error', text: `Failed to add personnel to registry: ${error instanceof Error ? error.message : 'Unknown error'}` });
    } finally {
      setAdding(false);
    }
  };

  const handleDeletePersonnel = async (uid: string, displayName: string) => {
    // Find the user object we are attempting to delete to inspect their email
    const userToDelObj = users.find(u => u.uid === uid);
    const targetEmail = userToDelObj?.email?.toLowerCase() || '';

    // Safeguard 1: Prevent self-deletion of currently active/logged-in account (both from Auth and active Profile)
    const isSelfByProfile = profile && (uid === profile.uid || (targetEmail && targetEmail === profile.email?.toLowerCase()));
    const isSelfByAuth = user && (uid === user.uid || (targetEmail && targetEmail === user.email?.toLowerCase()));

    if (isSelfByProfile || isSelfByAuth) {
      setStatusMessage({ 
        type: 'error', 
        text: 'Security block: You cannot delete your own active administrative account.' 
      });
      setTimeout(() => setStatusMessage(null), 5000);
      return;
    }

    // Safeguard 2: Prevent deletion of primary Superuser admin account
    if (targetEmail === 'yangrui.1969@gmail.com') {
      setStatusMessage({ 
        type: 'error', 
        text: 'Security block: The primary system administrator account cannot be deleted.' 
      });
      setTimeout(() => setStatusMessage(null), 5000);
      return;
    }

    try {
      await deleteDoc(doc(db, 'users', uid));
      setStatusMessage({ type: 'success', text: `Personnel registry for "${displayName}" has been successfully deleted.` });
      setTimeout(() => setStatusMessage(null), 4000);
      fetchUsers();
    } catch (error) {
      console.error('Error deleting personnel:', error);
      setStatusMessage({ type: 'error', text: 'Failed to remove personnel. Please check database connectivity.' });
      setTimeout(() => setStatusMessage(null), 4000);
    }
  };

  const handleUpdatePersonnel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userToEdit) return;
    if (!editForm.displayName) {
      setStatusMessage({ type: 'error', text: 'Name is a required field.' });
      return;
    }

    const targetEmail = editForm.email ? editForm.email.trim().toLowerCase() : '';

    if (targetEmail) {
      const duplicateEmailUser = users.find(u => u.uid !== userToEdit.uid && u.email && u.email.toLowerCase() === targetEmail);
      if (duplicateEmailUser) {
        setStatusMessage({ type: 'error', text: 'Another user already has this email address.' });
        return;
      }
    }

    // Safeguard: Primary admin must remain system_admin
    if (userToEdit.email?.toLowerCase() === 'yangrui.1969@gmail.com' && editForm.role !== 'system_admin') {
      setStatusMessage({ type: 'error', text: 'Security block: The primary administrator role must remain System Admin.' });
      setTimeout(() => setStatusMessage(null), 5000);
      return;
    }

    // Safeguard: Cannot demote yourself if you are the current admin
    if (user && userToEdit.uid === user.uid && editForm.role !== 'system_admin' && editForm.role !== 'admin') {
      setStatusMessage({ type: 'error', text: 'Security block: You cannot demote your own active administrative account.' });
      setTimeout(() => setStatusMessage(null), 5000);
      return;
    }

    setSavingEdit(true);
    try {
      const userRef = doc(db, 'users', userToEdit.uid);
      
      // Determine the user role based on the selected personnel categorization
      let assignedRole = editForm.role;
      if (userToEdit.email?.toLowerCase() !== 'yangrui.1969@gmail.com') {
        if (editForm.personnelType === 'ntp') {
          if (editForm.ntpCategory === 'administrator') {
            assignedRole = 'admin';
          } else {
            assignedRole = 'staff';
          }
        } else {
          assignedRole = 'teacher';
        }
      }

      const schoolEmailVal = editForm.schoolEmail ? editForm.schoolEmail.trim().toLowerCase() : targetEmail;

      await setDoc(userRef, {
        displayName: editForm.displayName,
        email: targetEmail,
        role: assignedRole,
        pin: editForm.pin || null,
        photoURL: editForm.photoURL || null,
        personnelType: editForm.personnelType,
        teachingCategory: editForm.personnelType === 'teaching' ? editForm.teachingCategory : null,
        ntpCategory: editForm.personnelType === 'ntp' ? editForm.ntpCategory : null,
        schoolEmail: schoolEmailVal,
        isActive: !!schoolEmailVal,
        deployedLevels: editForm.personnelType === 'teaching' ? editForm.deployedLevels : [],
        employeeNumber: editForm.employeeNumber || null,
        facultyId: editForm.facultyId || null,
        gsisBpNumber: editForm.gsisBpNumber || null,
        philhealthNumber: editForm.philhealthNumber || null,
        pagibigNumber: editForm.pagibigNumber || null,
        sssNumber: editForm.sssNumber || null,
        landlineNumber: editForm.landlineNumber || null,
        cellphoneNumber: editForm.cellphoneNumber || null,
        emergencyContactPerson: editForm.emergencyContactPerson || null,
        emergencyContactNumber: editForm.emergencyContactNumber || null,
        isLeadDesignerJHS: editForm.isLeadDesignerJHS || false,
        isLeadDesignerSHS: editForm.isLeadDesignerSHS || false,
        updatedAt: serverTimestamp()
      }, { merge: true });

      setStatusMessage({ type: 'success', text: `Personnel info for "${editForm.displayName}" updated successfully.` });
      setUserToEdit(null);
      setTimeout(() => setStatusMessage(null), 3000);
      fetchUsers();
    } catch (error) {
      console.error('Error updating personnel:', error);
      setStatusMessage({ type: 'error', text: 'Failed to update personnel profile.' });
      setTimeout(() => setStatusMessage(null), 4000);
    } finally {
      setSavingEdit(false);
    }
  };

  const filteredUsers = users
    .filter(u => 
      (u.email || '').toLowerCase().includes(searchTerm.toLowerCase()) || 
      (u.displayName || '').toLowerCase().includes(searchTerm.toLowerCase())
    )
    .sort((a, b) => {
      if (sortMode === 'name-asc') {
        return (a.displayName || '').localeCompare(b.displayName || '');
      }
      if (sortMode === 'name-desc') {
        return (b.displayName || '').localeCompare(a.displayName || '');
      }
      if (sortMode === 'level-asc') {
        // Priority: JHS -> SHS -> Elementary -> Kinder -> Others
        const levelOrder = { 'JHS': 1, 'SHS': 2, 'Elementary': 3, 'Kinder': 4 };
        const getPriority = (u: UserProfile) => {
          if (!u.deployedLevels || u.deployedLevels.length === 0) return 99;
          const priorities = u.deployedLevels.map(l => levelOrder[l as keyof typeof levelOrder] || 90);
          return Math.min(...priorities);
        };
        const priorityA = getPriority(a);
        const priorityB = getPriority(b);
        if (priorityA !== priorityB) return priorityA - priorityB;
        return (a.displayName || '').localeCompare(b.displayName || '');
      }
      return 0;
    });

  const toggleSortMode = () => {
    if (sortMode === 'name-asc') setSortMode('name-desc');
    else if (sortMode === 'name-desc') setSortMode('level-asc');
    else setSortMode('name-asc');
  };

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-12 text-center space-y-4">
        <div className="p-4 bg-rose-500/10 rounded-full text-rose-500">
          <AlertCircle size={48} />
        </div>
        <h2 className="text-xl font-black text-white">Access Restricted</h2>
        <p className="text-slate-400 max-w-md">
          This administrative module is only accessible to system administrators. Please contact your ICT coordinator for role assignment.
        </p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-3">
            <ShieldCheck className="text-amber-500" size={28} />
            Personnel and School Profile
          </h2>
          <p className="text-slate-400 text-sm mt-1">Manage school profile, user access roles and interconnected device permissions.</p>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl transition-all text-sm font-bold shadow-lg shadow-indigo-600/20"
          >
            <UserPlus size={16} />
            Add Personnel
          </button>
          <button 
            onClick={fetchUsers}
            className="flex items-center gap-2 px-4 py-2 bg-slate-900 border border-slate-800 text-slate-300 hover:text-white rounded-xl transition-all text-sm font-bold"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      <div className="flex border-b border-slate-800 gap-6">
        <button 
          onClick={() => setActiveTab('personnel')}
          className={`py-2 px-1 font-bold text-sm border-b-2 transition-colors ${activeTab === 'personnel' ? 'border-indigo-500 text-white' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
        >
          Personnel Access & Security
        </button>
        <button 
          onClick={() => setActiveTab('profile')}
          className={`py-2 px-1 font-bold text-sm border-b-2 transition-colors ${activeTab === 'profile' ? 'border-indigo-500 text-white' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
        >
          Global School Profile
        </button>
      </div>

      {statusMessage && (
        <div className={`p-4 rounded-xl border flex items-center gap-3 animate-fade-in ${
          statusMessage.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
        }`}>
          {statusMessage.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
          <span className="text-sm font-bold">{statusMessage.text}</span>
        </div>
      )}

      {activeTab === 'personnel' ? (
        <div className="space-y-6">
          {/* Terminal Access Configuration Card */}
      <div className="bg-slate-900/30 border border-slate-800 p-5 rounded-2xl space-y-4 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 bg-indigo-500/10 text-indigo-400 rounded-xl">
              <Lock size={20} />
            </div>
            <div>
              <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                <span>Terminal Access & Security Config</span>
              </h4>
              <p className="text-slate-400 text-xs mt-0.5">Configure the global screen lock PIN code used by authorized devices to access this system.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleToggleRequireTerminalPin}
              disabled={updatingTerminalConfig}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                requireTerminalPin 
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20' 
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-750'
              }`}
            >
              <span>PIN Lock: {requireTerminalPin ? 'ENABLED' : 'DISABLED'}</span>
            </button>
            <button
              onClick={() => {
                setTempPinInput(terminalPin);
                setShowPinModal(true);
              }}
              disabled={updatingTerminalConfig}
              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shadow-md shadow-indigo-600/10"
            >
              <span>Change PIN (Current: {terminalPin})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Terminal PIN Entry Logs Panel */}
      <div className="bg-slate-900/30 border border-slate-800 p-5 rounded-2xl space-y-4 shadow-xl animate-fade-in">
        <div className="flex items-center justify-between border-b border-slate-800/60 pb-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 bg-amber-500/10 text-amber-500 rounded-xl">
              <Terminal size={20} />
            </div>
            <div>
              <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                <span>Central Terminal Entry PIN Log</span>
                <span className="px-2 py-0.5 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-[9px] font-black tracking-widest rounded-full uppercase">Realtime</span>
              </h4>
              <p className="text-slate-400 text-xs mt-0.5">Real-time audit record of 4-digit PIN unlock attempts at central device screens.</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="text-[10px] uppercase font-black tracking-widest text-slate-500">SYSTEM GUARD ACTIVE</span>
          </div>
        </div>

        <div className="bg-slate-950 rounded-xl border border-slate-900 p-4 font-mono text-xs overflow-hidden max-h-[250px] overflow-y-auto space-y-2.5 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent">
          {loadingLogs ? (
            <div className="text-slate-500 py-6 text-center italic uppercase tracking-wider text-[10px]">Scanning terminal access journals...</div>
          ) : pinLogs.length === 0 ? (
            <div className="text-slate-600 py-6 text-center italic uppercase tracking-wider text-[10px]">No PIN entry attempts logged yet.</div>
          ) : (
            <div className="space-y-3.5">
              {pinLogs.map((log) => {
                const isSuccess = log.status === 'SUCCESS';
                return (
                  <div key={log.id} className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-900/60 pb-3 last:border-0 last:pb-0 gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase tracking-widest border ${
                          isSuccess 
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' 
                            : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                        }`}>
                          {log.status}
                        </span>
                        <span className="text-slate-300 font-bold font-mono">Entered Keycode: <span className="text-indigo-400 select-all">{isSuccess ? '••••' : log.enteredPin || '????'}</span></span>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] font-mono">
                        <span className="text-slate-400">User:</span>
                        <span className="text-white font-bold">{log.displayName || 'Unknown'}</span>
                        <span className="text-slate-500">({log.userEmail || 'No Email'})</span>
                        {log.userRole && (
                          <span className="bg-indigo-500/10 text-indigo-400 px-1 rounded uppercase tracking-tighter text-[9px] border border-indigo-500/20">
                            {log.userRole}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate font-mono max-w-md" title={log.userAgent}>
                        Device UserAgent: {log.userAgent || 'Authorized central terminal kiosk client'}
                      </div>
                    </div>
                    <div className="text-left sm:text-right shrink-0">
                      <span className="text-slate-500 text-[10px] bg-slate-900/50 px-2 py-1 rounded border border-slate-850 font-mono">{formatLogDate(log)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Personnel List Container */}
      <div className={isFullView ? "fixed inset-0 z-[100] bg-slate-950 p-4 md:p-6 flex flex-col gap-6 overflow-hidden" : "space-y-6"}>
        <div className="flex items-center justify-between gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <input 
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search personnel by name or email..."
              className="w-full bg-slate-900/50 border border-slate-800 rounded-xl py-3 pl-12 pr-4 text-white focus:outline-none focus:border-indigo-500 transition-all"
            />
          </div>
          <button
            onClick={() => setIsFullView(!isFullView)}
            className="p-3 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl transition-all border border-slate-700 flex-shrink-0"
            title={isFullView ? "Exit Full View" : "Full View"}
          >
            {isFullView ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
          </button>
        </div>

        {/* Personnel Table */}
        <div className={`bg-slate-900/30 border border-slate-800 rounded-2xl overflow-auto shadow-2xl ${isFullView ? "flex-1" : ""}`}>
          <table className="w-full text-left border-collapse min-w-[800px] relative">
            <thead>
              <tr className="text-[10px] font-black uppercase tracking-widest text-slate-500">
              <th className="px-6 py-4 sticky top-0 left-0 z-20 bg-slate-950 border-b border-slate-800 shadow-[1px_0_0_#1e293b]">
                <div className="flex items-center gap-2">
                  <span>Personnel Info</span>
                  <button 
                    onClick={toggleSortMode}
                    className="p-1 hover:bg-slate-800 rounded transition-colors text-indigo-400 flex items-center gap-1 group"
                    title={`Current Sort: ${sortMode === 'name-asc' ? 'A-Z' : sortMode === 'name-desc' ? 'Z-A' : 'JHS to SHS'}. Click to cycle.`}
                  >
                    {sortMode === 'name-asc' && <SortAsc size={14} />}
                    {sortMode === 'name-desc' && <SortDesc size={14} />}
                    {sortMode === 'level-asc' && <ArrowUpDown size={14} />}
                    <span className="text-[8px] font-black opacity-0 group-hover:opacity-100 transition-opacity">
                      {sortMode === 'name-asc' ? 'A-Z' : sortMode === 'name-desc' ? 'Z-A' : 'LEVEL'}
                    </span>
                  </button>
                </div>
              </th>
              <th className="px-6 py-4 sticky top-0 z-10 bg-slate-950 border-b border-slate-800">Classification / Category</th>
              <th className="px-6 py-4 sticky top-0 z-10 bg-slate-950 border-b border-slate-800">Assigned Role</th>
              <th className="px-6 py-4 sticky top-0 z-10 bg-slate-950 border-b border-slate-800">Terminal Passcode (PIN)</th>
              <th className="px-6 py-4 sticky top-0 z-10 bg-slate-950 border-b border-slate-800">Status</th>
              <th className="px-6 py-4 sticky top-0 z-10 bg-slate-950 border-b border-slate-800">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/50">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-slate-500 font-bold uppercase tracking-widest text-xs italic">
                  Scanning cloud database for registered personnel...
                </td>
              </tr>
            ) : filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-slate-500 font-bold uppercase tracking-widest text-xs italic">
                  No matching personnel found in school registry.
                </td>
              </tr>
            ) : filteredUsers.map((personnel) => (
              <tr key={personnel.uid} className="hover:bg-slate-800/20 transition-colors group">
                <td className="px-6 py-4 sticky left-0 z-10 bg-slate-900/95 backdrop-blur-sm group-hover:bg-slate-800/95 transition-colors shadow-[1px_0_0_#1e293b]">
                  <div className="flex items-center gap-3">
                    {personnel.photoURL ? (
                      <img src={personnel.photoURL} alt={personnel.displayName} className="w-10 h-10 rounded-full object-cover bg-slate-800" />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center font-black text-slate-400">
                        {(personnel.displayName?.[0] || personnel.email?.[0] || '?').toUpperCase()}
                      </div>
                    )}
                    <div>
                      <button
                        onClick={() => setSelectedPersonnelDetail(personnel)}
                        className="text-sm font-bold text-indigo-400 hover:text-indigo-300 hover:underline text-left"
                      >
                        {personnel.displayName || 'Anonymous User'}
                      </button>
                      <div className="text-xs text-slate-500 font-mono italic">{personnel.email || 'No email specified'}</div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {personnel.isLeadDesignerJHS && (
                          <span className="text-[9px] font-black px-1.5 py-0.5 bg-amber-500/10 text-amber-500 border border-amber-500/20 rounded uppercase tracking-tighter">
                            Lead Designer (JHS)
                          </span>
                        )}
                        {personnel.isLeadDesignerSHS && (
                          <span className="text-[9px] font-black px-1.5 py-0.5 bg-amber-500/10 text-amber-500 border border-amber-500/20 rounded uppercase tracking-tighter">
                            Lead Designer (SHS)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  {(() => {
                    const type = personnel.personnelType || (personnel.role === 'staff' || personnel.role === 'admin' || personnel.role === 'system_admin' ? 'ntp' : 'teaching');
                    const isTeaching = type === 'teaching';
                    const categoryLabel = isTeaching 
                      ? (personnel.teachingCategory === 'adviser' ? 'Adviser' : personnel.teachingCategory === 'co-adviser' ? 'Co-Adviser' : 'Subject JHS/SHS Teacher')
                      : (personnel.ntpCategory === 'administrator' ? 'Administrator' : 'Office Staff');
                    
                    return (
                      <div className="flex flex-col gap-1">
                        <span className={`text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md inline-block w-fit ${
                          isTeaching 
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                            : 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20'
                        }`}>
                          {isTeaching ? 'Teaching (Faculty)' : 'NTP (Non-Teaching)'}
                        </span>
                        <span className="text-xs text-slate-300 font-bold pl-0.5">
                          {categoryLabel}
                        </span>
                        {isTeaching && personnel.deployedLevels && personnel.deployedLevels.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1 pl-0.5">
                            {personnel.deployedLevels.map((l) => {
                              const labelMap = { Kinder: 'Kinder', Elementary: 'Elem', JHS: 'JHS', SHS: 'SHS' };
                              return (
                                <span key={l} className="text-[9px] font-bold px-1.5 py-0.5 bg-slate-800 text-slate-400 rounded-md border border-slate-700/50">
                                  {labelMap[l] || l}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-1.5">
                    <select 
                      value={draftRoles[personnel.uid] !== undefined ? draftRoles[personnel.uid] : (personnel.role || 'teacher')}
                      disabled={savingUserRoleId === personnel.uid}
                      onChange={(e) => {
                        const val = e.target.value as Role;
                        if (val === personnel.role) {
                          setDraftRoles(prev => {
                            const copy = { ...prev };
                            delete copy[personnel.uid];
                            return copy;
                          });
                        } else {
                          setDraftRoles(prev => ({ ...prev, [personnel.uid]: val }));
                        }
                      }}
                      className={`bg-slate-950 border rounded-lg text-xs font-black px-3 py-1.5 outline-none transition-all cursor-pointer uppercase tracking-wider ${
                        (draftRoles[personnel.uid] !== undefined ? draftRoles[personnel.uid] : (personnel.role || 'teacher')) === 'admin' || (draftRoles[personnel.uid] !== undefined ? draftRoles[personnel.uid] : (personnel.role || 'teacher')) === 'system_admin'
                          ? 'text-amber-400 border-amber-500/20 focus:border-amber-500'
                          : (draftRoles[personnel.uid] !== undefined ? draftRoles[personnel.uid] : (personnel.role || 'teacher')) === 'staff'
                            ? 'text-sky-400 border-sky-500/20 focus:border-sky-500'
                            : 'text-indigo-400 border-indigo-500/20 focus:border-indigo-500'
                      }`}
                    >
                      <option value="teacher" className="bg-slate-950 text-indigo-400 font-bold">Teacher</option>
                      <option value="staff" className="bg-slate-950 text-sky-400 font-bold">Staff</option>
                      <option value="admin" className="bg-slate-950 text-amber-400 font-bold">Admin</option>
                      <option value="system_admin" className="bg-slate-950 text-amber-500 font-bold">System Admin</option>
                    </select>

                    <button
                      onClick={() => handleUpdateRole(personnel.uid, draftRoles[personnel.uid] !== undefined ? draftRoles[personnel.uid] : (personnel.role || 'teacher'))}
                      disabled={savingUserRoleId === personnel.uid || (draftRoles[personnel.uid] === undefined)}
                      title={savingUserRoleId === personnel.uid ? "Saving..." : (draftRoles[personnel.uid] === undefined ? "No changes to save" : "Save Role Changes")}
                      className={`px-2 py-1.5 rounded-lg border transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed ${
                        draftRoles[personnel.uid] !== undefined 
                          ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-500/20' 
                          : 'bg-slate-800 text-slate-500 border-slate-700'
                      }`}
                    >
                      {savingUserRoleId === personnel.uid ? (
                        <>
                          <RefreshCw size={12} className="animate-spin" />
                          <span className="text-[10px] font-black uppercase">Saving</span>
                        </>
                      ) : (
                        <>
                          <Save size={12} />
                          {draftRoles[personnel.uid] !== undefined && <span className="text-[10px] font-black uppercase">Save</span>}
                        </>
                      )}
                    </button>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      maxLength={4}
                      value={draftPins[personnel.uid] !== undefined ? draftPins[personnel.uid] : (personnel.pin || '')}
                      placeholder="No PIN"
                      disabled={savingUserPinId === personnel.uid}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '');
                        setDraftPins(prev => ({ ...prev, [personnel.uid]: val }));
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          handleUpdateUserPin(personnel.uid, draftPins[personnel.uid] !== undefined ? draftPins[personnel.uid] : (personnel.pin || ''));
                        }
                      }}
                      className="w-24 bg-slate-950 border border-slate-800 rounded-lg text-xs font-bold font-mono px-2 py-1.5 text-center text-indigo-400 placeholder:text-slate-600 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20 transition-all disabled:opacity-50"
                    />
                    <button
                      onClick={() => handleUpdateUserPin(personnel.uid, draftPins[personnel.uid] !== undefined ? draftPins[personnel.uid] : (personnel.pin || ''))}
                      disabled={savingUserPinId === personnel.uid || (draftPins[personnel.uid] === undefined)}
                      title={savingUserPinId === personnel.uid ? "Saving..." : (draftPins[personnel.uid] === undefined ? "No changes to save" : "Save PIN Changes")}
                      className={`px-2 py-1.5 rounded-lg border transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed ${
                        draftPins[personnel.uid] !== undefined 
                          ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-500/20' 
                          : 'bg-slate-800 text-slate-500 border-slate-700'
                      }`}
                    >
                      {savingUserPinId === personnel.uid ? (
                        <>
                          <RefreshCw size={12} className="animate-spin" />
                          <span className="text-[10px] font-black uppercase">Saving</span>
                        </>
                      ) : (
                        <>
                          <Save size={12} />
                          {draftPins[personnel.uid] !== undefined && <span className="text-[10px] font-black uppercase">Save</span>}
                        </>
                      )}
                    </button>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    {personnel.uid.startsWith('temp_') ? (
                      <span className="flex items-center gap-1.5 text-[9px] font-black text-slate-500 uppercase tracking-tighter">
                        <AlertCircle size={10} />
                        Pending First Login
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5 text-[9px] font-black text-emerald-500 uppercase tracking-tighter">
                        <CheckCircle size={10} />
                        Account Active
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center justify-start gap-2">
                    <button 
                      onClick={() => {
                        setUserToEdit(personnel);
                        setEditForm({
                          displayName: personnel.displayName || '',
                          email: personnel.email || '',
                          role: personnel.role || 'teacher',
                          pin: personnel.pin || '',
                          photoURL: personnel.photoURL || '',
                          personnelType: personnel.personnelType || (personnel.role === 'staff' || personnel.role === 'admin' || personnel.role === 'system_admin' ? 'ntp' : 'teaching'),
                          teachingCategory: personnel.teachingCategory || 'subject_teacher',
                          ntpCategory: personnel.ntpCategory || (personnel.role === 'admin' || personnel.role === 'system_admin' ? 'administrator' : 'office_staff'),
                          schoolEmail: personnel.schoolEmail || personnel.email || '',
                          deployedLevels: personnel.deployedLevels || [],
                          employeeNumber: personnel.employeeNumber || '',
                          facultyId: personnel.facultyId || '',
                          gsisBpNumber: personnel.gsisBpNumber || '',
                          philhealthNumber: personnel.philhealthNumber || '',
                          pagibigNumber: personnel.pagibigNumber || '',
                          sssNumber: personnel.sssNumber || '',
                          landlineNumber: personnel.landlineNumber || '',
                          cellphoneNumber: personnel.cellphoneNumber || '',
                          emergencyContactPerson: personnel.emergencyContactPerson || '',
                          emergencyContactNumber: personnel.emergencyContactNumber || '',
                          isLeadDesignerJHS: personnel.isLeadDesignerJHS || false,
                          isLeadDesignerSHS: personnel.isLeadDesignerSHS || false
                        });
                      }}
                      className="p-1.5 text-indigo-400 hover:text-indigo-350 bg-indigo-500/10 hover:bg-indigo-500/20 rounded-lg transition-all border border-indigo-500/20 flex items-center justify-center cursor-pointer"
                      title="Edit Personnel Details"
                    >
                      <Edit2 size={16} />
                    </button>
                    {(() => {
                      const isSuperUser = personnel.email?.toLowerCase() === 'yangrui.1969@gmail.com';
                      const isSelfByProfile = profile && (personnel.uid === profile.uid || (personnel.email && personnel.email.toLowerCase() === profile.email?.toLowerCase()));
                      const isSelfByAuth = user && (personnel.uid === user.uid || (personnel.email && personnel.email.toLowerCase() === user.email?.toLowerCase()));
                      const isProtected = isSuperUser || isSelfByProfile || isSelfByAuth;

                      if (!isProtected) {
                        return (
                          <button 
                            onClick={() => setUserToDelete(personnel)}
                            className="p-1.5 text-rose-500 hover:text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 rounded-lg transition-all border border-rose-500/20 flex items-center justify-center cursor-pointer"
                            title="Remove Personnel"
                          >
                            <Trash2 size={16} />
                          </button>
                        );
                      } else {
                        return (
                          <span className="text-[10px] text-slate-500 uppercase tracking-tighter italic font-mono px-2 py-1 bg-slate-950 rounded-lg border border-slate-800 flex items-center gap-1" title="Protected System Account">
                            <Lock size={10} className="text-slate-600" />
                            Protected
                          </span>
                        );
                      }
                    })()}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </div>
        </div>
      ) : (
        <form onSubmit={handleSaveSchoolProfile} className="bg-slate-900/30 border border-slate-800 p-6 rounded-2xl space-y-6 shadow-xl max-w-4xl animate-fade-in">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div>
              <h3 className="text-lg font-black text-white">Global School Profile</h3>
              <p className="text-sm text-slate-400 mt-1">This information will be used across all official forms and reports (e.g., SF10, Form 137).</p>
            </div>
            <button 
              type="submit"
              disabled={savingProfile}
              className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-lg transition-colors disabled:opacity-50"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase">School Name</label>
              <input type="text" value={schoolProfile.schoolName} onChange={e => setSchoolProfile(p => ({...p, schoolName: e.target.value}))} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white outline-none focus:border-indigo-500" placeholder="e.g. METRO MANILA HIGH SCHOOL" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase">School ID</label>
              <input type="text" value={schoolProfile.schoolId} onChange={e => setSchoolProfile(p => ({...p, schoolId: e.target.value}))} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white outline-none focus:border-indigo-500" placeholder="e.g. 123456" />
            </div>
            <div className="space-y-2 md:col-span-2">
              <label className="text-xs font-bold text-slate-400 uppercase">School Address</label>
              <input type="text" value={schoolProfile.schoolAddress} onChange={e => setSchoolProfile(p => ({...p, schoolAddress: e.target.value}))} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white outline-none focus:border-indigo-500" placeholder="e.g. 123 Main St, Manila" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase">District</label>
              <input type="text" value={schoolProfile.district} onChange={e => setSchoolProfile(p => ({...p, district: e.target.value}))} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white outline-none focus:border-indigo-500" placeholder="e.g. 1ST DISTRICT" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase">Division</label>
              <input type="text" value={schoolProfile.division} onChange={e => setSchoolProfile(p => ({...p, division: e.target.value}))} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white outline-none focus:border-indigo-500" placeholder="e.g. MANILA" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase">Region</label>
              <input type="text" value={schoolProfile.region} onChange={e => setSchoolProfile(p => ({...p, region: e.target.value}))} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white outline-none focus:border-indigo-500" placeholder="e.g. NCR" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase">School Head / Principal Name</label>
              <input type="text" value={schoolProfile.schoolHeadName} onChange={e => setSchoolProfile(p => ({...p, schoolHeadName: e.target.value}))} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white outline-none focus:border-indigo-500" placeholder="e.g. DR. JUANITO DEL PRADO" />
            </div>

            {/* School Type Checklist */}
            <div className="space-y-2 md:col-span-2 border-t border-slate-800 pt-6">
              <label className="text-xs font-black text-indigo-400 uppercase tracking-widest block mb-1">School Type / Levels Offered</label>
              <p className="text-[11px] text-slate-400">
                Select the educational levels offered by the school. These will dynamically customize the active tabs in the <strong>Teachers Schedule Manager & Load Balancer</strong> and the <strong>eClass Record</strong> Key Stage views.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 pt-3">
                {[
                  { id: 'Kindergarten', label: 'Kindergarten' },
                  { id: 'Primary (Grades 1-3)', label: 'Primary (Grades 1-3)' },
                  { id: 'Intermediate (Grades 4-6)', label: 'Intermediate (Grades 4-6)' },
                  { id: 'JHS (Grades 7-10)', label: 'JHS (Grades 7-10)' },
                  { id: 'SHS (Grades 11-12)', label: 'SHS (Grades 11-12)' }
                ].map((type) => {
                  const types = schoolProfile.schoolTypes || [];
                  const isChecked = types.includes(type.id);
                  return (
                    <label key={type.id} className={`flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                      isChecked 
                        ? 'bg-indigo-600/10 border-indigo-500/80 text-white font-bold shadow-md shadow-indigo-600/5' 
                        : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                    }`}>
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          const updated = e.target.checked
                            ? [...types, type.id]
                            : types.filter(t => t !== type.id);
                          setSchoolProfile(p => ({ ...p, schoolTypes: updated }));
                        }}
                        className="rounded border-slate-700 text-indigo-600 focus:ring-indigo-500 bg-slate-900 h-4 w-4 cursor-pointer"
                      />
                      <span className="text-xs select-none">{type.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* School Identity & Logos */}
            <div className="space-y-4 md:col-span-2 border-t border-slate-800 pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-xs font-black text-indigo-400 uppercase tracking-widest block mb-1">Official Logos & Identity</label>
                  <p className="text-[11px] text-slate-400">
                    Upload official school and department logos to be used in report headers, official documents, and transcripts.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={savingProfile}
                    onClick={handleSaveSchoolProfile}
                    className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-4 py-2 rounded-xl text-[10px] uppercase tracking-widest transition-all shadow-lg shadow-indigo-900/20 active:scale-95 disabled:opacity-50"
                  >
                    <Save size={14} />
                    <span>{savingProfile ? 'Saving...' : 'Save Logos'}</span>
                  </button>
                </div>
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
                {[
                  { id: 'schoolLogo', label: 'School Logo', description: 'Your unique institution logo' },
                  { id: 'depedLogo', label: 'DepEd Logo', description: 'Standard Department of Education logo' },
                  { id: 'officialDocLogo', label: 'Official Document Logo', description: 'Seal for certificates and records' },
                  { id: 'sslgLogo', label: 'SSLG Logo', description: 'Supreme Secondary Learner Government insignia' }
                ].map((logo) => (
                  <div key={logo.id} className="space-y-3">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider px-1">{logo.label}</label>
                    <div 
                      className={`relative group h-40 rounded-2xl border-2 border-dashed transition-all flex flex-col items-center justify-center p-4 text-center ${
                        schoolProfile[logo.id as keyof typeof schoolProfile] 
                          ? 'border-indigo-500/50 bg-indigo-500/5' 
                          : 'border-slate-800 bg-slate-900/30 hover:border-slate-700'
                      }`}
                    >
                      {schoolProfile[logo.id as keyof typeof schoolProfile] ? (
                        <div className="relative w-full h-full flex flex-col items-center justify-center">
                          <img 
                            src={schoolProfile[logo.id as keyof typeof schoolProfile] as string} 
                            alt={logo.label}
                            className="max-h-24 w-auto object-contain drop-shadow-xl"
                            referrerPolicy="no-referrer"
                          />
                          <button
                            type="button"
                            onClick={() => setSchoolProfile(prev => ({ ...prev, [logo.id]: '' }))}
                            className="absolute -top-2 -right-2 bg-rose-600 text-white p-1.5 rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-2">
                          <div className="p-3 rounded-full bg-slate-800/50 text-slate-500 group-hover:text-indigo-400 group-hover:bg-indigo-400/10 transition-all">
                            <Upload size={20} />
                          </div>
                          <div className="space-y-1">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Click or Drop Logo</p>
                            <p className="text-[9px] text-slate-500">{logo.description}</p>
                          </div>
                        </div>
                      )}
                      
                      <input 
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleLogoUpload(e, logo.id as any)}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* School Year Calendar Card */}
            <div className="space-y-4 md:col-span-2 border-t border-slate-800 pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-xs font-black text-amber-500 uppercase tracking-widest block mb-1">School Year Calendar & Instructional Blocks</label>
                  <p className="text-[11px] text-slate-400">Configure opening/closing dates and term durations for each school year.</p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={savingProfile}
                    onClick={async () => {
                      setSavingProfile(true);
                      try {
                        const activeConfig = schoolYearConfigs.find(c => c.isDefault) || schoolYearConfigs[0];
                        await setDoc(doc(db, 'settings', 'school_profile'), {
                          schoolYearConfigs: schoolYearConfigs,
                          currentSchoolYear: activeConfig ? activeConfig.id : '',
                          currentSchoolYearStart: activeConfig ? activeConfig.startDate : '',
                          currentSchoolYearEnd: activeConfig ? activeConfig.endDate : '',
                          currentTerm1Start: activeConfig?.term1Start || '',
                          currentTerm1End: activeConfig?.term1End || '',
                          currentTerm2Start: activeConfig?.term2Start || '',
                          currentTerm2End: activeConfig?.term2End || '',
                          currentTerm3Start: activeConfig?.term3Start || '',
                          currentTerm3End: activeConfig?.term3End || '',
                          updatedAt: serverTimestamp()
                        }, { merge: true });
                        setStatusMessage({ type: 'success', text: 'School Year Calendar saved to global profile.' });
                        setTimeout(() => setStatusMessage(null), 3000);
                      } catch (error) {
                        console.error('Error saving calendar:', error);
                        setStatusMessage({ type: 'error', text: 'Failed to save global school calendar.' });
                      } finally {
                        setSavingProfile(false);
                      }
                    }}
                    className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2 rounded-xl text-[10px] uppercase tracking-widest transition-all shadow-lg shadow-emerald-900/20 active:scale-95 disabled:opacity-50"
                  >
                    <Save size={14} />
                    <span>{savingProfile ? 'Saving...' : 'Save Calendar Changes'}</span>
                  </button>
                  <CalendarDays size={18} className="text-amber-500" />
                </div>
              </div>

              <div className="space-y-4">
                {/* Add New SY Form */}
                <div className="bg-indigo-600/5 border border-indigo-500/20 rounded-2xl p-5 space-y-4">
                  <h5 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                    <UserPlus size={14} />
                    <span>Register New School Year</span>
                  </h5>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider px-1">SY Label</label>
                      <input 
                        type="text"
                        placeholder="e.g. SY 2027-2028"
                        id="new-sy-id"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider px-1">Opening Date</label>
                      <input 
                        type="date"
                        id="new-sy-start"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider px-1">Closing Date</label>
                      <input 
                        type="date"
                        id="new-sy-end"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const idInput = document.getElementById('new-sy-id') as HTMLInputElement;
                      const startInput = document.getElementById('new-sy-start') as HTMLInputElement;
                      const endInput = document.getElementById('new-sy-end') as HTMLInputElement;
                      
                      const id = idInput.value.trim().toUpperCase();
                      const start = startInput.value;
                      const end = endInput.value;

                      if (!id || !start) {
                        setStatusMessage({ type: 'error', text: 'Please provide SY Label and Opening Date.' });
                        return;
                      }

                      if (schoolYearConfigs.find(c => c.id === id)) {
                        setStatusMessage({ type: 'error', text: 'This School Year already exists.' });
                        return;
                      }

                      const newConfig: SchoolYearConfig = { id, startDate: start, endDate: end };
                      onUpdateSchoolYearConfigs?.([...schoolYearConfigs, newConfig]);
                      
                      idInput.value = '';
                      startInput.value = '';
                      endInput.value = '';
                      setStatusMessage({ type: 'success', text: `Added ${id} to school calendar.` });
                    }}
                    className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs uppercase tracking-widest transition-all"
                  >
                    Add School Year
                  </button>
                </div>

                {schoolYearConfigs.map((config, idx) => (
                  <div key={config.id} className="bg-slate-950/40 border border-slate-800 rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-800/50 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="bg-amber-500/10 text-amber-500 border border-amber-500/20 px-2 py-1 rounded text-[10px] font-black tracking-widest uppercase">
                          {config.id}
                        </span>
                        {((config.isDefault) || (!schoolYearConfigs.some(c => c.isDefault) && idx === 0)) && (
                          <span className="text-[9px] font-black text-emerald-400 uppercase tracking-tighter">Current Active SY</span>
                        )}
                        {!((config.isDefault) || (!schoolYearConfigs.some(c => c.isDefault) && idx === 0)) && (
                          <button
                            type="button"
                            onClick={() => {
                              const updated = schoolYearConfigs.map((c, i) => ({ ...c, isDefault: i === idx }));
                              onUpdateSchoolYearConfigs?.(updated);
                            }}
                            className="text-[9px] font-black text-slate-500 hover:text-indigo-400 uppercase tracking-tighter transition-colors"
                          >
                            Set as Current
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Are you sure you want to remove ${config.id} from the calendar?`)) {
                            const updated = schoolYearConfigs.filter((_, i) => i !== idx);
                            onUpdateSchoolYearConfigs?.(updated);
                          }
                        }}
                        className="p-2 text-slate-500 hover:text-rose-500 transition-colors"
                        title="Remove School Year"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    {(() => {
                      const tracker = ((config.isDefault) || (!schoolYearConfigs.some(c => c.isDefault) && idx === 0)) ? getTrackerInfo(config) : null;
                      if (!tracker) return null;
                      return (
                        <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-4 mb-4 space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex items-center gap-3">
                              <CalendarDays size={18} className="text-indigo-400 shrink-0" />
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="text-xs font-black text-indigo-300 uppercase tracking-widest">Term {tracker.term} Active Tracker</p>
                                  {tracker.isActive && (
                                    <span className="bg-emerald-500/20 text-emerald-300 text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded border border-emerald-500/30">
                                      Active Term
                                    </span>
                                  )}
                                </div>
                                <p className="text-[10px] text-indigo-400/80 font-bold uppercase">Instructional Week & Day Tracker</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <span className="text-[9px] font-bold text-indigo-300/80 uppercase block">Total Term Span</span>
                              <span className="text-xs font-black text-indigo-200">{tracker.totalWeeks} Weeks ({tracker.totalDays} Days)</span>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-indigo-500/20">
                            <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-2.5 text-center">
                              <span className="block text-xl font-black text-indigo-100">{tracker.elapsedWeeks} <span className="text-xs text-indigo-400/60 font-normal">/ {tracker.totalWeeks}</span></span>
                              <span className="block text-[8px] font-bold text-indigo-400 uppercase tracking-widest">Completed Wks</span>
                            </div>
                            <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-2.5 text-center">
                              <span className="block text-xl font-black text-amber-300">{tracker.remainingWeeks}</span>
                              <span className="block text-[8px] font-bold text-amber-400/90 uppercase tracking-widest">Remaining Wks</span>
                            </div>
                            <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-2.5 text-center">
                              <span className="block text-xl font-black text-indigo-100">{tracker.elapsedDays} <span className="text-xs text-indigo-400/60 font-normal">/ {tracker.totalDays}</span></span>
                              <span className="block text-[8px] font-bold text-indigo-400 uppercase tracking-widest">Instructional Days Elapsed</span>
                            </div>
                            <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-2.5 text-center">
                              <span className="block text-xl font-black text-emerald-300">{tracker.remainingDays}</span>
                              <span className="block text-[8px] font-bold text-emerald-400/90 uppercase tracking-widest">Remaining Days</span>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider px-1">School Opening Date</label>
                        <input 
                          type="date"
                          value={config.startDate}
                          onChange={(e) => {
                            const updated = [...schoolYearConfigs];
                            updated[idx] = { ...updated[idx], startDate: e.target.value };
                            onUpdateSchoolYearConfigs?.(updated);
                          }}
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-amber-500 outline-none"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider px-1">School Closing Date</label>
                        <input 
                          type="date"
                          value={config.endDate}
                          onChange={(e) => {
                            const updated = [...schoolYearConfigs];
                            updated[idx] = { ...updated[idx], endDate: e.target.value };
                            onUpdateSchoolYearConfigs?.(updated);
                          }}
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-amber-500 outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                      {[
                        { id: 'term1', name: 'Term 1', start: config.term1Start, end: config.term1End, startKey: 'term1Start', endKey: 'term1End' },
                        { id: 'term2', name: 'Term 2', start: config.term2Start, end: config.term2End, startKey: 'term2Start', endKey: 'term2End' },
                        { id: 'term3', name: 'Term 3', start: config.term3Start, end: config.term3End, startKey: 'term3Start', endKey: 'term3End' },
                      ].map((termItem) => {
                        const termDetails = getTermDetails(termItem.start, termItem.end);
                        return (
                          <div key={termItem.id} className="p-3 bg-slate-900/40 border border-slate-800/50 rounded-xl space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">{termItem.name}</span>
                              {termDetails && (
                                <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-md ${
                                  termDetails.isActive
                                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                    : 'bg-slate-800 text-slate-400'
                                }`}>
                                  {termDetails.totalWeeks} Wks ({termDetails.remainingWeeks} Wks Rem.)
                                </span>
                              )}
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div className="space-y-1">
                                <label className="text-[8px] font-bold text-slate-500 uppercase">Start</label>
                                <input 
                                  type="date"
                                  value={termItem.start || ''}
                                  onChange={(e) => {
                                    const updated = [...schoolYearConfigs];
                                    updated[idx] = { ...updated[idx], [termItem.startKey]: e.target.value };
                                    onUpdateSchoolYearConfigs?.(updated);
                                  }}
                                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-[10px] text-white outline-none"
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[8px] font-bold text-slate-500 uppercase">End</label>
                                <input 
                                  type="date"
                                  value={termItem.end || ''}
                                  onChange={(e) => {
                                    const updated = [...schoolYearConfigs];
                                    updated[idx] = { ...updated[idx], [termItem.endKey]: e.target.value };
                                    onUpdateSchoolYearConfigs?.(updated);
                                  }}
                                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-[10px] text-white outline-none"
                                />
                              </div>
                            </div>
                            {termDetails && (
                              <div className="pt-2 text-[9px] text-slate-400 flex items-center justify-between border-t border-slate-800/40">
                                <span>Completed: <strong className="text-slate-200">{termDetails.elapsedWeeks} wks</strong> ({termDetails.elapsedDays} d)</span>
                                <span>Remaining: <strong className="text-amber-400">{termDetails.remainingWeeks} wks</strong> ({termDetails.remainingDays} d)</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Add Personnel Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddModal(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-800 flex items-center justify-between">
                <h3 className="text-xl font-black text-white tracking-tight">Add School Personnel</h3>
                <button onClick={() => setShowAddModal(false)} className="text-slate-500 hover:text-white transition-colors">
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={(e) => {
                console.log('Form submitted');
                handleAddPersonnel(e);
              }} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Full Name</label>
                  <input 
                    required
                    type="text"
                    value={newPersonnel.displayName}
                    onChange={(e) => setNewPersonnel({...newPersonnel, displayName: e.target.value})}
                    placeholder="e.g. Maria Clara"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-indigo-500 transition-all"
                  />
                </div>
                
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Personnel Avatar / Photo</label>
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-full bg-slate-950 border border-slate-800 flex items-center justify-center overflow-hidden shrink-0">
                      {newPersonnel.photoURL ? (
                        <img src={newPersonnel.photoURL} alt="Preview" className="w-full h-full object-cover" />
                      ) : (
                        <Camera size={24} className="text-slate-600" />
                      )}
                    </div>
                    <label className="cursor-pointer bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold py-2 px-4 rounded-xl transition-colors border border-slate-700">
                      Upload Photo
                      <input 
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        onChange={(e) => handlePhotoUpload(e, false)} 
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => startCamera('add')}
                      className="bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 text-xs font-bold py-2 px-4 rounded-xl transition-colors border border-indigo-500/20"
                    >
                      Take Photo
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">School Email Address (Optional)</label>
                  <input 
                    type="email"
                    value={newPersonnel.email}
                    onChange={(e) => setNewPersonnel({...newPersonnel, email: e.target.value, schoolEmail: e.target.value})}
                    placeholder="e.g. mclara@school.edu.ph"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-indigo-500 transition-all"
                  />
                  <p className="text-[10px] text-amber-400 font-bold leading-relaxed ml-1 pt-0.5 flex items-center gap-1">
                    <AlertCircle size={10} />
                    Deploy to System requires their School Email account to be added to the system with each distinct role.
                  </p>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Personnel Classification</label>
                  <select 
                    value={newPersonnel.personnelType}
                    onChange={(e) => {
                      const type = e.target.value as 'teaching' | 'ntp';
                      setNewPersonnel({
                        ...newPersonnel,
                        personnelType: type,
                        teachingCategory: 'subject_teacher',
                        ntpCategory: 'office_staff'
                      });
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-indigo-500 transition-all cursor-pointer font-bold"
                  >
                    <option value="teaching">Teaching (Faculty Member)</option>
                    <option value="ntp">NTP (Non-Teaching Personnel)</option>
                  </select>
                </div>

                {newPersonnel.personnelType === 'teaching' ? (
                  <>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Teaching Sub-category / Role</label>
                      <select 
                        value={newPersonnel.teachingCategory}
                        onChange={(e) => setNewPersonnel({...newPersonnel, teachingCategory: e.target.value as any})}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-indigo-500 transition-all cursor-pointer font-bold"
                      >
                        <option value="adviser">Adviser</option>
                        <option value="co-adviser">Co-Adviser</option>
                        <option value="subject_teacher">Subject JHS/SHS Teacher</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Deploy to School Levels</label>
                      <div className="flex flex-wrap gap-2">
                        {(['Kinder', 'Elementary', 'JHS', 'SHS'] as const).map((level) => {
                          const labelMap = { Kinder: 'Kinder', Elementary: 'Elem', JHS: 'JHS', SHS: 'SHS' };
                          const isSelected = newPersonnel.deployedLevels?.includes(level);
                          return (
                            <button
                              key={level}
                              type="button"
                              onClick={() => {
                                const current = newPersonnel.deployedLevels || [];
                                const updated = current.includes(level)
                                  ? current.filter((l) => l !== level)
                                  : [...current, level];
                                setNewPersonnel({ ...newPersonnel, deployedLevels: updated });
                              }}
                              className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                                isSelected
                                  ? 'bg-indigo-500/20 text-indigo-400 border-indigo-500 shadow-md shadow-indigo-500/10'
                                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-350 hover:bg-slate-900'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isSelected || false}
                                readOnly
                                className="accent-indigo-500 cursor-pointer pointer-events-none w-3.5 h-3.5"
                              />
                              {labelMap[level]}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">NTP Sub-category / Role</label>
                    <select 
                      value={newPersonnel.ntpCategory}
                      onChange={(e) => setNewPersonnel({...newPersonnel, ntpCategory: e.target.value as any})}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-indigo-500 transition-all cursor-pointer font-bold"
                    >
                      <option value="office_staff">Office Staff</option>
                      <option value="administrator">Administrator</option>
                    </select>
                  </div>
                )}
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Initial Terminal PIN (Optional)</label>
                  <input 
                    type="text"
                    maxLength={4}
                    value={newPersonnel.pin}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '');
                      setNewPersonnel({...newPersonnel, pin: val});
                    }}
                    placeholder="e.g. 1234"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-indigo-400 font-mono font-bold focus:outline-none focus:border-indigo-500 transition-all"
                  />
                  <p className="text-[10px] text-slate-500 ml-1">
                    4-digit passcode for quick terminal access. Can be updated later.
                  </p>
                </div>

                <div className="border-t border-slate-800 pt-4 mt-4 space-y-4">
                  <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest">Employment & Contact Data</h4>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Employee Number</label>
                      <input type="text" value={newPersonnel.employeeNumber} onChange={(e) => setNewPersonnel({...newPersonnel, employeeNumber: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Faculty ID</label>
                      <input type="text" value={newPersonnel.facultyId || ''} onChange={(e) => setNewPersonnel({...newPersonnel, facultyId: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">GSIS/BP Number</label>
                      <input type="text" value={newPersonnel.gsisBpNumber} onChange={(e) => setNewPersonnel({...newPersonnel, gsisBpNumber: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">PhilHealth Number</label>
                      <input type="text" value={newPersonnel.philhealthNumber} onChange={(e) => setNewPersonnel({...newPersonnel, philhealthNumber: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Pag-IBIG Number</label>
                      <input type="text" value={newPersonnel.pagibigNumber} onChange={(e) => setNewPersonnel({...newPersonnel, pagibigNumber: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">SSS Number</label>
                      <input type="text" value={newPersonnel.sssNumber} onChange={(e) => setNewPersonnel({...newPersonnel, sssNumber: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Landline Number</label>
                      <input type="text" value={newPersonnel.landlineNumber} onChange={(e) => setNewPersonnel({...newPersonnel, landlineNumber: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Cellphone Number</label>
                      <input type="text" value={newPersonnel.cellphoneNumber} onChange={(e) => setNewPersonnel({...newPersonnel, cellphoneNumber: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-rose-400/70 uppercase tracking-widest ml-1">Emergency Contact Person</label>
                      <input type="text" value={newPersonnel.emergencyContactPerson} onChange={(e) => setNewPersonnel({...newPersonnel, emergencyContactPerson: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-rose-400/70 uppercase tracking-widest ml-1">Emergency Contact No.</label>
                      <input type="text" value={newPersonnel.emergencyContactNumber} onChange={(e) => setNewPersonnel({...newPersonnel, emergencyContactNumber: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                  </div>

                  {/* Lead Designer Designations */}
                  <div className="border-t border-slate-800 pt-4 mt-2 space-y-3">
                    <h4 className="text-[10px] font-black text-amber-500 uppercase tracking-widest flex items-center gap-2">
                      <Activity size={12} />
                      Designated System Roles
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer ${
                        newPersonnel.isLeadDesignerJHS 
                          ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' 
                          : 'bg-slate-950 border-slate-800 text-slate-500'
                      }`}>
                        <span className="text-[10px] font-bold uppercase tracking-wider">Lead Designer (JHS)</span>
                        <input 
                          type="checkbox"
                          checked={newPersonnel.isLeadDesignerJHS}
                          onChange={(e) => setNewPersonnel({...newPersonnel, isLeadDesignerJHS: e.target.checked})}
                          className="w-4 h-4 rounded bg-slate-900 border-slate-800 text-amber-500 focus:ring-amber-500/50"
                        />
                      </label>
                      <label className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer ${
                        newPersonnel.isLeadDesignerSHS 
                          ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' 
                          : 'bg-slate-950 border-slate-800 text-slate-500'
                      }`}>
                        <span className="text-[10px] font-bold uppercase tracking-wider">Lead Designer (SHS)</span>
                        <input 
                          type="checkbox"
                          checked={newPersonnel.isLeadDesignerSHS}
                          onChange={(e) => setNewPersonnel({...newPersonnel, isLeadDesignerSHS: e.target.checked})}
                          className="w-4 h-4 rounded bg-slate-900 border-slate-800 text-amber-500 focus:ring-amber-500/50"
                        />
                      </label>
                    </div>
                    <p className="text-[9px] text-slate-500 leading-relaxed italic ml-1">
                      Lead Designers are granted administrative access to the Teachers Schedule Manager & Load Balancer module.
                    </p>
                  </div>
                </div>

                <div className="pt-4 flex gap-3 sticky bottom-0 bg-slate-900 border-t border-slate-800 p-2 -mx-6 -mb-6">
                  <button 
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="flex-1 py-3 px-4 bg-slate-800 text-white font-bold rounded-xl hover:bg-slate-750 transition-all"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    disabled={adding}
                    className="flex-1 py-3 px-4 bg-indigo-600 text-white font-black rounded-xl hover:bg-indigo-500 transition-all shadow-lg shadow-indigo-600/20 disabled:opacity-50"
                  >
                    {adding ? 'Adding...' : 'Add Personnel'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Change Terminal PIN Modal */}
      <AnimatePresence>
        {showPinModal && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPinModal(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-800 flex items-center justify-between">
                <h3 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
                  <Lock className="text-indigo-400" size={20} />
                  Change Terminal PIN
                </h3>
                <button onClick={() => setShowPinModal(false)} className="text-slate-500 hover:text-white transition-colors">
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={async (e) => {
                e.preventDefault();
                await handleUpdateTerminalPin(tempPinInput);
                setShowPinModal(false);
              }} className="p-6 space-y-4">
                <p className="text-xs text-slate-400">
                  This 4-digit numeric passcode is required to unlock devices connecting to the central classroom kiosk interface.
                </p>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">New PIN Code</label>
                  <input 
                    required
                    type="text"
                    maxLength={4}
                    value={tempPinInput}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9]/g, '');
                      setTempPinInput(val);
                    }}
                    placeholder="e.g. 1234"
                    className="w-full text-center text-2xl font-mono tracking-widest bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-indigo-500 transition-all"
                  />
                </div>
                <div className="pt-4 flex gap-3">
                  <button 
                    type="button"
                    onClick={() => setShowPinModal(false)}
                    className="flex-1 py-3 px-4 bg-slate-800 text-white font-bold rounded-xl hover:bg-slate-750 transition-all"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    disabled={updatingTerminalConfig || tempPinInput.length !== 4}
                    className="flex-1 py-3 px-4 bg-indigo-600 text-white font-black rounded-xl hover:bg-indigo-500 transition-all shadow-lg shadow-indigo-600/20 disabled:opacity-50"
                  >
                    {updatingTerminalConfig ? 'Saving...' : 'Update PIN'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete User Confirmation Modal */}
      <AnimatePresence>
        {userToDelete && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setUserToDelete(null)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-800 flex items-center justify-between bg-rose-950/20">
                <h3 className="text-lg font-black text-white tracking-tight flex items-center gap-2 text-rose-500">
                  <AlertCircle size={20} />
                  Confirm Removal
                </h3>
                <button onClick={() => setUserToDelete(null)} className="text-slate-500 hover:text-white transition-colors">
                  <X size={20} />
                </button>
              </div>
              <div className="p-6 space-y-4">
                <p className="text-sm text-slate-300">
                  Are you sure you want to remove <strong className="text-white">{userToDelete.displayName || 'Anonymous User'}</strong> (<span className="font-mono text-xs text-slate-400">{userToDelete.email || 'no email specified'}</span>) from the school registry?
                </p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  This action is irreversible. The user will lose administrative or teaching privileges, and their profile configuration will be cleared from this terminal database.
                </p>
                <div className="pt-4 flex gap-3">
                  <button 
                    type="button"
                    onClick={() => setUserToDelete(null)}
                    className="flex-1 py-3 px-4 bg-slate-800 text-white font-bold rounded-xl hover:bg-slate-750 transition-all"
                  >
                    Cancel
                  </button>
                  <button 
                    type="button"
                    onClick={async () => {
                      const u = userToDelete;
                      setUserToDelete(null);
                      await handleDeletePersonnel(u.uid, u.displayName || 'Anonymous');
                    }}
                    className="flex-1 py-3 px-4 bg-rose-600 text-white font-black rounded-xl hover:bg-rose-500 transition-all shadow-lg shadow-rose-600/20"
                  >
                    Remove Personnel
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Personnel Modal */}
      <AnimatePresence>
        {userToEdit && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setUserToEdit(null)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-800 flex items-center justify-between">
                <h3 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
                  <Edit2 className="text-indigo-400" size={20} />
                  Edit Personnel Details
                </h3>
                <button onClick={() => setUserToEdit(null)} className="text-slate-500 hover:text-white transition-colors">
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleUpdatePersonnel} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Full Name</label>
                  <input 
                    required
                    type="text"
                    value={editForm.displayName}
                    onChange={(e) => setEditForm({...editForm, displayName: e.target.value})}
                    placeholder="e.g. Maria Clara"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-indigo-500 transition-all"
                  />
                </div>
                
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Personnel Avatar / Photo</label>
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-full bg-slate-950 border border-slate-800 flex items-center justify-center overflow-hidden shrink-0">
                      {editForm.photoURL ? (
                        <img src={editForm.photoURL} alt="Preview" className="w-full h-full object-cover" />
                      ) : (
                        <Camera size={24} className="text-slate-600" />
                      )}
                    </div>
                    <label className="cursor-pointer bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold py-2 px-4 rounded-xl transition-colors border border-slate-700">
                      Change Photo
                      <input 
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        onChange={(e) => handlePhotoUpload(e, true)} 
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => startCamera('edit')}
                      className="bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 text-xs font-bold py-2 px-4 rounded-xl transition-colors border border-indigo-500/20"
                    >
                      Take Photo
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">School Email Address (Optional)</label>
                  <input 
                    type="email"
                    value={editForm.email}
                    disabled={userToEdit.email?.toLowerCase() === 'yangrui.1969@gmail.com'}
                    onChange={(e) => setEditForm({...editForm, email: e.target.value, schoolEmail: e.target.value})}
                    placeholder="e.g. mclara@school.edu.ph"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-indigo-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                  <p className="text-[10px] text-amber-400 font-bold leading-relaxed ml-1 pt-0.5 flex items-center gap-1">
                    <AlertCircle size={10} />
                    Deploy to System requires their School Email account to be added to the system with each distinct role.
                  </p>
                  {userToEdit.email?.toLowerCase() === 'yangrui.1969@gmail.com' && (
                    <p className="text-[10px] text-amber-500 leading-relaxed ml-1 pt-1">
                      The primary administrator email address cannot be changed.
                    </p>
                  )}
                </div>

                {userToEdit.email?.toLowerCase() !== 'yangrui.1969@gmail.com' ? (
                  <>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Personnel Classification</label>
                      <select 
                        value={editForm.personnelType}
                        onChange={(e) => {
                          const type = e.target.value as 'teaching' | 'ntp';
                          setEditForm({
                            ...editForm,
                            personnelType: type,
                            teachingCategory: 'subject_teacher',
                            ntpCategory: 'office_staff'
                          });
                        }}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-indigo-500 transition-all cursor-pointer font-bold"
                      >
                        <option value="teaching">Teaching (Faculty Member)</option>
                        <option value="ntp">NTP (Non-Teaching Personnel)</option>
                      </select>
                    </div>

                    {editForm.personnelType === 'teaching' ? (
                      <>
                        <div className="space-y-1">
                          <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Teaching Sub-category / Role</label>
                          <select 
                            value={editForm.teachingCategory}
                            onChange={(e) => setEditForm({...editForm, teachingCategory: e.target.value as any})}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-indigo-500 transition-all cursor-pointer font-bold"
                          >
                            <option value="adviser">Adviser</option>
                            <option value="co-adviser">Co-Adviser</option>
                            <option value="subject_teacher">Subject JHS/SHS Teacher</option>
                          </select>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Deploy to School Levels</label>
                          <div className="flex flex-wrap gap-2">
                            {(['Kinder', 'Elementary', 'JHS', 'SHS'] as const).map((level) => {
                              const labelMap = { Kinder: 'Kinder', Elementary: 'Elem', JHS: 'JHS', SHS: 'SHS' };
                              const isSelected = editForm.deployedLevels?.includes(level);
                              return (
                                <button
                                  key={level}
                                  type="button"
                                  onClick={() => {
                                    const current = editForm.deployedLevels || [];
                                    const updated = current.includes(level)
                                      ? current.filter((l) => l !== level)
                                      : [...current, level];
                                    setEditForm({ ...editForm, deployedLevels: updated });
                                  }}
                                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                                    isSelected
                                      ? 'bg-indigo-500/20 text-indigo-400 border-indigo-500 shadow-md shadow-indigo-500/10'
                                      : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-350 hover:bg-slate-900'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={isSelected || false}
                                    readOnly
                                    className="accent-indigo-500 cursor-pointer pointer-events-none w-3.5 h-3.5"
                                  />
                                  {labelMap[level]}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">NTP Sub-category / Role</label>
                        <select 
                          value={editForm.ntpCategory}
                          onChange={(e) => setEditForm({...editForm, ntpCategory: e.target.value as any})}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-indigo-500 transition-all cursor-pointer font-bold"
                        >
                          <option value="office_staff">Office Staff</option>
                          <option value="administrator">Administrator</option>
                        </select>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Assign Role</label>
                    <select 
                      value={editForm.role}
                      disabled={true}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-indigo-500 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <option value="system_admin">System Admin</option>
                    </select>
                    <p className="text-[10px] text-amber-500 leading-relaxed ml-1 pt-1">
                      The primary administrator must maintain the System Admin role.
                    </p>
                  </div>
                )}
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Terminal PIN (Optional)</label>
                  <input 
                    type="text"
                    maxLength={4}
                    value={editForm.pin}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '');
                      setEditForm({...editForm, pin: val});
                    }}
                    placeholder="e.g. 1234"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-indigo-400 font-mono font-bold focus:outline-none focus:border-indigo-500 transition-all"
                  />
                  <p className="text-[10px] text-slate-500 ml-1">
                    4-digit passcode for quick terminal access. Leave empty if no PIN is required.
                  </p>
                </div>

                <div className="border-t border-slate-800 pt-4 mt-4 space-y-4">
                  <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest">Employment & Contact Data</h4>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Employee Number</label>
                      <input type="text" value={editForm.employeeNumber || ''} onChange={(e) => setEditForm({...editForm, employeeNumber: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Faculty ID</label>
                      <input type="text" value={editForm.facultyId || ''} onChange={(e) => setEditForm({...editForm, facultyId: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">GSIS/BP Number</label>
                      <input type="text" value={editForm.gsisBpNumber || ''} onChange={(e) => setEditForm({...editForm, gsisBpNumber: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">PhilHealth Number</label>
                      <input type="text" value={editForm.philhealthNumber || ''} onChange={(e) => setEditForm({...editForm, philhealthNumber: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Pag-IBIG Number</label>
                      <input type="text" value={editForm.pagibigNumber || ''} onChange={(e) => setEditForm({...editForm, pagibigNumber: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">SSS Number</label>
                      <input type="text" value={editForm.sssNumber || ''} onChange={(e) => setEditForm({...editForm, sssNumber: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Landline Number</label>
                      <input type="text" value={editForm.landlineNumber || ''} onChange={(e) => setEditForm({...editForm, landlineNumber: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Cellphone Number</label>
                      <input type="text" value={editForm.cellphoneNumber || ''} onChange={(e) => setEditForm({...editForm, cellphoneNumber: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-rose-400/70 uppercase tracking-widest ml-1">Emergency Contact Person</label>
                      <input type="text" value={editForm.emergencyContactPerson || ''} onChange={(e) => setEditForm({...editForm, emergencyContactPerson: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-rose-400/70 uppercase tracking-widest ml-1">Emergency Contact No.</label>
                      <input type="text" value={editForm.emergencyContactNumber || ''} onChange={(e) => setEditForm({...editForm, emergencyContactNumber: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                  </div>

                  {/* Lead Designer Designations */}
                  <div className="border-t border-slate-800 pt-4 mt-2 space-y-3">
                    <h4 className="text-[10px] font-black text-amber-500 uppercase tracking-widest flex items-center gap-2">
                      <Activity size={12} />
                      Designated System Roles
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer ${
                        editForm.isLeadDesignerJHS 
                          ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' 
                          : 'bg-slate-950 border-slate-800 text-slate-500'
                      }`}>
                        <span className="text-[10px] font-bold uppercase tracking-wider">Lead Designer (JHS)</span>
                        <input 
                          type="checkbox"
                          checked={editForm.isLeadDesignerJHS}
                          onChange={(e) => setEditForm({...editForm, isLeadDesignerJHS: e.target.checked})}
                          className="w-4 h-4 rounded bg-slate-900 border-slate-800 text-amber-500 focus:ring-amber-500/50"
                        />
                      </label>
                      <label className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer ${
                        editForm.isLeadDesignerSHS 
                          ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' 
                          : 'bg-slate-950 border-slate-800 text-slate-500'
                      }`}>
                        <span className="text-[10px] font-bold uppercase tracking-wider">Lead Designer (SHS)</span>
                        <input 
                          type="checkbox"
                          checked={editForm.isLeadDesignerSHS}
                          onChange={(e) => setEditForm({...editForm, isLeadDesignerSHS: e.target.checked})}
                          className="w-4 h-4 rounded bg-slate-900 border-slate-800 text-amber-500 focus:ring-amber-500/50"
                        />
                      </label>
                    </div>
                    <p className="text-[9px] text-slate-500 leading-relaxed italic ml-1">
                      Lead Designers are granted administrative access to the Teachers Schedule Manager & Load Balancer module.
                    </p>
                  </div>
                </div>

                <div className="pt-4 flex gap-3 sticky bottom-0 bg-slate-900 border-t border-slate-800 p-2 -mx-6 -mb-6">
                  <button 
                    type="button"
                    onClick={() => setUserToEdit(null)}
                    className="flex-1 py-3 px-4 bg-slate-800 text-white font-bold rounded-xl hover:bg-slate-750 transition-all"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    disabled={savingEdit}
                    className="flex-1 py-3 px-4 bg-indigo-600 text-white font-black rounded-xl hover:bg-indigo-500 transition-all shadow-lg shadow-indigo-600/20 disabled:opacity-50"
                  >
                    {savingEdit ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isCameraActive && (
          <div className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="p-4 border-b border-slate-800 flex items-center justify-between">
                <h3 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
                  <Camera className="text-indigo-400" size={20} />
                  Capture Photo
                </h3>
                <button onClick={stopCamera} className="text-slate-500 hover:text-white transition-colors">
                  <X size={20} />
                </button>
              </div>
              <div className="p-4 space-y-4">
                <div className="bg-slate-950 rounded-xl overflow-hidden aspect-video flex items-center justify-center border border-slate-800 relative">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover transform -scale-x-100" // Mirrors the video
                  />
                  <canvas ref={canvasRef} className="hidden" />
                </div>
                <div className="flex gap-3 pt-2">
                  <button 
                    type="button"
                    onClick={stopCamera}
                    className="flex-1 py-3 px-4 bg-slate-800 text-white font-black rounded-xl hover:bg-slate-700 transition-all shadow-lg"
                  >
                    Cancel
                  </button>
                  <button 
                    type="button"
                    onClick={capturePhoto}
                    className="flex-1 py-3 px-4 bg-indigo-600 text-white font-black rounded-xl hover:bg-indigo-500 transition-all shadow-lg shadow-indigo-600/20"
                  >
                    Capture
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedPersonnelDetail && (
          <div className="fixed inset-0 z-[250] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedPersonnelDetail(null)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-6 border-b border-slate-800 flex items-center justify-between shrink-0">
                <h3 className="text-xl font-black text-white tracking-tight flex items-center gap-3">
                  {selectedPersonnelDetail.photoURL ? (
                    <img src={selectedPersonnelDetail.photoURL} alt="Avatar" className="w-8 h-8 rounded-full object-cover bg-slate-800" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center font-black text-slate-400 text-xs">
                      {(selectedPersonnelDetail.displayName?.[0] || '?').toUpperCase()}
                    </div>
                  )}
                  {selectedPersonnelDetail.displayName} Details
                </h3>
                <button onClick={() => setSelectedPersonnelDetail(null)} className="text-slate-500 hover:text-white transition-colors">
                  <X size={20} />
                </button>
              </div>
              <div className="p-6 overflow-y-auto space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Basic Info */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-black text-indigo-400 uppercase tracking-widest border-b border-slate-800 pb-2">Basic Info</h4>
                    <div className="space-y-2">
                      <div><span className="text-[10px] text-slate-500 uppercase font-black">Email:</span> <span className="text-sm font-bold text-slate-200">{selectedPersonnelDetail.email || 'N/A'}</span></div>
                      <div><span className="text-[10px] text-slate-500 uppercase font-black">Role:</span> <span className="text-sm font-bold text-slate-200 uppercase">{selectedPersonnelDetail.role}</span></div>
                      <div><span className="text-[10px] text-slate-500 uppercase font-black">Classification:</span> <span className="text-sm font-bold text-slate-200">{selectedPersonnelDetail.personnelType === 'teaching' ? 'Teaching' : 'Non-Teaching'}</span></div>
                      <div><span className="text-[10px] text-slate-500 uppercase font-black">Category:</span> <span className="text-sm font-bold text-slate-200 capitalize">{selectedPersonnelDetail.personnelType === 'teaching' ? selectedPersonnelDetail.teachingCategory : selectedPersonnelDetail.ntpCategory}</span></div>
                    </div>
                  </div>

                  {/* Employment Data */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-black text-indigo-400 uppercase tracking-widest border-b border-slate-800 pb-2">Employment Data</h4>
                    <div className="space-y-2">
                      <div><span className="text-[10px] text-slate-500 uppercase font-black">Employee No:</span> <span className="text-sm font-bold text-slate-200">{selectedPersonnelDetail.employeeNumber || 'N/A'}</span></div>
                      <div><span className="text-[10px] text-slate-500 uppercase font-black">Faculty ID:</span> <span className="text-sm font-bold text-slate-200">{selectedPersonnelDetail.facultyId || 'N/A'}</span></div>
                      <div><span className="text-[10px] text-slate-500 uppercase font-black">GSIS/BP No:</span> <span className="text-sm font-bold text-slate-200">{selectedPersonnelDetail.gsisBpNumber || 'N/A'}</span></div>
                      <div><span className="text-[10px] text-slate-500 uppercase font-black">PhilHealth:</span> <span className="text-sm font-bold text-slate-200">{selectedPersonnelDetail.philhealthNumber || 'N/A'}</span></div>
                      <div><span className="text-[10px] text-slate-500 uppercase font-black">Pag-IBIG:</span> <span className="text-sm font-bold text-slate-200">{selectedPersonnelDetail.pagibigNumber || 'N/A'}</span></div>
                      <div><span className="text-[10px] text-slate-500 uppercase font-black">SSS:</span> <span className="text-sm font-bold text-slate-200">{selectedPersonnelDetail.sssNumber || 'N/A'}</span></div>
                    </div>
                  </div>

                  {/* Contact Info */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-black text-indigo-400 uppercase tracking-widest border-b border-slate-800 pb-2">Contact Info</h4>
                    <div className="space-y-2">
                      <div><span className="text-[10px] text-slate-500 uppercase font-black">Landline:</span> <span className="text-sm font-bold text-slate-200">{selectedPersonnelDetail.landlineNumber || 'N/A'}</span></div>
                      <div><span className="text-[10px] text-slate-500 uppercase font-black">Cellphone:</span> <span className="text-sm font-bold text-slate-200">{selectedPersonnelDetail.cellphoneNumber || 'N/A'}</span></div>
                    </div>
                  </div>

                  {/* Emergency Contact */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-black text-rose-400 uppercase tracking-widest border-b border-slate-800 pb-2">Emergency Contact</h4>
                    <div className="space-y-2">
                      <div><span className="text-[10px] text-slate-500 uppercase font-black">Person:</span> <span className="text-sm font-bold text-slate-200">{selectedPersonnelDetail.emergencyContactPerson || 'N/A'}</span></div>
                      <div><span className="text-[10px] text-slate-500 uppercase font-black">Number:</span> <span className="text-sm font-bold text-slate-200">{selectedPersonnelDetail.emergencyContactNumber || 'N/A'}</span></div>
                    </div>
                  </div>

                  {/* Designated Roles */}
                  {(selectedPersonnelDetail.isLeadDesignerJHS || selectedPersonnelDetail.isLeadDesignerSHS) && (
                    <div className="space-y-4 md:col-span-2 bg-amber-500/5 p-4 rounded-xl border border-amber-500/10">
                      <h4 className="text-xs font-black text-amber-500 uppercase tracking-widest border-b border-amber-500/20 pb-2 flex items-center gap-2">
                        <Activity size={14} />
                        Designated System Roles
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {selectedPersonnelDetail.isLeadDesignerJHS && (
                          <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded-lg text-xs font-bold uppercase tracking-wider">
                            <CalendarDays size={12} />
                            Lead Designer (JHS) - Teachers Schedule Manager
                          </div>
                        )}
                        {selectedPersonnelDetail.isLeadDesignerSHS && (
                          <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded-lg text-xs font-bold uppercase tracking-wider">
                            <CalendarDays size={12} />
                            Lead Designer (SHS) - Teachers Schedule Manager
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Info Panel */}
      <div className="p-5 bg-indigo-500/5 border border-indigo-500/20 rounded-2xl space-y-3">
        <h4 className="text-xs font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2">
          <ShieldCheck size={14} />
          Interconnectivity Guidelines
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <p className="text-sm font-bold text-slate-200">Shared School Infrastructure</p>
            <p className="text-xs text-slate-400 leading-relaxed">
              When personnel log in from different laptops (Linux or Windows 11), they connect to the shared school cloud. Changes made on one device sync in real-time to all other authorized devices.
            </p>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-bold text-slate-200">Role-Based Modules</p>
            <p className="text-xs text-slate-400 leading-relaxed">
              <strong>Admin/Staff:</strong> Can access "Teachers Schedule Manager" and "School Infrastructure" modules.<br />
              <strong>Teachers:</strong> Can access individual "Classrooms", "Item Analysis", and "GradeBooks".
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
