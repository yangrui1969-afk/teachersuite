import re

with open('src/components/UserManagement.tsx', 'r') as f:
    content = f.read()

target = """                        await setDoc(doc(db, 'settings', 'school_profile'), {
                          schoolYearConfigs: schoolYearConfigs,
                          updatedAt: serverTimestamp()
                        }, { merge: true });"""

replacement = """                        const activeConfig = schoolYearConfigs.find(c => c.isDefault) || schoolYearConfigs[0];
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
                        }, { merge: true });"""

content = content.replace(target, replacement)

with open('src/components/UserManagement.tsx', 'w') as f:
    f.write(content)
