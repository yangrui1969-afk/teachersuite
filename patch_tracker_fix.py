import re

with open('src/components/UserManagement.tsx', 'r') as f:
    content = f.read()

helper = """const getTrackerInfo = (config: SchoolYearConfig) => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const getDays = (startStr: string) => {
    const start = new Date(startStr);
    if (start > today) return 0;
    let days = 0;
    let curr = new Date(start);
    while (curr <= today) {
      const day = curr.getDay();
      if (day !== 0 && day !== 6) {
        days++;
      }
      curr.setDate(curr.getDate() + 1);
    }
    return days;
  };

  const getTermInfo = (termName: string, startStr?: string, endStr?: string) => {
    if (startStr && endStr) {
        const start = new Date(startStr);
        const end = new Date(endStr);
        if (today >= start && today <= end) {
            const days = getDays(startStr);
            return { term: termName, days, weeks: Math.ceil(days / 5) };
        }
    }
    return null;
  };

  return getTermInfo('Term 1', config.term1Start, config.term1End) ||
         getTermInfo('Term 2', config.term2Start, config.term2End) ||
         getTermInfo('Term 3', config.term3Start, config.term3End);
};

export default function UserManagement({ schoolYearConfigs = [], onUpdateSchoolYearConfigs }: UserManagementProps) {"""

content = content.replace("export default function UserManagement({ schoolYearConfigs = [], onUpdateSchoolYearConfigs }: UserManagementProps) {", helper)

with open('src/components/UserManagement.tsx', 'w') as f:
    f.write(content)
