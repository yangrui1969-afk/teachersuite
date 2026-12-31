import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  Users, Grid3X3, Trash2, UserPlus, Save, RotateCcw, Undo2, ZoomIn, 
  ChevronRight, CalendarDays, Ban, FileText, RotateCw, Copy, Plus, 
  Minus, Sparkles, Search, Check, X, Info, Sliders, Layers
} from 'lucide-react';
import { Classroom, Student, SeatingLayout, SuspendedDayReason, FurnitureItem } from '../types';
import { motion, AnimatePresence } from 'motion/react';

interface SeatPlanMakerProps {
  classroom: Classroom;
  onUpdateLayout: (layout: SeatingLayout) => void;
  selectedDate: string;
  attendanceData: Record<string, 'present' | 'absent' | 'tardy' | 'excused'>;
  onMarkAttendance: (studentId: string, status: 'present' | 'absent' | 'tardy' | 'excused') => void;
  suspendedReason?: SuspendedDayReason;
}

export default function SeatPlanMaker({ 
  classroom, onUpdateLayout, selectedDate, attendanceData, onMarkAttendance, suspendedReason 
}: SeatPlanMakerProps) {
  // Mode selection: always 'furniture' now
  const [mode, setMode] = useState<'grid' | 'furniture'>('furniture');
  
  // Furniture mode state (loads furniture, migrates grid seats, or pre-populates default room)
  const getInitialFurniture = (classroom: Classroom): FurnitureItem[] => {
    const layout = classroom.seatingLayout;
    if (layout?.furniture && layout.furniture.length > 0) {
      return layout.furniture;
    }
    // If we have grid seats, auto-migrate them to chairs/furniture!
    if (layout?.seats && Object.keys(layout.seats).length > 0) {
      const seats = layout.seats;
      const rows = layout.rows || 6;
      const cols = layout.cols || 8;
      const items: FurnitureItem[] = [];
      
      const startX = 120;
      const endX = 780;
      const startY = 160;
      const endY = 580;
      
      const stepX = cols > 1 ? (endX - startX) / (cols - 1) : 0;
      const stepY = rows > 1 ? (endY - startY) / (rows - 1) : 0;
      
      Object.entries(seats).forEach(([key, studentId]) => {
        const [rStr, cStr] = key.split('-');
        const r = parseInt(rStr, 10);
        const c = parseInt(cStr, 10);
        
        const x = cols > 1 ? startX + c * stepX : 450;
        const y = rows > 1 ? startY + (rows - 1 - r) * stepY : 350;
        
        items.push({
          id: `migrated-${r}-${c}`,
          type: 'chair',
          x: Math.round(x / 20) * 20,
          y: Math.round(y / 20) * 20,
          rotation: 180,
          label: 'Student Desk',
          studentId: studentId || undefined
        });
      });
      return items;
    }
    
    // Default setup if no layout exists at all
    const studentCount = classroom.students.length;
    if (studentCount > 0) {
      const items: FurnitureItem[] = [];
      // Whiteboard
      items.push({
        id: 'default-whiteboard',
        type: 'whiteboard',
        x: 450,
        y: 40,
        rotation: 180,
        label: 'Board'
      });
      // Teacher's Desk
      items.push({
        id: 'default-teachers-desk',
        type: 'teachers_desk',
        x: 750,
        y: 100,
        rotation: 180,
        label: 'Teacher Desk'
      });

      // Place student chairs in rows of 6
      const colsCount = 6;
      const startX = 150;
      const stepX = 120;
      const startY = 220;
      const stepY = 100;

      classroom.students.forEach((student, index) => {
        const r = Math.floor(index / colsCount);
        const c = index % colsCount;
        items.push({
          id: `default-chair-${student.id}`,
          type: 'chair',
          x: Math.round((startX + c * stepX) / 20) * 20,
          y: Math.round((startY + r * stepY) / 20) * 20,
          rotation: 180,
          label: 'Student Desk',
          studentId: student.id
        });
      });
      return items;
    }

    return [];
  };

  const [furniture, setFurniture] = useState<FurnitureItem[]>(() => getInitialFurniture(classroom));

  useEffect(() => {
    setFurniture(getInitialFurniture(classroom));
    setIsSaved(true); // Reset saved state for new classroom
  }, [classroom.id]);
  
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [modalSearchQuery, setModalSearchQuery] = useState('');
  
  // History and save states
  const [history, setHistory] = useState<{ furniture: FurnitureItem[] }[]>([]);
  const [scale, setScale] = useState(0.8);
  const [isSaved, setIsSaved] = useState(true);
  
  // Canvas and drag references
  const canvasRef = useRef<HTMLDivElement>(null);
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);
  const [activeHoveredItemId, setActiveHoveredItemId] = useState<string | null>(null);
  const hoverTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [hoverSearchQuery, setHoverSearchQuery] = useState<Record<string, string>>({});
  const [isSidebarDragging, setIsSidebarDragging] = useState(false);

  // Keyboard shortcut listener to delete selected furniture
  const deleteSelectedRef = useRef<(() => void) | null>(null);
  deleteSelectedRef.current = () => {
    if (selectedItemId && mode === 'furniture') {
      recordHistory();
      setFurniture(prev => prev.filter(f => f.id !== selectedItemId));
      setSelectedItemId(null);
    }
  };

  // Keyboard shortcut listener to move selected furniture via arrow keys
  const moveSelectedRef = useRef<((key: string) => boolean) | null>(null);
  moveSelectedRef.current = (key) => {
    if (selectedItemId && mode === 'furniture') {
      const step = snapToGrid ? 20 : 5;
      let dx = 0;
      let dy = 0;
      if (key === 'ArrowUp') dy = -step;
      else if (key === 'ArrowDown') dy = step;
      else if (key === 'ArrowLeft') dx = -step;
      else if (key === 'ArrowRight') dx = step;
      else return false;

      recordHistory();
      setFurniture(prev => prev.map(f => {
        if (f.id === selectedItemId) {
          let newX = f.x + dx;
          let newY = f.y + dy;
          newX = Math.max(20, Math.min(880, newX));
          newY = Math.max(20, Math.min(680, newY));
          if (snapToGrid) {
            newX = Math.round(newX / 20) * 20;
            newY = Math.round(newY / 20) * 20;
          }
          return { ...f, x: newX, y: newY };
        }
        return f;
      }));
      setIsSaved(false);
      return true;
    }
    return false;
  };

  const onMarkAttendanceRef = useRef(onMarkAttendance);
  const hoveredItemIdRef = useRef(hoveredItemId);
  const furnitureRef = useRef(furniture);
  const suspendedReasonRef = useRef(suspendedReason);

  useEffect(() => {
    onMarkAttendanceRef.current = onMarkAttendance;
    hoveredItemIdRef.current = activeHoveredItemId;
    furnitureRef.current = furniture;
    suspendedReasonRef.current = suspendedReason;
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA' ||
        (document.activeElement as HTMLElement)?.isContentEditable
      ) {
        return;
      }

      const keyUpper = e.key.toUpperCase();
      if (['P', 'A', 'T', 'E'].includes(keyUpper)) {
        if (!suspendedReasonRef.current && hoveredItemIdRef.current) {
          const item = furnitureRef.current.find(f => f.id === hoveredItemIdRef.current);
          if (item && item.studentId) {
            e.preventDefault();
            let status: 'present' | 'absent' | 'tardy' | 'excused' = 'present';
            if (keyUpper === 'P') status = 'present';
            else if (keyUpper === 'A') status = 'absent';
            else if (keyUpper === 'T') status = 'tardy';
            else if (keyUpper === 'E') status = 'excused';

            onMarkAttendanceRef.current(item.studentId, status);
          }
        }
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (deleteSelectedRef.current) {
          e.preventDefault();
          deleteSelectedRef.current();
        }
      } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        if (moveSelectedRef.current) {
          // Only prevent default if there is actually a selected item to move
          // We can check if selectedItemId exists by checking it inside the ref, or we can just call it
          // Since we want to only preventDefault when we are actually moving furniture (so arrow keys still scroll normally otherwise)
          // We should return true/false from moveSelectedRef.current indicating if movement was handled
          const handled = moveSelectedRef.current(e.key as any);
          if (handled) {
            e.preventDefault();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Helper for tracking history
  const recordHistory = () => {
    setHistory(prev => [...prev.slice(-19), { furniture: [...furniture.map(f => ({ ...f }))] }]);
    setIsSaved(false);
  };

  const handleUndo = () => {
    if (history.length > 0) {
      const prev = history[history.length - 1];
      setFurniture(prev.furniture);
      setHistory(history.slice(0, -1));
      setIsSaved(false);
    }
  };

  // Drag & Drop Handlers for standard Grid and Furniture Sidebar
  const onSidebarDragStart = (e: React.DragEvent, studentId: string) => {
    e.dataTransfer.setData("studentId", studentId);
    e.dataTransfer.effectAllowed = "move";
    setIsSidebarDragging(true);
  };

  const onSidebarDragEnd = () => {
    setIsSidebarDragging(false);
  };

  const getStudentById = (id: string) => classroom.students.find(s => s.id === id);

  const unassignedStudents = useMemo(() => {
    const assignedIds = new Set<string>();
    furniture.forEach(f => { if (f.studentId) assignedIds.add(f.studentId); });
    return classroom.students.filter(s => !assignedIds.has(s.id));
  }, [classroom.students, furniture]);

  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'present': return 'bg-emerald-500 border-emerald-400 text-emerald-100';
      case 'absent': return 'bg-rose-500 border-rose-400 text-rose-100';
      case 'tardy': return 'bg-amber-500 border-amber-400 text-amber-100';
      case 'excused': return 'bg-indigo-500 border-indigo-400 text-indigo-100';
      default: return 'bg-slate-600 border-slate-500 text-slate-100';
    }
  };

  // --- FURNITURE STUDIO HANDLERS ---
  const handleAddFurniture = (type: FurnitureItem['type'], label?: string) => {
    if (isLocked) return;
    recordHistory();
    const newItem: FurnitureItem = {
      id: `f-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      type,
      x: 400,
      y: 300,
      rotation: (type === 'chair' || type === 'desk' || type === 'whiteboard' || type === 'teachers_desk') ? 180 : 0,
      label: label || `${type.charAt(0).toUpperCase() + type.slice(1).replace('_', ' ')}`
    };
    setFurniture(prev => [...prev, newItem]);
    setSelectedItemId(newItem.id);
  };

  const handleDuplicateFurniture = (e: React.MouseEvent, item: FurnitureItem) => {
    if (isLocked) return;
    e.stopPropagation();
    recordHistory();
    const newItem: FurnitureItem = {
      ...item,
      id: `f-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      x: Math.min(760, item.x + 40),
      y: Math.min(560, item.y + 40),
      studentId: undefined // Don't copy student assignment
    };
    setFurniture(prev => [...prev, newItem]);
    setSelectedItemId(newItem.id);
  };

  const handleDeleteFurniture = (e: React.MouseEvent, id: string) => {
    if (isLocked) return;
    e.stopPropagation();
    recordHistory();
    setFurniture(prev => prev.filter(f => f.id !== id));
    if (selectedItemId === id) setSelectedItemId(null);
  };

  const handleRotateFurniture = (e: React.MouseEvent, id: string) => {
    if (isLocked) return;
    e.stopPropagation();
    recordHistory();
    setFurniture(prev => prev.map(f => {
      if (f.id === id) {
        return { ...f, rotation: (f.rotation + 45) % 360 };
      }
      return f;
    }));
  };

  const handleLayerArrange = (e: React.MouseEvent, id: string, direction: 'front' | 'back') => {
    if (isLocked) return;
    e.stopPropagation();
    recordHistory();
    const idx = furniture.findIndex(f => f.id === id);
    if (idx === -1) return;
    const target = furniture[idx];
    const filtered = furniture.filter(f => f.id !== id);
    if (direction === 'front') {
      setFurniture([...filtered, target]);
    } else {
      setFurniture([target, ...filtered]);
    }
  };

  const handleRotateEntireRoom = (direction: 'cw' | 'ccw') => {
    if (isLocked) return;
    recordHistory();
    const angle = direction === 'cw' ? 90 : -90;
    setFurniture(prev => prev.map(item => {
      const dx = item.x - 450;
      const dy = item.y - 350;
      let new_x = 450;
      let new_y = 350;
      
      if (direction === 'cw') {
        new_x = 450 - (dy * (900 / 700));
        new_y = 350 + (dx * (700 / 900));
      } else {
        new_x = 450 + (dy * (900 / 700));
        new_y = 350 - (dx * (700 / 900));
      }

      new_x = Math.max(20, Math.min(880, new_x));
      new_y = Math.max(20, Math.min(680, new_y));

      if (snapToGrid) {
        new_x = Math.round(new_x / 20) * 20;
        new_y = Math.round(new_y / 20) * 20;
      }

      const new_rotation = (item.rotation + angle + 360) % 360;
      return {
        ...item,
        x: new_x,
        y: new_y,
        rotation: new_rotation
      };
    }));
  };

  const handleAssignStudentToChair = (chairId: string, studentId: string | undefined) => {
    if (isLocked) return;
    recordHistory();
    setFurniture(prev => prev.map(f => {
      if (f.id === chairId) {
        return { ...f, studentId };
      }
      // If the student was already in another chair, unseat them
      if (studentId && f.studentId === studentId) {
        return { ...f, studentId: undefined };
      }
      return f;
    }));
    setSearchQuery('');
  };

  // Custom coordinate mouse/touch dragging
  const handleItemMouseDown = (e: React.MouseEvent, item: FurnitureItem) => {
    if (isLocked) return;
    e.preventDefault();
    e.stopPropagation();
    
    // Blur any active input/textarea so keyboard shortcuts work immediately
    if (
      document.activeElement?.tagName === 'INPUT' ||
      document.activeElement?.tagName === 'TEXTAREA' ||
      (document.activeElement as HTMLElement)?.isContentEditable
    ) {
      (document.activeElement as HTMLElement).blur();
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * 900;
    const clickY = ((e.clientY - rect.top) / rect.height) * 700;

    setDraggedItemId(item.id);
    setDragOffset({ x: clickX - item.x, y: clickY - item.y });
    setSelectedItemId(item.id);
  };

  const handleItemTouchStart = (e: React.TouchEvent, item: FurnitureItem) => {
    if (isLocked) return;
    e.stopPropagation();
    
    // Blur any active input/textarea so keyboard shortcuts work immediately
    if (
      document.activeElement?.tagName === 'INPUT' ||
      document.activeElement?.tagName === 'TEXTAREA' ||
      (document.activeElement as HTMLElement)?.isContentEditable
    ) {
      (document.activeElement as HTMLElement).blur();
    }

    const canvas = canvasRef.current;
    if (!canvas || e.touches.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    const clickX = ((touch.clientX - rect.left) / rect.width) * 900;
    const clickY = ((touch.clientY - rect.top) / rect.height) * 700;

    setDraggedItemId(item.id);
    setDragOffset({ x: clickX - item.x, y: clickY - item.y });
    setSelectedItemId(item.id);
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (isLocked || !draggedItemId) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    let newX = ((e.clientX - rect.left) / rect.width) * 900 - dragOffset.x;
    let newY = ((e.clientY - rect.top) / rect.height) * 700 - dragOffset.y;

    newX = Math.max(20, Math.min(880, newX));
    newY = Math.max(20, Math.min(680, newY));

    if (snapToGrid) {
      newX = Math.round(newX / 20) * 20;
      newY = Math.round(newY / 20) * 20;
    }

    setFurniture(prev => prev.map(f => f.id === draggedItemId ? { ...f, x: newX, y: newY } : f));
    setIsSaved(false);
  };

  const handleCanvasTouchMove = (e: React.TouchEvent) => {
    if (isLocked || !draggedItemId || e.touches.length === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    let newX = ((touch.clientX - rect.left) / rect.width) * 900 - dragOffset.x;
    let newY = ((touch.clientY - rect.top) / rect.height) * 700 - dragOffset.y;

    newX = Math.max(20, Math.min(880, newX));
    newY = Math.max(20, Math.min(680, newY));

    if (snapToGrid) {
      newX = Math.round(newX / 20) * 20;
      newY = Math.round(newY / 20) * 20;
    }

    setFurniture(prev => prev.map(f => f.id === draggedItemId ? { ...f, x: newX, y: newY } : f));
    setIsSaved(false);
  };

  const handleMouseUp = () => {
    setDraggedItemId(null);
  };

  const handleCanvasDrop = (e: React.DragEvent, chairId: string) => {
    if (isLocked) return;
    e.preventDefault();
    const studentId = e.dataTransfer.getData("studentId");
    if (studentId) {
      handleAssignStudentToChair(chairId, studentId);
    }
  };

  // --- AUTOMATIC CONVERSION AND TEMPLATES ---

  const handleApplyTemplate = (layoutType: 'rows' | 'pods' | 'ushape') => {
    if (!confirm(`Are you sure you want to load the ${layoutType.toUpperCase()} template? Your current furniture layout will be replaced.`)) return;
    recordHistory();
    const items: FurnitureItem[] = [
      { id: 'f-whiteboard', type: 'whiteboard', x: 400, y: 570, rotation: 180, label: "Smart Board" },
      { id: 'f-teacher', type: 'teachers_desk', x: 200, y: 505, rotation: 180, label: "Teacher Desk" },
      { id: 'f-door', type: 'door', x: 740, y: 50, rotation: 0 },
      { id: 'f-plant1', type: 'plant', x: 50, y: 550, rotation: 0 },
      { id: 'f-plant2', type: 'plant', x: 750, y: 550, rotation: 0 },
      { id: 'f-bookshelf', type: 'bookshelf', x: 70, y: 120, rotation: 90 }
    ];

    const activeStudents = classroom.students;
    let studentIdx = 0;

    if (layoutType === 'rows') {
      const rowsCount = 4;
      const colsCount = 5;
      const startX = 160;
      const startY = 100;
      const spacingX = 120;
      const spacingY = 100;

      for (let r = 0; r < rowsCount; r++) {
        for (let c = 0; c < colsCount; c++) {
          const x = startX + c * spacingX;
          const y = startY + (rowsCount - 1 - r) * spacingY;
          const student = activeStudents[studentIdx++];
          items.push({ id: `desk-r-${r}-${c}`, type: 'desk', x, y, rotation: 180 });
          items.push({
            id: `chair-r-${r}-${c}`,
            type: 'chair',
            x,
            y: y - 8,
            rotation: 180,
            studentId: student?.id
          });
        }
      }
    } else if (layoutType === 'pods') {
      const pods = [
        { x: 220, y: 220 }, { x: 580, y: 220 },
        { x: 220, y: 450 }, { x: 580, y: 450 }
      ];
      pods.forEach((pod, podIdx) => {
        items.push({ id: `pod-table-${podIdx}`, type: 'table_round', x: pod.x, y: pod.y, rotation: 0, label: `Group ${podIdx + 1}` });
        const offsets = [
          { dx: 0, dy: -42, rot: 180 }, // North
          { dx: 42, dy: 0, rot: 270 }, // East
          { dx: 0, dy: 42, rot: 0 },    // South
          { dx: -42, dy: 0, rot: 90 }   // West
        ];
        offsets.forEach((offset, seatIdx) => {
          const student = activeStudents[studentIdx++];
          items.push({
            id: `pod-chair-${podIdx}-${seatIdx}`,
            type: 'chair',
            x: pod.x + offset.dx,
            y: pod.y + offset.dy,
            rotation: offset.rot,
            studentId: student?.id
          });
        });
      });
    } else if (layoutType === 'ushape') {
      const horseshoe = [
        { x: 120, y: 110, rot: 90 },  { x: 120, y: 190, rot: 90 },  { x: 120, y: 270, rot: 90 },  { x: 120, y: 350, rot: 90 },  { x: 120, y: 430, rot: 90 },
        { x: 210, y: 110, rot: 180 },   { x: 300, y: 110, rot: 180 },   { x: 400, y: 110, rot: 180 },   { x: 500, y: 110, rot: 180 },   { x: 600, y: 110, rot: 180 },
        { x: 680, y: 110, rot: 270 }, { x: 680, y: 190, rot: 270 }, { x: 680, y: 270, rot: 270 }, { x: 680, y: 350, rot: 270 }, { x: 680, y: 430, rot: 270 }
      ];
      horseshoe.forEach((pt, idx) => {
        items.push({ id: `u-desk-${idx}`, type: 'desk', x: pt.x, y: pt.y, rotation: pt.rot });
        let chairX = pt.x;
        let chairY = pt.y;
        if (pt.rot === 90) chairX -= 12;
        else if (pt.rot === 270) chairX += 12;
        else if (pt.rot === 180) chairY -= 12;
        else chairY += 12;

        const student = activeStudents[studentIdx++];
        items.push({
          id: `u-chair-${idx}`,
          type: 'chair',
          x: chairX,
          y: chairY,
          rotation: pt.rot,
          studentId: student?.id
        });
      });
    }

    setFurniture(items);
    setSelectedItemId(null);
  };

  const handleClearAll = () => {
    if (confirm("Are you sure you want to clear the entire layout?")) {
      recordHistory();
      setFurniture([]);
      setSelectedItemId(null);
    }
  };

  const handleSave = () => {
    onUpdateLayout({ mode: 'furniture', furniture });
    setIsSaved(true);
  };

  const selectedFurnitureItem = furniture.find(f => f.id === selectedItemId);

  // Filter unassigned student list
  const filteredUnassignedStudents = useMemo(() => {
    if (!searchQuery.trim()) return unassignedStudents;
    return unassignedStudents.filter(s => s.name.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [unassignedStudents, searchQuery]);

  // Dimension helpers for the furniture types (blueprint scale)
  const getItemSize = (item: FurnitureItem) => {
    if (item.width && item.height) {
      return { w: item.width, h: item.height };
    }
    const type = item.type;
    switch (type) {
      case 'table_long': return { w: 200, h: 65 };
      case 'table_round': return { w: 90, h: 90 };
      case 'desk_double': return { w: 120, h: 45 };
      case 'desk': return { w: 60, h: 42 };
      case 'teachers_desk': return { w: 100, h: 55 };
      case 'whiteboard': return { w: 160, h: 10 };
      case 'bookshelf': return { w: 85, h: 32 };
      case 'plant': return { w: 40, h: 40 };
      case 'door': return { w: 50, h: 25 };
      default: return { w: 48, h: 48 }; // 'chair'
    }
  };

  // Render the architectural blueprints for furniture models
  const renderFurnitureSVG = (type: FurnitureItem['type'], isSelected: boolean) => {
    const strokeColor = isSelected ? '#6366f1' : '#475569';
    const strokeWidth = isSelected ? 2 : 1.5;

    switch (type) {
      case 'table_long':
        return (
          <svg className="w-full h-full drop-shadow-lg" viewBox="0 0 200 65" preserveAspectRatio="none">
            <rect x="2" y="2" width="196" height="61" rx="6" fill="#2d2219" stroke={strokeColor} strokeWidth={strokeWidth} />
            <rect x="6" y="6" width="188" height="5" fill="#a16207" opacity="0.1" />
            <rect x="6" y="54" width="188" height="5" fill="#a16207" opacity="0.1" />
            <line x1="20" y1="2" x2="20" y2="63" stroke="#3e2723" strokeWidth="1" opacity="0.4" />
            <line x1="180" y1="2" x2="180" y2="63" stroke="#3e2723" strokeWidth="1" opacity="0.4" />
            <line x1="100" y1="2" x2="100" y2="63" stroke="#3e2723" strokeWidth="1" opacity="0.4" />
          </svg>
        );
      case 'desk':
        return (
          <svg className="w-full h-full drop-shadow-md" viewBox="0 0 60 42">
            <rect x="2" y="2" width="56" height="38" rx="4" fill="#1e1b18" stroke={strokeColor} strokeWidth={strokeWidth} />
            <rect x="5" y="5" width="50" height="8" rx="1" fill="#7c2d12" opacity="0.15" />
            <line x1="8" y1="36" x2="52" y2="36" stroke="#475569" strokeWidth="1" strokeDasharray="2 2" />
          </svg>
        );
      case 'desk_double':
        return (
          <svg className="w-full h-full drop-shadow-md" viewBox="0 0 120 45">
            <rect x="2" y="2" width="116" height="41" rx="4" fill="#1c1917" stroke={strokeColor} strokeWidth={strokeWidth} />
            <line x1="60" y1="2" x2="60" y2="43" stroke="#44403c" strokeWidth="1" strokeDasharray="1 1" />
            <rect x="6" y="5" width="48" height="8" rx="1" fill="#7c2d12" opacity="0.15" />
            <rect x="66" y="5" width="48" height="8" rx="1" fill="#7c2d12" opacity="0.15" />
          </svg>
        );
      case 'table_round':
        return (
          <svg className="w-full h-full drop-shadow-lg" viewBox="0 0 90 90">
            <circle cx="45" cy="45" r="42" fill="#292524" stroke={strokeColor} strokeWidth={strokeWidth} />
            <circle cx="45" cy="45" r="36" fill="none" stroke="#44403c" strokeWidth="1" strokeDasharray="3 3" />
            <circle cx="45" cy="45" r="14" fill="#1c1917" stroke="#44403c" strokeWidth="1" />
            <circle cx="45" cy="45" r="3" fill="#0c0a09" />
          </svg>
        );
      case 'teachers_desk':
        return (
          <svg className="w-full h-full drop-shadow-xl" viewBox="0 0 100 55">
            <rect x="2" y="2" width="96" height="51" rx="5" fill="#0f172a" stroke={strokeColor} strokeWidth={strokeWidth} />
            <rect x="8" y="6" width="84" height="12" fill="#1e293b" rx="1" opacity="0.5" />
            {/* Keyboard & Screen blueprint */}
            <rect x="35" y="24" width="30" height="18" rx="1" fill="#1e293b" stroke="#334155" strokeWidth="1" />
            <rect x="40" y="40" width="20" height="1.5" fill="#475569" />
            <circle cx="18" cy="32" r="4.5" fill="#b91c1c" opacity="0.8" /> {/* Coffee Mug */}
          </svg>
        );
      case 'whiteboard':
        return (
          <svg className="w-full h-full" viewBox="0 0 160 10">
            <rect x="1" y="1" width="158" height="8" rx="1" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.5" />
            <rect x="5" y="7" width="150" height="2" fill="#64748b" />
            <rect x="70" y="6" width="6" height="1.5" fill="#ef4444" />
            <rect x="80" y="6" width="6" height="1.5" fill="#3b82f6" />
          </svg>
        );
      case 'bookshelf':
        return (
          <svg className="w-full h-full drop-shadow-md" viewBox="0 0 85 32">
            <rect x="2" y="2" width="81" height="28" rx="3" fill="#451a03" stroke={strokeColor} strokeWidth={strokeWidth} />
            <rect x="6" y="8" width="5" height="16" fill="#3b82f6" rx="0.5" />
            <rect x="12" y="7" width="6" height="17" fill="#ef4444" rx="0.5" />
            <rect x="19" y="9" width="4" height="15" fill="#eab308" rx="0.5" />
            <rect x="24" y="7" width="7" height="17" fill="#22c55e" rx="0.5" />
            <g transform="translate(38, 8) rotate(15)">
              <rect x="0" y="0" width="5" height="16" fill="#f97316" rx="0.5" />
            </g>
            <g transform="translate(45, 7) rotate(15)">
              <rect x="0" y="0" width="6" height="17" fill="#ec4899" rx="0.5" />
            </g>
            <rect x="64" y="8" width="12" height="16" fill="#475569" rx="0.5" />
          </svg>
        );
      case 'plant':
        return (
          <svg className="w-full h-full" viewBox="0 0 40 40">
            <circle cx="20" cy="20" r="8" fill="#ea580c" stroke="#c2410c" strokeWidth="1" />
            <circle cx="20" cy="20" r="5" fill="#7c2d12" />
            {/* Organic blueprint leaves */}
            <path d="M20,20 Q12,8 4,10 Q12,18 20,20" fill="#15803d" opacity="0.85" />
            <path d="M20,20 Q28,8 36,10 Q28,18 20,20" fill="#15803d" opacity="0.85" />
            <path d="M20,20 Q10,28 12,36 Q20,28 20,20" fill="#166534" opacity="0.8" />
            <path d="M20,20 Q30,28 28,36 Q20,28 20,20" fill="#166534" opacity="0.8" />
          </svg>
        );
      case 'door':
        return (
          <svg className="w-full h-full" viewBox="0 0 50 25">
            <line x1="0" y1="22" x2="50" y2="22" stroke="#64748b" strokeWidth="3" />
            <line x1="6" y1="22" x2="42" y2="2" stroke="#3b82f6" strokeWidth="2.5" />
            <path d="M42,2 A36,36 0 0,1 42,22" fill="none" stroke="#3b82f6" strokeWidth="1" strokeDasharray="2 2" opacity="0.6" />
          </svg>
        );
      default: // 'chair' base structure
        return null;
    }
  };

  // Today's formatted date
  const formattedDate = useMemo(() => {
    return new Date(selectedDate).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  }, [selectedDate]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
      
      {/* LEFT SIDEBAR: Unified Students & Assets Panels */}
      <div className="lg:col-span-1 space-y-4">
        
        {/* Panel 1: Unassigned Students */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl flex flex-col max-h-[300px]">
          <div className="flex items-center justify-between mb-3 border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2">
              <Users className="text-indigo-400" size={14} />
              <h3 className="font-black text-white text-[11px] uppercase tracking-wider">Unassigned Students</h3>
            </div>
            <span className="bg-slate-800 text-slate-400 text-[8px] px-2 py-0.5 rounded-full font-bold">
              {unassignedStudents.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto pr-1 space-y-1.5 custom-scrollbar p-1">
            {unassignedStudents.length === 0 ? (
              <div className="text-center py-8 px-2 space-y-2 opacity-30">
                <Users size={24} className="mx-auto mb-0.5 text-slate-600" />
                <p className="text-[8px] uppercase font-black tracking-widest text-slate-500">All Seated</p>
              </div>
            ) : (
              unassignedStudents.map(student => (
                <motion.button
                  key={student.id}
                  draggable
                  onDragStart={(e: any) => onSidebarDragStart(e, student.id)}
                  onDragEnd={onSidebarDragEnd}
                  whileHover={{ x: 3 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setSelectedItemId(selectedItemId === student.id ? null : student.id)}
                  className={`w-full flex items-center gap-2 p-1.5 rounded-lg border transition-all text-left relative group ${
                    selectedItemId === student.id 
                      ? 'bg-indigo-600 border-indigo-400 shadow-md shadow-indigo-600/10' 
                      : 'bg-slate-950/60 border-slate-800/80 hover:border-slate-700'
                  }`}
                >
                  <div className="relative shrink-0">
                    {student.avatar ? (
                      <img src={student.avatar} alt="" className="w-5 h-5 rounded-md object-cover border border-slate-700" referrerPolicy="no-referrer" />
                    ) : (
                      <div className={`w-5 h-5 rounded-md flex items-center justify-center font-black text-[8px] ${selectedItemId === student.id ? 'bg-indigo-500 text-white' : 'bg-slate-800 text-slate-400'}`}>
                        {student.name.charAt(0)}
                      </div>
                    )}
                    {selectedItemId === student.id && (
                      <div className="absolute -top-1 -right-1 w-3 h-3 bg-white text-indigo-600 rounded-full flex items-center justify-center shadow-md">
                        <UserPlus size={6} />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-[10px] font-black truncate ${selectedItemId === student.id ? 'text-white' : 'text-slate-200'}`}>{student.name}</p>
                  </div>
                  <ChevronRight size={10} className="text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </motion.button>
              ))
            )}
          </div>
        </div>

        {/* Panel 2: Studio Assets */}
        {!isLocked && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl flex flex-col max-h-[420px] space-y-3.5">
            <div className="border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <Sliders className="text-indigo-400" size={14} />
                <h3 className="font-black text-white text-[11px] uppercase tracking-wider">Studio Assets</h3>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto pr-1 space-y-3.5 custom-scrollbar pb-1">
              <div>
                <p className="text-[8px] font-black uppercase text-indigo-400 tracking-widest mb-1.5">Classroom Seating</p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button 
                    onClick={() => handleAddFurniture('chair', 'Student Desk')}
                    className="p-1.5 bg-slate-950 border border-slate-800/80 hover:border-indigo-500/50 rounded-lg text-left hover:bg-slate-900 transition-all group"
                  >
                    <div className="w-6 h-6 mx-auto mb-1 flex items-center justify-center bg-slate-900 rounded group-hover:text-indigo-400 text-slate-400 border border-slate-800">
                      <Plus size={12} />
                    </div>
                    <p className="text-[9px] font-black text-white text-center">Student Desk</p>
                  </button>
                  <button 
                    onClick={() => handleAddFurniture('desk', 'Single Table')}
                    className="p-1.5 bg-slate-950 border border-slate-800/80 hover:border-indigo-500/50 rounded-lg text-left hover:bg-slate-900 transition-all group"
                  >
                    <div className="w-6 h-6 mx-auto mb-1 flex items-center justify-center bg-slate-900 rounded group-hover:text-indigo-400 text-slate-400 border border-slate-800">
                      <span className="text-[8px] font-bold">[]</span>
                    </div>
                    <p className="text-[9px] font-black text-white text-center">Single Desk</p>
                  </button>
                  <button 
                    onClick={() => handleAddFurniture('desk_double', 'Double Table')}
                    className="p-1.5 bg-slate-950 border border-slate-800/80 hover:border-indigo-500/50 rounded-lg text-left hover:bg-slate-900 transition-all group col-span-2"
                  >
                    <p className="text-[9px] font-black text-white text-center flex items-center justify-center gap-1.5 py-0.5">
                      <span className="text-xs">[_ _]</span>
                      Double Desk
                    </p>
                  </button>
                  <button 
                    onClick={() => handleAddFurniture('table_round', 'Round Group')}
                    className="p-1.5 bg-slate-950 border border-slate-800/80 hover:border-indigo-500/50 rounded-lg text-left hover:bg-slate-900 transition-all group col-span-2"
                  >
                    <p className="text-[9px] font-black text-white text-center flex items-center justify-center gap-1.5 py-0.5">
                      <span className="text-xs">O</span>
                      Collaborative Round
                    </p>
                  </button>
                  <button 
                    onClick={() => handleAddFurniture('table_long', 'Long Table')}
                    className="p-1.5 bg-slate-950 border border-slate-800/80 hover:border-indigo-500/50 rounded-lg text-left hover:bg-slate-900 transition-all group col-span-2"
                  >
                    <p className="text-[9px] font-black text-white text-center flex items-center justify-center gap-1.5 py-0.5">
                      <span className="text-xs">[______]</span>
                      Long Table (Resizable)
                    </p>
                  </button>
                </div>
              </div>

              <div>
                <p className="text-[8px] font-black uppercase text-indigo-400 tracking-widest mb-1.5">Fixtures & Extras</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { type: 'teachers_desk', label: "Teacher Desk" },
                    { type: 'whiteboard', label: "Smart Board" },
                    { type: 'bookshelf', label: "Bookshelf" },
                    { type: 'plant', label: "Potted Plant" },
                    { type: 'door', label: "Class Door" }
                  ].map((item) => (
                    <button 
                      key={item.type}
                      onClick={() => handleAddFurniture(item.type as any, item.label)}
                      className="p-1.5 bg-slate-950 border border-slate-800/80 hover:border-slate-700 rounded-lg text-left hover:bg-slate-900 transition-all text-center"
                    >
                      <p className="text-[8px] font-black text-slate-300 truncate">{item.label}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800/60 space-y-1.5">
                <p className="text-[8px] font-black uppercase text-amber-500 tracking-widest flex items-center gap-1">
                  <Sparkles size={8} /> Templates
                </p>
                <div className="grid grid-cols-3 gap-1">
                  <button onClick={() => handleApplyTemplate('rows')} className="py-1 px-1 bg-slate-800 hover:bg-indigo-600 rounded text-[7px] text-white font-black uppercase tracking-wider">Rows</button>
                  <button onClick={() => handleApplyTemplate('pods')} className="py-1 px-1 bg-slate-800 hover:bg-indigo-600 rounded text-[7px] text-white font-black uppercase tracking-wider">Pods</button>
                  <button onClick={() => handleApplyTemplate('ushape')} className="py-1 px-1 bg-slate-800 hover:bg-indigo-600 rounded text-[7px] text-white font-black uppercase tracking-wider">U-Shape</button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT MAIN SEATING PLANNING SPACE */}
      <div className="lg:col-span-3 space-y-4 flex flex-col">
        
        {/* Toolbar Header */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-xl">
          <div className="flex items-center gap-4">
            
            <div className="flex items-center gap-4 border-r border-slate-800 pr-4">
              <label className="flex items-center gap-1.5 cursor-pointer text-[9px] font-black text-slate-400 uppercase tracking-wider">
                <input 
                  type="checkbox" 
                  checked={snapToGrid} 
                  onChange={() => setSnapToGrid(!snapToGrid)}
                  className="rounded border-slate-800 bg-slate-950 text-indigo-600 focus:ring-0 cursor-pointer"
                />
                <span>Snap (20px)</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer text-[9px] font-black text-slate-400 uppercase tracking-wider">
                <input 
                  type="checkbox" 
                  checked={isLocked} 
                  onChange={() => setIsLocked(!isLocked)}
                  className="rounded border-slate-800 bg-slate-950 text-rose-600 focus:ring-0 cursor-pointer"
                />
                <span>Lock Design</span>
              </label>
            </div>

            {!isSaved && (
              <span className="bg-amber-500/10 text-amber-500 text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded border border-amber-500/20 animate-pulse">
                Unsaved Changes
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {/* Scale Slider */}
            <div className="flex items-center gap-2 bg-slate-950 px-2 py-1 rounded-xl border border-slate-800/60">
              <ZoomIn size={12} className="text-slate-500" />
              <input 
                type="range" min="0.4" max="1.4" step="0.05" value={scale} 
                onChange={(e) => setScale(parseFloat(e.target.value))}
                className="w-16 h-1 bg-slate-800 rounded appearance-none cursor-pointer accent-indigo-500"
              />
              <span className="text-[8px] font-mono text-slate-500 w-6 text-right">{Math.round(scale * 100)}%</span>
            </div>

            {/* Global Actions */}
            {!isLocked && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleRotateEntireRoom('ccw')}
                  className="p-1.5 rounded-lg border bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700 flex items-center justify-center gap-1 text-[9px] font-black uppercase tracking-wider px-2"
                  title="Rotate Entire Classroom 90° CCW"
                >
                  <RotateCcw size={11} className="text-indigo-400" />
                  <span>CCW</span>
                </button>
                <button
                  onClick={() => handleRotateEntireRoom('cw')}
                  className="p-1.5 rounded-lg border bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700 flex items-center justify-center gap-1 text-[9px] font-black uppercase tracking-wider px-2"
                  title="Rotate Entire Classroom 90° CW"
                >
                  <RotateCw size={11} className="text-indigo-400" />
                  <span>CW</span>
                </button>
                <button
                  onClick={handleUndo}
                  disabled={history.length === 0}
                  className={`p-1.5 rounded-lg border transition-all ${
                    history.length === 0 
                      ? 'bg-slate-800/40 text-slate-600 border-slate-800/40 cursor-not-allowed' 
                      : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                  }`}
                  title="Undo Action"
                >
                  <Undo2 size={12} />
                </button>
                <button
                  onClick={handleClearAll}
                  className="px-2.5 py-1.5 bg-rose-600/10 text-rose-400 hover:bg-rose-600/20 border border-rose-500/20 rounded-lg text-[9px] font-black uppercase tracking-wider flex items-center gap-1 transition-all"
                >
                  <Trash2 size={11} />
                  <span>Clear Layout</span>
                </button>
              </div>
            )}

            <button
              onClick={handleSave}
              disabled={isSaved}
              className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider flex items-center gap-1 transition-all shadow-md ${
                isSaved 
                  ? 'bg-emerald-600/20 text-emerald-500 border border-emerald-500/20 cursor-default'
                  : 'bg-indigo-600 text-white hover:bg-indigo-500 border border-indigo-400 shadow-indigo-600/20'
              }`}
            >
              <Save size={11} />
              <span>{isLocked ? (isSaved ? 'Attendance Saved' : 'Save Attendance') : (isSaved ? 'Plan Saved' : 'Save Plan')}</span>
            </button>
          </div>
        </div>

        {/* --- MAIN DESIGN SEATING BOARD --- */}
        <div className="bg-slate-950 border border-slate-800 rounded-3xl p-6 overflow-x-auto shadow-2xl relative min-h-[450px] flex-1">
          
          {/* Suspended Day Lockout Overlay */}
          {suspendedReason && (
            <div className="absolute inset-0 z-[60] bg-slate-950/40 backdrop-blur-[2px] flex items-center justify-center p-6 text-center rounded-3xl">
              <div className="bg-slate-900 border border-slate-700 p-6 rounded-2xl shadow-2xl max-w-sm space-y-3">
                <div className="w-12 h-12 bg-rose-500/10 text-rose-500 rounded-full flex items-center justify-center mx-auto border border-rose-500/20">
                  {suspendedReason === 'examination_day' ? <FileText size={24} className="text-emerald-500" /> : <Ban size={24} />}
                </div>
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-wider">Attendance Disabled</h3>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Marking functions suspended for this date due to: <span className="text-rose-400 font-bold uppercase tracking-wider">{suspendedReason.replace('_', ' ')}</span>.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Header Info Banner */}
          <div className="mb-6 flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <CalendarDays className="text-indigo-400" size={16} />
              <div>
                <h4 className="text-white text-xs font-black uppercase tracking-wider">Attendance Desk</h4>
                <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest">{formattedDate}</p>
              </div>
            </div>
            
            {/* Colored status legends */}
            <div className="flex gap-3">
              {[
                { label: 'P', color: 'bg-emerald-500' },
                { label: 'A', color: 'bg-rose-500' },
                { label: 'T', color: 'bg-amber-500' },
                { label: 'E', color: 'bg-indigo-500' }
              ].map(item => (
                <div key={item.label} className="flex items-center gap-1">
                  <div className={`w-2 h-2 rounded-full ${item.color}`} />
                  <span className="text-[8px] font-black text-slate-500">{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* THE CANVAS / BOARD VIEWPORT */}
          <div className="relative w-full h-[520px] rounded-2xl bg-slate-900/10 border border-slate-800 shadow-inner">
            
            <div 
              ref={canvasRef}
              onClick={() => setSelectedItemId(null)}
              onMouseMove={handleCanvasMouseMove}
              onTouchMove={handleCanvasTouchMove}
              onMouseUp={handleMouseUp}
              onTouchEnd={handleMouseUp}
              className="w-full h-full relative select-none canvas-background"
              style={{
                backgroundColor: '#0b0f19',
                backgroundImage: 'radial-gradient(rgba(99, 102, 241, 0.08) 1.5px, transparent 1.5px)',
                backgroundSize: '24px 24px',
                transform: `scale(${scale})`,
                transformOrigin: 'center'
              }}
            >
                {/* Furniture elements */}
                {furniture.map((item) => {
                  const size = getItemSize(item);
                  const isSelected = selectedItemId === item.id;
                  
                  // For seat/chair assignment
                  const student = item.studentId ? getStudentById(item.studentId) : null;
                  const status = student ? attendanceData[student.id] : undefined;

                  return (
                    <div
                      key={item.id}
                      onMouseEnter={() => {
                        setHoveredItemId(item.id);
                        if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
                        hoverTimerRef.current = setTimeout(() => {
                          setActiveHoveredItemId(item.id);
                        }, 2000);
                      }}
                      onMouseLeave={() => {
                        setHoveredItemId(null);
                        setActiveHoveredItemId(null);
                        if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
                      }}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => handleCanvasDrop(e, item.id)}
                      onMouseDown={(e) => handleItemMouseDown(e, item)}
                      onTouchStart={(e) => handleItemTouchStart(e, item)}
                      onClick={(e) => e.stopPropagation()}
                      className={`absolute group cursor-move transition-shadow duration-200 ${
                        isSelected ? 'ring-2 ring-indigo-500 ring-offset-2 ring-offset-slate-950 rounded-lg' : ''
                      }`}
                      style={{
                        left: `${(item.x / 800) * 100}%`,
                        top: `${(item.y / 600) * 100}%`,
                        width: `${size.w}px`,
                        height: `${size.h}px`,
                        transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`,
                        zIndex: isSelected ? 50 : (item.type === 'chair' ? 30 : 20),
                      }}
                    >
                      {/* Interactive Seat Model */}
                      {item.type === 'chair' ? (
                        <div className="w-full h-full relative flex flex-col items-center justify-center">
                          {/* Seat visual model cushion */}
                          <div 
                            className={`w-9 h-9 rounded-xl border-t-2 transition-all flex flex-col items-center justify-center p-0.5 relative ${
                              student 
                                ? 'bg-slate-800 border-t-indigo-500 border-x-slate-700 border-b-slate-700 shadow-md' 
                                : 'bg-yellow-600 border-t-yellow-500 border-x-yellow-700 border-b-yellow-700 border-dashed hover:bg-yellow-500'
                            }`}
                          >
                            {student ? (
                              <div 
                                className="w-full h-full flex flex-col items-center justify-between"
                                style={{ transform: `rotate(${-item.rotation}deg)` }}
                              >
                                <div className="relative mt-0.5">
                                  {student.avatar ? (
                                    <img src={student.avatar} alt="" className={`w-5 h-5 rounded-full object-cover border ${status ? getStatusColor(status) : 'border-slate-600'}`} referrerPolicy="no-referrer" />
                                  ) : (
                                    <div className={`w-5 h-5 rounded-full flex items-center justify-center font-black text-[8px] ${status ? getStatusColor(status) : 'bg-slate-700 text-slate-300'}`}>
                                      {student.name.charAt(0)}
                                    </div>
                                  )}
                                  {status && (
                                    <span className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border border-slate-900 text-[6px] font-black flex items-center justify-center ${status === 'absent' ? 'bg-rose-600 text-white' : getStatusColor(status)}`}>
                                      {status === 'absent' ? <X size={8} /> : status.charAt(0).toUpperCase()}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[7px] font-black truncate w-full text-center leading-none mb-0.5 text-slate-100">{student.name.split(' ')[0]}</p>
                                {/* Hover mark absent button */}
                                {isLocked && activeHoveredItemId === item.id && !draggedItemId && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onMarkAttendance(student.id, 'absent');
                                    }}
                                    className="absolute -top-1 -right-1 bg-rose-600 text-white rounded-full p-0.5 shadow-lg z-[100]"
                                  >
                                    <X size={8} />
                                  </button>
                                )}
                              </div>
                            ) : (
                              <div 
                                className="flex flex-col items-center opacity-30 group-hover:opacity-100 transition-opacity"
                                style={{ transform: `rotate(${-item.rotation}deg)` }}
                              >
                                <UserPlus size={10} className="text-indigo-400" />
                              </div>
                            )}

                            {/* Backrest architectural handle line */}
                            <div className="absolute -bottom-1 left-2 right-2 h-1 bg-slate-700 rounded-full opacity-40" />
                          </div>

                           {/* Quick Student Assignment float control on hover in design mode */}
                          {!isLocked && !student && (activeHoveredItemId === item.id) && !draggedItemId && (
                            <div 
                              className="absolute z-[9999] bottom-12 left-1/2 bg-slate-950 border border-indigo-500/50 p-2.5 rounded-2xl shadow-2xl w-52 flex flex-col gap-2"
                              style={{ 
                                transform: `translateX(-50%) rotate(${-item.rotation}deg)`,
                                transformOrigin: 'bottom center'
                              }}
                              onMouseDown={(e) => e.stopPropagation()}
                            >
                              <div className="flex items-center gap-1 border-b border-slate-800 pb-1.5 mb-1 justify-between">
                                <div className="flex items-center gap-1">
                                  <UserPlus size={10} className="text-indigo-400 shrink-0" />
                                  <span className="text-[8px] font-black uppercase text-indigo-300 tracking-wider">Quick Assign</span>
                                </div>
                                <span className="text-[7px] text-slate-500 bg-slate-900 px-1 py-0.5 rounded font-black">{unassignedStudents.length} left</span>
                              </div>

                              {/* Large Modal Trigger Shortcut */}
                              <button
                                onMouseDown={(e) => {
                                  e.stopPropagation();
                                  setSelectedItemId(item.id);
                                  setIsAssignModalOpen(true);
                                }}
                                className="w-full flex items-center justify-center gap-1.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-[8px] font-black text-white uppercase tracking-wider rounded-lg shadow transition-all border border-indigo-400/30"
                              >
                                <Search size={9} />
                                <span>Choose In Large Pop-up</span>
                              </button>
                            </div>
                          )}

                          {/* Quick Mark Attendance float control on hover */}
                          {isLocked && student && !suspendedReason && (activeHoveredItemId === item.id) && !draggedItemId && (
                            <div 
                              className="absolute z-[9999] bottom-[44px] left-1/2 bg-slate-950 border border-indigo-500/30 p-3 rounded-2xl shadow-2xl w-56 flex flex-col gap-2.5"
                              style={{ 
                                transform: `translateX(-50%) rotate(${-item.rotation}deg)`,
                                transformOrigin: 'bottom center'
                              }}
                              onMouseDown={(e) => e.stopPropagation()}
                            >
                              {/* Student Detail row with Larger Photo */}
                              <div className="flex items-center gap-3 border-b border-slate-850 pb-2">
                                <div className="relative shrink-0">
                                  {student.avatar ? (
                                    <img 
                                      src={student.avatar} 
                                      alt="" 
                                      className={`w-12 h-12 rounded-full object-cover border-2 shadow-md ${status ? getStatusColor(status) : 'border-slate-700'}`} 
                                      referrerPolicy="no-referrer" 
                                    />
                                  ) : (
                                    <div className={`w-12 h-12 rounded-full flex items-center justify-center font-black text-sm border-2 ${status ? getStatusColor(status) : 'bg-slate-800 text-slate-300 border-slate-700'}`}>
                                      {student.name.charAt(0)}
                                    </div>
                                  )}
                                  {status && (
                                    <span className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full border border-slate-950 text-[7px] font-black flex items-center justify-center shadow ${getStatusColor(status)}`}>
                                      {status.charAt(0).toUpperCase()}
                                    </span>
                                  )}
                                </div>
                                <div className="min-w-0 flex-1 leading-tight">
                                  <h4 className="text-xs font-black text-white truncate" title={student.name}>
                                    {student.name}
                                  </h4>
                                  <span className={`text-[8px] font-black uppercase tracking-wider ${status ? 'text-indigo-400' : 'text-slate-500'}`}>
                                    {status ? status : 'Unmarked'}
                                  </span>
                                </div>
                              </div>

                              {/* Attendance Option Buttons and Unseat */}
                              <div className="flex flex-col gap-1.5">
                                <div className="flex items-center justify-between px-0.5">
                                  <span className="text-[7px] font-black uppercase tracking-widest text-slate-500">Attendance status</span>
                                  <span className="text-[7px] font-bold text-slate-600">Click or key</span>
                                </div>
                                <div className="flex gap-1">
                                  {[
                                    { key: 'present', label: 'P', color: 'bg-emerald-600 hover:bg-emerald-500 hover:scale-105 active:scale-95 text-white', name: 'Present' },
                                    { key: 'absent', label: 'A', color: 'bg-rose-600 hover:bg-rose-500 hover:scale-105 active:scale-95 text-white', name: 'Absent' },
                                    { key: 'tardy', label: 'T', color: 'bg-amber-600 hover:bg-amber-500 hover:scale-105 active:scale-95 text-white', name: 'Tardy' },
                                    { key: 'excused', label: 'E', color: 'bg-blue-600 hover:bg-blue-500 hover:scale-105 active:scale-95 text-white', name: 'Excused' }
                                  ].map(st => (
                                    <button
                                      key={st.key}
                                      onMouseDown={(e) => { e.stopPropagation(); onMarkAttendance(student.id, st.key as any); }}
                                      className={`flex-1 flex flex-col items-center justify-center py-1.5 rounded-lg border border-slate-900 shadow transition-all ${st.color} ${status === st.key ? 'ring-2 ring-white ring-offset-1 ring-offset-slate-950 font-black' : 'opacity-85'}`}
                                      title={`Mark ${st.name} (${st.label})`}
                                    >
                                      <span className="text-[10px] font-black">{st.label}</span>
                                      <span className="text-[5px] font-bold uppercase tracking-wider text-white/70">{st.key.substring(0, 3)}</span>
                                    </button>
                                  ))}
                                  
                                  {/* Unseat button */}
                                  <button 
                                    onMouseDown={(e) => { e.stopPropagation(); handleAssignStudentToChair(item.id, undefined); }}
                                    className="w-8 flex flex-col items-center justify-center py-1.5 rounded-lg bg-rose-950/40 text-rose-400 border border-rose-500/20 hover:bg-rose-900 hover:text-white transition-all hover:scale-105"
                                    title="Unseat Student"
                                  >
                                    <span className="text-[10px] font-black">X</span>
                                    <span className="text-[5px] font-bold uppercase tracking-wider text-rose-400/70">Unseat</span>
                                  </button>
                                </div>

                                {/* Interactive keyboard hint */}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        // Render standard Furniture SVGs
                        <div className="w-full h-full select-none pointer-events-none">
                          {renderFurnitureSVG(item.type, isSelected)}
                          {item.label && (
                            <span 
                              className="absolute bottom-1.5 left-1/2 text-[7px] font-black uppercase text-slate-500 tracking-wider bg-slate-950/80 px-1 rounded-sm leading-none"
                              style={{ transform: `translateX(-50%) rotate(${-item.rotation}deg)` }}
                            >
                              {item.label}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Small Quick Action rotation overlay for selected item */}
                      {isSelected && !draggedItemId && (
                        <div className="absolute -top-6 -right-6 flex gap-1 z-50 bg-slate-950 border border-slate-800 p-0.5 rounded-md shadow-lg">
                          <button onMouseDown={(e) => handleRotateFurniture(e, item.id)} className="p-1 hover:bg-slate-800 rounded text-indigo-400" title="Rotate (45°)"><RotateCw size={10} /></button>
                          <button onMouseDown={(e) => handleDuplicateFurniture(e, item)} className="p-1 hover:bg-slate-800 rounded text-indigo-400" title="Duplicate"><Copy size={10} /></button>
                          <button onMouseDown={(e) => handleDeleteFurniture(e, item.id)} className="p-1 hover:bg-slate-800 rounded text-rose-400" title="Delete"><Trash2 size={10} /></button>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* BOARD / FRONT OF ROOM ORIENTATION LABEL */}
                <div className="absolute bottom-12 left-1/2 -translate-x-1/2 flex flex-col items-center opacity-40 pointer-events-none">
                  <span className="text-[8px] font-black uppercase tracking-[0.4em] text-slate-500 mb-1">Board / Front of Classroom</span>
                  <div className="w-48 h-1 bg-slate-800 rounded-full shadow-inner" />
                </div>
              </div>
            </div>

          {/* FOOTER CONTROLS PANEL: Contextual editor based on selected item */}
          {!isLocked && (
            <div className="mt-4 bg-slate-900/40 border border-slate-800 rounded-2xl p-4 shadow-md">
              <AnimatePresence mode="wait">
                {mode === 'furniture' && selectedFurnitureItem ? (
                  <motion.div 
                    key="controls-active"
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 5 }}
                    className="flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3">
                      <div className="bg-indigo-600/10 text-indigo-400 px-3 py-1.5 rounded-xl border border-indigo-500/20 text-xs font-black uppercase tracking-wider">
                        {selectedFurnitureItem.type.replace('_', ' ')}
                      </div>
                      <div>
                        <input 
                          type="text"
                          value={selectedFurnitureItem.label || ''}
                          onChange={(e) => {
                            setFurniture(prev => prev.map(f => f.id === selectedFurnitureItem.id ? { ...f, label: e.target.value } : f));
                            setIsSaved(false);
                          }}
                          placeholder="Label (e.g. Group A Table)..."
                          className="bg-slate-950 border border-slate-800 focus:border-indigo-500/50 rounded-xl px-3 py-1 text-xs text-white placeholder-slate-600 focus:ring-0 w-44"
                        />
                      </div>
                      {/* Layer depth buttons */}
                      <div className="flex items-center gap-1 bg-slate-950 p-0.5 rounded-xl border border-slate-800">
                        <button 
                          onClick={(e) => handleLayerArrange(e, selectedFurnitureItem.id, 'front')} 
                          className="p-1 text-[8px] font-black text-slate-400 hover:text-white uppercase px-2 hover:bg-slate-800 rounded"
                          title="Bring to Front"
                        >
                          Bring Front
                        </button>
                        <button 
                          onClick={(e) => handleLayerArrange(e, selectedFurnitureItem.id, 'back')} 
                          className="p-1 text-[8px] font-black text-slate-400 hover:text-white uppercase px-2 hover:bg-slate-800 rounded"
                          title="Send to Back"
                        >
                          Send Back
                        </button>
                      </div>

                      {/* Resize sliders for adjustable furniture types */}
                      {['desk', 'desk_double', 'table_round', 'table_long', 'teachers_desk', 'bookshelf', 'whiteboard'].includes(selectedFurnitureItem.type) && (
                        <div className="flex items-center gap-3 border-l border-slate-800/80 pl-3">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[8px] font-black text-slate-500 uppercase">Width:</span>
                            <input 
                              type="range"
                              min={selectedFurnitureItem.type === 'whiteboard' ? 60 : 20}
                              max={400}
                              step={5}
                              value={selectedFurnitureItem.width || getItemSize(selectedFurnitureItem).w}
                              onChange={(e) => {
                                const val = parseInt(e.target.value);
                                setFurniture(prev => prev.map(f => f.id === selectedFurnitureItem.id ? { ...f, width: val } : f));
                                setIsSaved(false);
                              }}
                              className="w-16 h-1 bg-slate-800 rounded appearance-none cursor-pointer accent-indigo-500"
                            />
                            <span className="text-[8px] font-mono text-slate-400 w-8">
                              {selectedFurnitureItem.width || getItemSize(selectedFurnitureItem).w}px
                            </span>
                          </div>
                          
                          <div className="flex items-center gap-1.5">
                            <span className="text-[8px] font-black text-slate-500 uppercase">Height:</span>
                            <input 
                              type="range"
                              min={selectedFurnitureItem.type === 'whiteboard' ? 4 : 15}
                              max={300}
                              step={5}
                              value={selectedFurnitureItem.height || getItemSize(selectedFurnitureItem).h}
                              onChange={(e) => {
                                const val = parseInt(e.target.value);
                                setFurniture(prev => prev.map(f => f.id === selectedFurnitureItem.id ? { ...f, height: val } : f));
                                setIsSaved(false);
                              }}
                              className="w-16 h-1 bg-slate-800 rounded appearance-none cursor-pointer accent-indigo-500"
                            />
                            <span className="text-[8px] font-mono text-slate-400 w-8">
                              {selectedFurnitureItem.height || getItemSize(selectedFurnitureItem).h}px
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Seat-Specific Student Assignment control */}
                    {selectedFurnitureItem.type === 'chair' && (
                      <div className="flex items-center gap-3 bg-slate-950 p-2 rounded-2xl border border-slate-800/80">
                        <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider">Assign Student:</span>
                        {selectedFurnitureItem.studentId ? (
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-indigo-300">{getStudentById(selectedFurnitureItem.studentId)?.name}</span>
                            <button 
                              onClick={() => setIsAssignModalOpen(true)}
                              className="bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 p-1.5 rounded-xl text-[9px] font-black px-2 uppercase tracking-wide transition-all"
                            >
                              Change
                            </button>
                            <button 
                              onClick={() => handleAssignStudentToChair(selectedFurnitureItem.id, undefined)}
                              className="bg-rose-950 hover:bg-rose-900 border border-rose-500/30 text-rose-400 p-1.5 rounded-xl text-[9px] font-black px-2 uppercase tracking-wide transition-all"
                            >
                              Unseat
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 relative">
                            {/* Large modal trigger button */}
                            <button
                              onClick={() => setIsAssignModalOpen(true)}
                              className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 border border-indigo-400/30 text-white px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md"
                            >
                              <UserPlus size={12} />
                              <span>Select Student...</span>
                            </button>

                            {/* Fallback search box for convenience */}
                            <div className="flex items-center gap-1.5 bg-slate-900 px-2.5 py-1 rounded-xl border border-slate-850">
                              <Search size={10} className="text-slate-500" />
                              <input 
                                type="text" 
                                placeholder="Quick filter..." 
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="bg-transparent border-none p-0 focus:ring-0 text-[10px] w-20 text-white placeholder-slate-600"
                              />
                            </div>

                            {/* Float Dropdown results */}
                            {searchQuery && (
                              <div className="absolute bottom-12 right-0 w-52 bg-slate-950 border border-slate-800 rounded-xl shadow-2xl z-[80] p-1.5 max-h-44 overflow-y-auto custom-scrollbar">
                                {filteredUnassignedStudents.length === 0 ? (
                                  <p className="text-[9px] font-bold text-slate-600 text-center py-2">No unassigned matching</p>
                                ) : (
                                  filteredUnassignedStudents.map(student => (
                                    <button
                                      key={student.id}
                                      onClick={() => {
                                        handleAssignStudentToChair(selectedFurnitureItem.id, student.id);
                                        setSearchQuery('');
                                      }}
                                      className="w-full text-left p-1.5 text-[10px] font-bold text-slate-300 hover:bg-indigo-600 hover:text-white rounded-lg transition-all"
                                    >
                                      {student.name}
                                    </button>
                                  ))
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Delete / Remove Seating/Furniture Element Button */}
                    <button
                      onClick={(e) => handleDeleteFurniture(e as any, selectedFurnitureItem.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-600/15 text-rose-400 hover:bg-rose-600/25 hover:text-rose-300 border border-rose-500/20 hover:border-rose-500/40 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md ml-auto"
                      title="Delete Selected Seating/Furniture Element"
                    >
                      <Trash2 size={12} />
                      <span>Delete Item</span>
                    </button>
                  </motion.div>
                ) : (
                  <motion.div 
                    key="controls-idle"
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 5 }}
                    className="flex items-center gap-2.5 text-[10px] text-slate-500 font-bold"
                  >
                    <Info size={12} className="text-indigo-400" />
                    <span>
                      FURNITURE STUDIO: Select any furniture item to customize label, rotate, duplicate or assign students. Click assets or templates to design!
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

        </div>
      </div>

      {/* LARGE SEATING NAME SELECTOR POP-UP MODAL */}
      <AnimatePresence>
        {isAssignModalOpen && selectedFurnitureItem && (
          <div 
            className="fixed inset-0 z-[100] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
            onMouseDown={() => {
              setIsAssignModalOpen(false);
              setModalSearchQuery('');
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-lg p-6 shadow-2xl flex flex-col max-h-[80vh] relative"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-850 pb-3.5 mb-4">
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                    <UserPlus size={16} className="text-indigo-400" />
                    <span>Select Student to Seat</span>
                  </h3>
                  <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-wider font-bold">
                    Assigning to Chair: <span className="text-indigo-400 font-black">{selectedFurnitureItem.label || "Student Desk"}</span>
                  </p>
                </div>
                <button
                  onClick={() => {
                    setIsAssignModalOpen(false);
                    setModalSearchQuery('');
                  }}
                  className="p-1.5 hover:bg-slate-800 rounded-full text-slate-400 hover:text-white transition-all"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Search input bar */}
              <div className="relative mb-4">
                <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search students by name..."
                  value={modalSearchQuery}
                  onChange={(e) => setModalSearchQuery(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500/50 rounded-xl pl-10 pr-10 py-2.5 text-xs text-white placeholder-slate-500 focus:ring-0 font-bold"
                  autoFocus
                />
                {modalSearchQuery && (
                  <button
                    onClick={() => setModalSearchQuery('')}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[9px] font-black uppercase text-slate-500 hover:text-indigo-400"
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* Quick status line */}
              <div className="flex items-center justify-between text-[8px] font-black uppercase text-slate-500 mb-2 px-1 tracking-widest">
                <span>Available Students List</span>
                <span>{classroom.students.filter(s => s.name.toLowerCase().includes(modalSearchQuery.toLowerCase())).length} total</span>
              </div>

              {/* Student Scrollable list area */}
              <div className="flex-1 overflow-y-auto custom-scrollbar p-0.5 space-y-4">
                {/* 1. Unassigned Students group */}
                <div>
                  <h4 className="text-[8px] font-black text-indigo-400 uppercase tracking-widest mb-2 px-1">Unassigned Students</h4>
                  {classroom.students.filter(s => !furniture.some(f => f.studentId === s.id)).filter(s => s.name.toLowerCase().includes(modalSearchQuery.toLowerCase())).length === 0 ? (
                    <p className="text-[10px] text-slate-500 font-bold italic text-center py-4 bg-slate-950/20 rounded-xl border border-dashed border-slate-850">
                      No unassigned students match your search
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {classroom.students
                        .filter(s => !furniture.some(f => f.studentId === s.id))
                        .filter(s => s.name.toLowerCase().includes(modalSearchQuery.toLowerCase()))
                        .map(student => (
                          <button
                            key={student.id}
                            onClick={() => {
                              handleAssignStudentToChair(selectedFurnitureItem.id, student.id);
                              setIsAssignModalOpen(false);
                              setModalSearchQuery('');
                            }}
                            className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-950/40 border border-slate-850 hover:bg-indigo-600/10 hover:border-indigo-500/40 text-left transition-all group"
                          >
                            <div className="shrink-0">
                              {student.avatar ? (
                                <img src={student.avatar} alt="" className="w-7 h-7 rounded-full object-cover border border-slate-800" referrerPolicy="no-referrer" />
                              ) : (
                                <div className="w-7 h-7 rounded-full bg-slate-800 group-hover:bg-indigo-950 flex items-center justify-center font-black text-[10px] text-slate-300 group-hover:text-indigo-300">
                                  {student.name.charAt(0)}
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-black text-slate-100 group-hover:text-white truncate">{student.name}</p>
                              <p className="text-[8px] font-bold text-slate-500 group-hover:text-indigo-400 uppercase tracking-wider">Unassigned</p>
                            </div>
                          </button>
                        ))}
                    </div>
                  )}
                </div>

                {/* 2. Already assigned group */}
                <div>
                  <h4 className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-2 mt-2 px-1">Already Seated (Assigning moves them)</h4>
                  {classroom.students.filter(s => furniture.some(f => f.studentId === s.id)).filter(s => s.name.toLowerCase().includes(modalSearchQuery.toLowerCase())).length === 0 ? (
                    <p className="text-[10px] text-slate-500 font-bold italic text-center py-4 bg-slate-950/20 rounded-xl border border-dashed border-slate-850">
                      No seated students match your search
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {classroom.students
                        .filter(s => furniture.some(f => f.studentId === s.id))
                        // Hide student currently assigned to this desk
                        .filter(s => s.id !== selectedFurnitureItem.studentId)
                        .filter(s => s.name.toLowerCase().includes(modalSearchQuery.toLowerCase()))
                        .map(student => {
                          const currentSeat = furniture.find(f => f.studentId === student.id);
                          return (
                            <button
                              key={student.id}
                              onClick={() => {
                                handleAssignStudentToChair(selectedFurnitureItem.id, student.id);
                                setIsAssignModalOpen(false);
                                setModalSearchQuery('');
                              }}
                              className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-950/10 border border-slate-900 hover:bg-indigo-950/20 hover:border-indigo-500/30 text-left transition-all group opacity-70 hover:opacity-100"
                            >
                              <div className="shrink-0">
                                {student.avatar ? (
                                  <img src={student.avatar} alt="" className="w-7 h-7 rounded-full object-cover border border-slate-800" referrerPolicy="no-referrer" />
                                ) : (
                                  <div className="w-7 h-7 rounded-full bg-slate-800 flex items-center justify-center font-black text-[10px] text-slate-400">
                                    {student.name.charAt(0)}
                                  </div>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-slate-300 group-hover:text-white truncate">{student.name}</p>
                                <p className="text-[8px] font-bold text-indigo-400 uppercase tracking-wider truncate">
                                  Seated at: {currentSeat?.label || "Desk"}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                    </div>
                  )}
                </div>
              </div>

              {/* Action buttons footer */}
              <div className="border-t border-slate-850 pt-4 mt-4 flex items-center justify-between">
                {selectedFurnitureItem.studentId ? (
                  <button
                    onClick={() => {
                      handleAssignStudentToChair(selectedFurnitureItem.id, undefined);
                      setIsAssignModalOpen(false);
                      setModalSearchQuery('');
                    }}
                    className="px-4 py-2 bg-rose-950/40 text-rose-400 hover:bg-rose-900 hover:text-white border border-rose-500/20 rounded-xl text-xs font-black uppercase tracking-wider transition-all"
                  >
                    Unseat Current Student
                  </button>
                ) : (
                  <div />
                )}
                <button
                  onClick={() => {
                    setIsAssignModalOpen(false);
                    setModalSearchQuery('');
                  }}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-black uppercase tracking-wider transition-all"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Embedded CSS Scrollbar and touch rules */}
      <style dangerouslySetInnerHTML={{ __html: `
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
          height: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(15, 23, 42, 0.1);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(99, 102, 241, 0.2);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(99, 102, 241, 0.4);
        }
      `}} />
    </div>
  );
}
