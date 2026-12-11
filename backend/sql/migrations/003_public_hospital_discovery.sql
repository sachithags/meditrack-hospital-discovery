-- Additive public hospital discovery, affordability, bed freshness, and 4-state equipment availability schema.
-- Preserves all existing tables and rows (including hospitals and legacy equipment) without destructive DDL.

CREATE TABLE IF NOT EXISTS verification_sources (
  id INT AUTO_INCREMENT PRIMARY KEY,
  source_code VARCHAR(80) NOT NULL UNIQUE,
  name VARCHAR(200) NOT NULL,
  source_type ENUM('Hospital Portal', 'Official Tariff', 'Government Directory', 'Manual Audit', 'API Integration') NOT NULL,
  default_freshness_hours INT NOT NULL DEFAULT 12,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hospital_profiles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  hospital_id INT NOT NULL UNIQUE,
  slug VARCHAR(200) NOT NULL UNIQUE,
  ownership_type ENUM('Government', 'Private', 'Trust', 'Charitable') NOT NULL,
  emergency_24x7 TINYINT(1) NOT NULL DEFAULT 0,
  maternity_ready TINYINT(1) NOT NULL DEFAULT 0,
  has_icu TINYINT(1) NOT NULL DEFAULT 0,
  has_nicu TINYINT(1) NOT NULL DEFAULT 0,
  has_diagnostics TINYINT(1) NOT NULL DEFAULT 0,
  has_blood_bank TINYINT(1) NOT NULL DEFAULT 0,
  schemes_accepted JSON NULL,
  contact_confirmation_note VARCHAR(500) NULL,
  verification_source_id INT NULL,
  verification_status ENUM('Verified', 'Unverified', 'Expired') NOT NULL DEFAULT 'Unverified',
  last_verified_at DATETIME NULL,
  expires_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_profiles_ownership (ownership_type, emergency_24x7, maternity_ready),
  KEY idx_profiles_source (verification_source_id),
  CONSTRAINT fk_profiles_hospital FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE RESTRICT,
  CONSTRAINT fk_profiles_source FOREIGN KEY (verification_source_id) REFERENCES verification_sources(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS hospital_locations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  hospital_id INT NOT NULL UNIQUE,
  address_line VARCHAR(255) NULL,
  locality VARCHAR(150) NOT NULL,
  city VARCHAR(100) NOT NULL,
  district VARCHAR(100) NULL,
  state VARCHAR(100) NOT NULL,
  pin_code VARCHAR(10) NOT NULL,
  latitude DECIMAL(10, 7) NULL,
  longitude DECIMAL(10, 7) NULL,
  is_verified_address TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_locations_city_pin (city, pin_code),
  KEY idx_locations_locality (locality),
  KEY idx_locations_geo (latitude, longitude),
  CONSTRAINT fk_locations_hospital FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS hospital_services (
  id INT AUTO_INCREMENT PRIMARY KEY,
  hospital_id INT NOT NULL,
  service_code VARCHAR(80) NOT NULL,
  service_name VARCHAR(150) NOT NULL,
  service_group ENUM('Specialty', 'Maternity', 'Emergency', 'Critical Care', 'Diagnostics') NOT NULL,
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  is_24x7 TINYINT(1) NOT NULL DEFAULT 0,
  verification_source_id INT NULL,
  verification_status ENUM('Verified', 'Unverified', 'Expired') NOT NULL DEFAULT 'Unverified',
  last_verified_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_hospital_service_code (hospital_id, service_code),
  KEY idx_services_group_avail (service_group, is_available),
  KEY idx_services_source (verification_source_id),
  CONSTRAINT fk_services_hospital FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE RESTRICT,
  CONSTRAINT fk_services_source FOREIGN KEY (verification_source_id) REFERENCES verification_sources(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS hospital_beds (
  id INT AUTO_INCREMENT PRIMARY KEY,
  hospital_id INT NOT NULL,
  bed_category ENUM('General ward', 'Private room', 'ICU', 'NICU', 'Maternity', 'Emergency', 'Pediatric') NOT NULL,
  total_beds INT NULL,
  occupied_beds INT NULL,
  available_beds INT NULL,
  availability_status ENUM('Available — verified', 'Limited availability — verified', 'Currently full — verified', 'Call hospital to confirm', 'Information unavailable', 'Verification expired') NOT NULL DEFAULT 'Call hospital to confirm',
  verification_source_id INT NULL,
  verification_status ENUM('Verified', 'Unverified', 'Expired') NOT NULL DEFAULT 'Unverified',
  last_updated_at DATETIME NULL,
  expires_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_hospital_bed_category (hospital_id, bed_category),
  KEY idx_hospital_beds_status (availability_status, expires_at),
  KEY idx_hospital_beds_source (verification_source_id),
  CONSTRAINT fk_hospital_beds_hospital FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE RESTRICT,
  CONSTRAINT fk_hospital_beds_source FOREIGN KEY (verification_source_id) REFERENCES verification_sources(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS bed_availability_updates (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  hospital_id INT NOT NULL,
  hospital_bed_id INT NOT NULL,
  bed_category ENUM('General ward', 'Private room', 'ICU', 'NICU', 'Maternity', 'Emergency', 'Pediatric') NOT NULL,
  total_beds INT NULL,
  occupied_beds INT NULL,
  available_beds INT NULL,
  availability_status ENUM('Available — verified', 'Limited availability — verified', 'Currently full — verified', 'Call hospital to confirm', 'Information unavailable', 'Verification expired') NOT NULL,
  verification_source_id INT NULL,
  recorded_by_user_id INT NULL,
  recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_bed_updates_hospital_time (hospital_id, recorded_at),
  KEY idx_bed_updates_bed (hospital_bed_id),
  KEY idx_bed_updates_source (verification_source_id),
  KEY idx_bed_updates_user (recorded_by_user_id),
  CONSTRAINT fk_bed_updates_hospital FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE RESTRICT,
  CONSTRAINT fk_bed_updates_bed FOREIGN KEY (hospital_bed_id) REFERENCES hospital_beds(id) ON DELETE RESTRICT,
  CONSTRAINT fk_bed_updates_source FOREIGN KEY (verification_source_id) REFERENCES verification_sources(id) ON DELETE SET NULL,
  CONSTRAINT fk_bed_updates_user FOREIGN KEY (recorded_by_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS treatment_prices (
  id INT AUTO_INCREMENT PRIMARY KEY,
  hospital_id INT NOT NULL,
  treatment_name VARCHAR(200) NOT NULL,
  category ENUM('Maternity', 'Critical Care', 'Diagnostics', 'Consultation', 'Room', 'Surgery', 'Other') NOT NULL,
  min_cost_inr INT NOT NULL,
  max_cost_inr INT NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  included_services JSON NULL,
  excluded_services JSON NULL,
  verification_source_id INT NULL,
  verification_status ENUM('Verified', 'Unverified', 'Expired') NOT NULL DEFAULT 'Unverified',
  last_verified_at DATETIME NULL,
  expires_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_prices_hospital_cat (hospital_id, category),
  KEY idx_prices_min_inr (min_cost_inr),
  KEY idx_prices_source (verification_source_id),
  CONSTRAINT fk_prices_hospital FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE RESTRICT,
  CONSTRAINT fk_prices_source FOREIGN KEY (verification_source_id) REFERENCES verification_sources(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS equipment_availability (
  id INT AUTO_INCREMENT PRIMARY KEY,
  hospital_id INT NOT NULL,
  equipment_id INT NULL,
  equipment_name VARCHAR(150) NOT NULL,
  modality ENUM('MRI', 'CT Scanner', 'X-Ray', 'Ultrasound', 'ECG', 'Ventilator', 'Infusion Pump', 'Defibrillator', 'Dialysis Machine', 'Anaesthesia Workstation', 'Patient Monitor', 'NICU Equipment') NOT NULL,
  department VARCHAR(150) NOT NULL,
  exists_at_hospital TINYINT(1) NOT NULL DEFAULT 1,
  is_operational TINYINT(1) NULL,
  is_available_for_patient_use TINYINT(1) NULL,
  access_state ENUM('available_for_patient_use', 'operational', 'exists_at_hospital', 'unverified') NOT NULL DEFAULT 'unverified',
  verification_source_id INT NULL,
  verification_status ENUM('Verified', 'Unverified', 'Expired') NOT NULL DEFAULT 'Unverified',
  last_verified_at DATETIME NULL,
  expires_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_equip_avail_hospital_mod (hospital_id, modality),
  KEY idx_equip_avail_state (access_state),
  KEY idx_equip_avail_equip (equipment_id),
  KEY idx_equip_avail_source (verification_source_id),
  CONSTRAINT fk_equip_avail_hospital FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE RESTRICT,
  CONSTRAINT fk_equip_avail_equipment FOREIGN KEY (equipment_id) REFERENCES equipment(id) ON DELETE SET NULL,
  CONSTRAINT fk_equip_avail_source FOREIGN KEY (verification_source_id) REFERENCES verification_sources(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS availability_history (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  hospital_id INT NOT NULL,
  domain ENUM('Profile', 'Beds', 'Equipment', 'Pricing', 'Services') NOT NULL,
  entity_ref VARCHAR(120) NULL,
  previous_state VARCHAR(120) NULL,
  new_state VARCHAR(120) NOT NULL,
  verification_source_id INT NULL,
  verification_status ENUM('Verified', 'Unverified', 'Expired') NOT NULL,
  verified_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_avail_history_hospital_time (hospital_id, verified_at),
  KEY idx_avail_history_source (verification_source_id),
  CONSTRAINT fk_avail_history_hospital FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE RESTRICT,
  CONSTRAINT fk_avail_history_source FOREIGN KEY (verification_source_id) REFERENCES verification_sources(id) ON DELETE SET NULL
);

