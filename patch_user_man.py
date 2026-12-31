with open('src/components/UserManual.tsx', 'r') as f:
    content = f.read()

old_steps = """      steps: [
        "Navigate to the 'User Management' tab (Admin/Staff only).",
        "View the list of registered personnel in your school registry.",
        "Update roles (Teacher, Staff, Admin, System Admin) to control access to specific modules.",
        "Authorized personnel can log in from any school laptop and see synchronized school data.",
        "Manage device authorizations for a secure multi-device environment."
      ],"""

new_steps = """      steps: [
        "Navigate to the 'User Management' tab (Admin/Staff only).",
        "View the list of registered personnel, assign Faculty IDs, and update employment records.",
        "Update roles (Teacher, Staff, Admin, System Admin) to control access to specific modules.",
        "Upload Official Logos (School Logo, DepEd Logo) for reports and official transcripts.",
        "Manage device authorizations for a secure multi-device environment."
      ],"""

content = content.replace(old_steps, new_steps)

with open('src/components/UserManual.tsx', 'w') as f:
    f.write(content)
