CREATE TABLE IF NOT EXISTS equipment (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  serial_number VARCHAR(100) NOT NULL UNIQUE,
  category ENUM('MRI','Ventilator','ECG','X-Ray','Other') NOT NULL,
  location VARCHAR(150) NOT NULL,
  department VARCHAR(150) NOT NULL,
  status ENUM('Available','In Use','Under Maintenance') DEFAULT 'Available',
  maintenance_due DATE,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_status (status),
  INDEX idx_maintenance_due (maintenance_due)
);
