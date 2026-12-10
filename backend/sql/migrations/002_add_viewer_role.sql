-- Adds a read-only membership role without changing existing memberships.
ALTER TABLE user_hospital_memberships
  MODIFY COLUMN role ENUM('Hospital Admin', 'Hospital Manager', 'Department Manager', 'Staff', 'Viewer') NOT NULL DEFAULT 'Staff';
