import re

with open('src/components/UserManagement.tsx', 'r') as f:
    content = f.read()

target = "{(config.isDefault || (!config.isDefault && idx === 0)) && ("

replacement = "{((config.isDefault) || (!schoolYearConfigs.some(c => c.isDefault) && idx === 0)) && ("

content = content.replace(target, replacement)

target2 = "{!(config.isDefault || (!config.isDefault && idx === 0)) && ("
replacement2 = "{!((config.isDefault) || (!schoolYearConfigs.some(c => c.isDefault) && idx === 0)) && ("

content = content.replace(target2, replacement2)

target3 = "const tracker = (config.isDefault || (!config.isDefault && idx === 0)) ? getTrackerInfo(config) : null;"
replacement3 = "const tracker = ((config.isDefault) || (!schoolYearConfigs.some(c => c.isDefault) && idx === 0)) ? getTrackerInfo(config) : null;"

content = content.replace(target3, replacement3)

with open('src/components/UserManagement.tsx', 'w') as f:
    f.write(content)
