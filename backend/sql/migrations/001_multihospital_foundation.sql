-- Forward-only additive foundation. Apply only to an isolated development database first.
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  platform_role ENUM('Super Admin', 'User') NOT NULL DEFAULT 'User',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hospitals (
  id INT AUTO_INCREMENT PRIMARY KEY,
  hospital_code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(200) NOT NULL,
  hospital_type VARCHAR(100) NULL,
  address VARCHAR(255) NULL,
  city VARCHAR(100) NULL,
  state VARCHAR(100) NULL,
  country VARCHAR(100) NULL,
  postal_code VARCHAR(30) NULL,
  contact_number VARCHAR(50) NULL,
  official_email VARCHAR(254) NULL,
  website VARCHAR(255) NULL,
  logo_url VARCHAR(500) NULL,
  time_zone VARCHAR(64) NOT NULL DEFAULT 'UTC',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS departments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  hospital_id INT NOT NULL,
  department_code VARCHAR(50) NOT NULL,
  name VARCHAR(150) NOT NULL,
  manager_user_id INT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_departments_hospital_code (hospital_id, department_code),
  UNIQUE KEY uq_departments_hospital_id (hospital_id, id),
  CONSTRAINT fk_departments_hospital FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE RESTRICT,
  CONSTRAINT fk_departments_manager FOREIGN KEY (manager_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS user_hospital_memberships (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  hospital_id INT NOT NULL,
  department_id INT NULL,
  role ENUM('Hospital Admin', 'Hospital Manager', 'Department Manager', 'Staff') NOT NULL DEFAULT 'Staff',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_membership_user_hospital (user_id, hospital_id),
  KEY idx_membership_hospital_role (hospital_id, role, is_active),
  CONSTRAINT fk_membership_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_membership_hospital FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE RESTRICT,
  CONSTRAINT fk_membership_department FOREIGN KEY (hospital_id, department_id) REFERENCES departments(hospital_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash CHAR(64) PRIMARY KEY,
  user_id INT NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_sessions_user_expiry (user_id, expires_at),
  KEY idx_sessions_expiry (expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS auth_login_attempts (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  bucket_hash CHAR(64) NOT NULL,
  attempted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_login_attempts_bucket_time (bucket_hash, attempted_at)
);

CREATE TABLE IF NOT EXISTS wards (
  id INT AUTO_INCREMENT PRIMARY KEY,
  hospital_id INT NOT NULL,
  department_id INT NOT NULL,
  ward_code VARCHAR(50) NOT NULL,
  name VARCHAR(150) NOT NULL,
  floor VARCHAR(50) NULL,
  ward_type VARCHAR(100) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_wards_hospital_code (hospital_id, ward_code),
  UNIQUE KEY uq_wards_hospital_id (hospital_id, id),
  CONSTRAINT fk_wards_department FOREIGN KEY (hospital_id, department_id) REFERENCES departments(hospital_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS beds (
  id INT AUTO_INCREMENT PRIMARY KEY,
  hospital_id INT NOT NULL,
  department_id INT NOT NULL,
  ward_id INT NOT NULL,
  bed_number VARCHAR(50) NOT NULL,
  bed_type VARCHAR(100) NULL,
  status ENUM('Available', 'Occupied', 'Reserved', 'Cleaning', 'Under Maintenance', 'Out of Service') NOT NULL DEFAULT 'Available',
  notes TEXT NULL,
  last_status_updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_beds_ward_number (hospital_id, ward_id, bed_number),
  UNIQUE KEY uq_beds_hospital_id (hospital_id, id),
  KEY idx_beds_hospital_status (hospital_id, status),
  KEY idx_beds_hospital_department (hospital_id, department_id),
  CONSTRAINT fk_beds_department FOREIGN KEY (hospital_id, department_id) REFERENCES departments(hospital_id, id) ON DELETE RESTRICT,
  CONSTRAINT fk_beds_ward FOREIGN KEY (hospital_id, ward_id) REFERENCES wards(hospital_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS bed_status_history (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  hospital_id INT NOT NULL,
  bed_id INT NOT NULL,
  changed_by_user_id INT NULL,
  previous_status ENUM('Available', 'Occupied', 'Reserved', 'Cleaning', 'Under Maintenance', 'Out of Service') NULL,
  new_status ENUM('Available', 'Occupied', 'Reserved', 'Cleaning', 'Under Maintenance', 'Out of Service') NOT NULL,
  note VARCHAR(500) NULL,
  changed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_bed_history_hospital_bed (hospital_id, bed_id, changed_at),
  CONSTRAINT fk_bed_history_bed FOREIGN KEY (hospital_id, bed_id) REFERENCES beds(hospital_id, id) ON DELETE RESTRICT,
  CONSTRAINT fk_bed_history_user FOREIGN KEY (changed_by_user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- Keep these changes separate because TiDB validates each ALTER against the current schema.
-- Each step is independently checked so a missing-checksum retry can resume safely.
ALTER TABLE equipment ADD COLUMN hospital_id INT NULL;

ALTER TABLE equipment ADD UNIQUE KEY uq_equipment_hospital_id (hospital_id, id);

ALTER TABLE equipment ADD KEY idx_equipment_hospital_status (hospital_id, status);

ALTER TABLE equipment ADD CONSTRAINT fk_equipment_hospital
  FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE RESTRICT;

ALTER TABLE equipment MODIFY COLUMN status
  ENUM('Available', 'In Use', 'Under Maintenance', 'Out of Service') NULL DEFAULT 'Available';

CREATE TABLE IF NOT EXISTS equipment_status_history (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  hospital_id INT NOT NULL,
  equipment_id INT NOT NULL,
  changed_by_user_id INT NULL,
  previous_status ENUM('Available', 'In Use', 'Under Maintenance', 'Out of Service') NULL,
  new_status ENUM('Available', 'In Use', 'Under Maintenance', 'Out of Service') NOT NULL,
  note VARCHAR(500) NULL,
  changed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_equipment_history_hospital_item (hospital_id, equipment_id, changed_at),
  CONSTRAINT fk_equipment_history_equipment FOREIGN KEY (hospital_id, equipment_id) REFERENCES equipment(hospital_id, id) ON DELETE RESTRICT,
  CONSTRAINT fk_equipment_history_user FOREIGN KEY (changed_by_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS maintenance_tasks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  hospital_id INT NOT NULL,
  equipment_id INT NOT NULL,
  department_id INT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NULL,
  priority ENUM('Low', 'Medium', 'High', 'Critical') NOT NULL DEFAULT 'Medium',
  assigned_user_id INT NULL,
  scheduled_date DATE NOT NULL,
  completed_at DATETIME NULL,
  status ENUM('Scheduled', 'In Progress', 'Completed', 'Cancelled') NOT NULL DEFAULT 'Scheduled',
  notes TEXT NULL,
  created_by_user_id INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_tasks_hospital_status_date (hospital_id, status, scheduled_date),
  KEY idx_tasks_hospital_department (hospital_id, department_id),
  CONSTRAINT fk_tasks_equipment FOREIGN KEY (hospital_id, equipment_id) REFERENCES equipment(hospital_id, id) ON DELETE RESTRICT,
  CONSTRAINT fk_tasks_department FOREIGN KEY (hospital_id, department_id) REFERENCES departments(hospital_id, id) ON DELETE RESTRICT,
  CONSTRAINT fk_tasks_assignee FOREIGN KEY (assigned_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_tasks_creator FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  hospital_id INT NULL,
  actor_user_id INT NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(100) NOT NULL,
  entity_id VARCHAR(100) NULL,
  details JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_audit_hospital_time (hospital_id, created_at),
  KEY idx_audit_actor_time (actor_user_id, created_at),
  CONSTRAINT fk_audit_hospital FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE RESTRICT,
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
);
