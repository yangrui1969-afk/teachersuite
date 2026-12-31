export const safeStorage = {
  getItem: (key: string): string | null => {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      console.warn(`safeStorage.setItem failed for key "${key}":`, e);
      if (key === 'tm_classes') {
        try {
          // Attempt self-healing: strip out heavy student avatars to recover storage space
          const classrooms = JSON.parse(value);
          if (Array.isArray(classrooms)) {
            const pruned = classrooms.map((classroom: any) => {
              if (classroom && Array.isArray(classroom.students)) {
                return {
                  ...classroom,
                  students: classroom.students.map((student: any) => {
                    if (student && student.avatar) {
                      const { avatar, ...studentWithoutAvatar } = student;
                      return studentWithoutAvatar;
                    }
                    return student;
                  })
                };
              }
              return classroom;
            });
            localStorage.setItem(key, JSON.stringify(pruned));
            console.warn("Self-healed: saved classroom data after stripping heavy avatar images.");
          }
        } catch (innerErr) {
          console.error("Self-healing failed to recover storage space:", innerErr);
        }
      }
    }
  },
  removeItem: (key: string): void => {
    try {
      localStorage.removeItem(key);
    } catch (e) {}
  }
};
