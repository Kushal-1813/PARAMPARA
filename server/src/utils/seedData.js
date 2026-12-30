const { User } = require('../models/User');
const { Project } = require('../models/Project');
const { Handover } = require('../models/Handover');
const { ProjectTask } = require('../models/ProjectTask');
const { ProjectIssue } = require('../models/ProjectIssue');
const { ProjectModule } = require('../models/ProjectModule');
const { Dependency } = require('../models/Dependency');
const { ReadinessAssessment } = require('../models/ReadinessAssessment');
const { AssessmentQuestion } = require('../models/AssessmentQuestion');
const { ActivityLog } = require('../models/ActivityLog');
const { evaluateCompleteness } = require('../services/completenessService');
const { calculateReadinessScore } = require('../services/readinessScoreService');
const { detectKnowledgeGaps } = require('../services/riskDetectionService');
const { createVersionSnapshot } = require('../services/handoverVersionService');

async function seedDemoData(defaultPassword) {
  if (!defaultPassword || defaultPassword.length < 8) {
    throw new Error('SEED_DEFAULT_PASSWORD must be at least 8 characters.');
  }

  const existingUsers = await User.countDocuments();
  if (existingUsers > 0) {
    console.log('[Seed] Database already contains users; skipping demo seed.');
    return;
  }

  const passwordHash = await User.hashPassword(defaultPassword);

  const [admin, outgoing, incoming] = await User.insertMany([
    {
      name: 'Aarav Mehta',
      email: 'admin@parampara.dev',
      passwordHash,
      role: 'admin',
      jobTitle: 'Project Lead',
      department: 'Computer Science',
      organization: 'BMS Institute of Technology & Management',
      graduationYear: '2025',
      fieldsOfInterest: ['System Design', 'Full-Stack Web Development', 'Project Architecture'],
      onboardingCompleted: true,
      bio: 'Organizes the shared project library, team assignments, and handover quality.',
      skills: ['System Design', 'Project Planning', 'Hardware & Software'],
    },
    {
      name: 'Priya Sharma',
      email: 'outgoing@parampara.dev',
      passwordHash,
      role: 'outgoing_dev',
      jobTitle: 'Project Builder',
      department: 'Electronics and Communication',
      phone: '+91 98450 11223',
      organization: 'BMS Institute of Technology & Management',
      graduationYear: '2026',
      fieldsOfInterest: ['Embedded Systems', 'IoT & Sensors', 'Web Development'],
      onboardingCompleted: true,
      bio: 'Shares complete build notes, code guides, and part lists before moving to new work.',
      skills: ['ESP32', 'C++', 'MongoDB', 'Express.js', 'React.js', 'Node.js'],
    },
    {
      name: 'Rohan Kulkarni',
      email: 'incoming@parampara.dev',
      passwordHash,
      role: 'incoming_dev',
      jobTitle: 'Developer',
      department: 'Mechanical',
      organization: 'BMS Institute of Technology & Management',
      graduationYear: '2027',
      fieldsOfInterest: ['Robotics & Control', 'Web Development', 'CAD & Prototyping'],
      onboardingCompleted: true,
      bio: 'Picks up previously built projects, studies docs, and ships planned upgrades.',
      skills: ['JavaScript', 'React.js', 'Python', 'Electronics'],
    },
  ]);

  const nextWeek = new Date(Date.now() + 7 * 86400000);
  const nextMonth = new Date(Date.now() + 30 * 86400000);

  const [weatherProject, botProject, billingProject, irrigationProject, ecgProject, cncProject] =
    await Project.insertMany([
    {
      title: 'Smart Weather & Air Quality Station',
      code: 'ELX-101',
      domain: 'electronics',
      yearLabel: '2026',
      description:
        'Low-cost IoT weather node that reads temperature, humidity, barometric pressure, and PM2.5/gas levels and streams readings to a live dashboard.',
      objectives:
        'Track hyper-local air quality reliably outdoors and provide historical CSV exports with threshold alerts.',
      codeDescription: `FIRMWARE (firmware/weather_node.ino — ESP32 / C++):
1. Initializes BME280 (I2C pins SDA=21, SCL=22) and MQ-135 analog gas sensor (GPIO 34).
2. Connects to Wi-Fi and publishes a JSON payload every 30 seconds via MQTT topic "weather/node1".
3. Uses deep sleep (esp_deep_sleep_start) between readings to save battery power.
4. Calibrates MQ-135 baseline resistance (R0) automatically on first boot.

BACKEND & DASHBOARD (server/ + web/):
- Node.js MQTT listener writes incoming JSON packets to MongoDB collection "readings".
- React dashboard polls /api/readings/latest and plots 24-hour trends.`,
      upgradeIdeas: [
        'Add a 5V solar panel + LiFePO4 battery charging module for full outdoor autonomy',
        'Replace Wi-Fi with LoRaWAN (SX1278) for 2–5 km long-range coverage',
        'Send WhatsApp / Telegram push alerts when PM2.5 exceeds safe limits',
        'Design a 3D-printed IP65 weatherproof enclosure with Stevenson screen vents',
      ],
      components: [
        {
          name: 'ESP32 DevKit V1 (30-pin)',
          category: 'electronic',
          quantity: 1,
          unitCost: 420,
          currency: 'INR',
          vendorName: 'Robu.in',
          purchaseUrl: 'https://robu.in/product/esp32-devkit-v1/',
          notes: 'Main Wi-Fi + Bluetooth microcontroller; 3.3V logic.',
        },
        {
          name: 'BME280 Temp / Humidity / Pressure Sensor',
          category: 'sensor',
          quantity: 1,
          unitCost: 340,
          currency: 'INR',
          vendorName: 'Robu.in',
          purchaseUrl: 'https://robu.in/product/bme280-digital-sensor-module/',
          notes: 'I2C address 0x76; connect to 3.3V (avoid 5V).',
        },
        {
          name: 'MQ-135 Air Quality Gas Sensor',
          category: 'sensor',
          quantity: 1,
          unitCost: 145,
          currency: 'INR',
          vendorName: 'Amazon India',
          purchaseUrl: 'https://www.amazon.in/',
          notes: 'Use a voltage divider (1kΩ/2kΩ) on analog output for ESP32 3.3V pin.',
        },
        {
          name: '0.96" SSD1306 OLED Display (I2C)',
          category: 'electronic',
          quantity: 1,
          unitCost: 210,
          currency: 'INR',
          vendorName: 'Local Electronics Market (SP Road)',
          purchaseUrl: '',
          notes: 'Shares I2C bus with BME280 (address 0x3C).',
        },
        {
          name: 'TP4056 USB-C Li-Ion Charging Module + 18650 Cell',
          category: 'electronic',
          quantity: 1,
          unitCost: 280,
          currency: 'INR',
          vendorName: 'ElectronicsComp.com',
          purchaseUrl: 'https://www.electronicscomp.com/',
          notes: 'Includes over-charge/discharge protection.',
        },
      ],
      literatureSurvey: [
        {
          title: 'Low-Cost IoT Air Quality Monitoring Network Using ESP32 and MQTT',
          authors: 'R. Kumar, S. Patel',
          year: '2024',
          venue: 'IEEE Sensors Letters',
          url: 'https://ieeexplore.ieee.org/',
          summary: 'Compares calibration drift of MQ-series gas sensors against reference stations and proposes deep-sleep polling intervals.',
        },
        {
          title: 'Energy-Aware Telemetry Framing for Battery-Powered Weather Nodes',
          authors: 'M. Al-Hassan, J. Lin',
          year: '2023',
          venue: 'Journal of Embedded Systems',
          url: 'https://scholar.google.com/',
          summary: 'Demonstrates up to 4.2x longer battery life by batching BME280 readings before Wi-Fi wakeups.',
        },
      ],
      startDate: new Date('2026-08-10'),
      endDate: nextMonth,
      status: 'completed',
      priority: 'high',
      progress: 78,
      technologies: ['ESP32', 'C++', 'Arduino IDE', 'MQTT', 'Node.js', 'React.js', 'MongoDB'],
      repositoryUrl: 'https://github.com/example/smart-weather-station',
      createdBy: admin._id,
      outgoingDeveloper: outgoing._id,
      incomingDeveloper: null, // Available for a new builder to adopt!
      teamMembers: ['Priya Sharma', 'Karthik Rao', 'Ananya Nair'],
      previousHolderContact: {
        fullName: 'Priya Sharma',
        email: 'outgoing@parampara.dev',
        phone: '+91 98450 11223',
        institution: 'BMS Institute of Technology & Management',
        department: 'Electronics & Product Engineering',
        availability: 'Mon–Fri, 6:00 PM – 8:30 PM IST (Call / WhatsApp / Email)',
      },
    },
    {
      title: 'Automated Line-Following Cargo Bot',
      code: 'MEC-201',
      domain: 'mechanical',
      yearLabel: '2026',
      description:
        'Compact 4-wheel differential-drive rover built on an aluminum frame to carry small loads up to 2 kg along taped floor paths.',
      objectives:
        'Achieve smooth cornering at 0.6 m/s, safe obstacle stopping, and simple modular payload swaps.',
      codeDescription: `MECHANICAL DESIGN (cad/chassis_v2.step):
- Laser-cut 3mm 6061 aluminum deck (260mm x 180mm) with slotted mounts for motors and battery tray.
- 4x 12V 200RPM metal gear DC motors coupled with 65mm rubber-grip wheels.
- Low center of gravity battery bay positioned directly above the rear axle to improve traction.

CONTROL LOGIC (controller/rover_pid.ino):
1. Reads 5-channel IR array on pins D2–D6 to calculate line error (-4 to +4).
2. Computes proportional-derivative steering output (Kp=18, Kd=9) for smooth turns.
3. Reads HC-SR04 ultrasonic sensor every 100ms; halts motors immediately if obstacle < 18 cm.
4. L298N H-bridge receives PWM speed on ENA/ENB pins.`,
      upgradeIdeas: [
        'Add closed-loop wheel encoders for exact distance & speed measurement',
        'Upgrade ultrasonic sensor to VL53L0X Time-of-Flight laser or 2D LiDAR',
        'Build an auto-docking contact charger pad at the home station',
        'Add load-cell weight sensor to reject overweight payloads safely',
      ],
      components: [
        {
          name: '3mm 6061 Aluminum Chassis Plate (Laser Cut)',
          category: 'mechanical',
          quantity: 1,
          unitCost: 650,
          currency: 'INR',
          vendorName: 'Local Metal Fabrication Shop',
          purchaseUrl: '',
          notes: 'CAD drawing stored in cad/chassis_v2.dxf; M3 mounting holes.',
        },
        {
          name: '12V 200RPM Metal Gear DC Motor + L-Bracket',
          category: 'actuator',
          quantity: 4,
          unitCost: 390,
          currency: 'INR',
          vendorName: 'Robu.in',
          purchaseUrl: 'https://robu.in/',
          notes: 'Torque rated ~3.5 kg-cm; buy matched gear ratio.',
        },
        {
          name: 'L298N Dual H-Bridge Motor Driver',
          category: 'electronic',
          quantity: 2,
          unitCost: 165,
          currency: 'INR',
          vendorName: 'Robu.in',
          purchaseUrl: 'https://robu.in/',
          notes: 'Remove 5V jumper when driving external 12V supply.',
        },
        {
          name: '5-Channel IR Line Follower Sensor Array',
          category: 'sensor',
          quantity: 1,
          unitCost: 195,
          currency: 'INR',
          vendorName: 'Quartz Components',
          purchaseUrl: 'https://quartzcomponents.com/',
          notes: 'Mount ~12–15 mm above floor surface for best contrast.',
        },
        {
          name: 'M3 Brass Standoffs, Bearings & Fastener Kit',
          category: 'mechanical',
          quantity: 1,
          unitCost: 320,
          currency: 'INR',
          vendorName: 'Local Hardware Store',
          purchaseUrl: '',
          notes: 'Stainless steel lock nuts prevent vibration loosening.',
        },
      ],
      literatureSurvey: [
        {
          title: 'PID Tuning Strategies for Differential-Drive Autonomous Rovers',
          authors: 'A. Verma, N. Rao',
          year: '2024',
          venue: 'International Journal of Robotics',
          url: 'https://scholar.google.com/',
          summary: 'Evaluates proportional-derivative response curves on sharp 90-degree turns using 5-channel IR sensor arrays.',
        },
        {
          title: 'Lightweight Aluminum Chassis Optimization for Small Cargo Bots',
          authors: 'K. Takahashi',
          year: '2022',
          venue: 'ASME Mechanism Design Review',
          url: 'https://scholar.google.com/',
          summary: 'Analyzes center-of-gravity placement and motor torque margins for payloads up to 2.5 kg.',
        },
      ],
      startDate: new Date('2026-07-01'),
      endDate: new Date(Date.now() + 20 * 86400000),
      status: 'active',
      priority: 'medium',
      progress: 62,
      technologies: ['SolidWorks', 'Arduino', 'C++', 'PID Control', 'DC Motors', 'L298N'],
      repositoryUrl: 'https://github.com/example/cargo-rover-v2',
      createdBy: admin._id,
      outgoingDeveloper: outgoing._id,
      incomingDeveloper: null, // Available for a new builder to adopt!
      teamMembers: ['Priya Sharma', 'Vikram Joshi', 'Siddharth Hegde', 'Neha Gupta'],
      previousHolderContact: {
        fullName: 'Priya Sharma',
        email: 'outgoing@parampara.dev',
        phone: '+91 98450 11223',
        institution: 'BMS Institute of Technology & Management',
        department: 'Mechanical & Robotics Lab',
        availability: 'Weekdays after 5:30 PM IST',
      },
    },
    {
      title: 'Cloud Billing Portal',
      code: 'PRM-103',
      domain: 'software',
      yearLabel: '2026',
      description:
        'Full-stack MERN web app that tracks usage metering, generates monthly invoices, and manages subscription plan changes.',
      objectives:
        'Maintain accurate metering pipelines, reliable webhook handling, and downloadable invoice summaries.',
      codeDescription: `BACKEND (server/src/):
- Express REST API structured into routes -> controllers -> services -> Mongoose models.
- HTTP-only JWT cookie authentication middleware verifies active session on protected routes.
- Role guards restrict admin-only mutations while scoping project actions to assigned builders.

FRONTEND (client/src/):
- React 18 + Vite + native CSS token system (no CSS framework overhead).
- AuthContext loads /api/auth/me on mount; central fetch wrapper sends credentials automatically.`,
      upgradeIdeas: [
        'Add exponential retry backoff + dead-letter queue for failed webhooks',
        'Generate downloadable PDF invoices directly from billing records',
        'Send automated usage-threshold email alerts before billing cycle ends',
        'Add multi-currency display toggle on customer invoice summaries',
      ],
      components: [
        {
          name: 'MongoDB Atlas (Free M0 / Shared Cluster)',
          category: 'software',
          quantity: 1,
          unitCost: 0,
          currency: 'INR',
          vendorName: 'MongoDB Atlas',
          purchaseUrl: 'https://www.mongodb.com/atlas',
          notes: 'Primary database named "parampara".',
        },
        {
          name: 'Render / Railway Node.js Hosting',
          category: 'software',
          quantity: 1,
          unitCost: 0,
          currency: 'INR',
          vendorName: 'Render',
          purchaseUrl: 'https://render.com/',
          notes: 'Free hobby tier suitable for demos and testing.',
        },
      ],
      literatureSurvey: [
        {
          title: 'Idempotent Webhook Processing Patterns in Distributed Billing Systems',
          authors: 'D. Chen, E. Morales',
          year: '2024',
          venue: 'ACM Queue',
          url: 'https://queue.acm.org/',
          summary: 'Outlines deduplication keys and exponential retry backoff to prevent double-billing during network spikes.',
        },
        {
          title: 'Mitigating XSS Token Theft via HTTP-Only SameSite Cookies',
          authors: 'OWASP Foundation',
          year: '2025',
          venue: 'OWASP Cheat Sheet Series',
          url: 'https://cheatsheetseries.owasp.org/',
          summary: 'Compares cookie-based JWT storage against localStorage for modern single-page web applications.',
        },
      ],
      startDate: new Date('2026-09-01'),
      endDate: nextMonth,
      status: 'handover_in_progress',
      priority: 'high',
      progress: 84,
      technologies: ['MongoDB', 'Express.js', 'React.js', 'Node.js', 'Vite'],
      repositoryUrl: 'https://github.com/example/cloud-billing-portal',
      createdBy: admin._id,
      outgoingDeveloper: outgoing._id,
      incomingDeveloper: incoming._id,
      teamMembers: ['Rohan Kulkarni', 'Priya Sharma', 'Meera Krishnan'],
      previousHolderContact: {
        fullName: 'Priya Sharma',
        email: 'outgoing@parampara.dev',
        phone: '+91 98450 11223',
        institution: 'BMS Institute of Technology & Management',
        department: 'Software Engineering',
        availability: 'Email anytime · Replies within 24 hours',
      },
    },
    {
      title: 'Solar Smart Irrigation Controller',
      code: 'IOT-301',
      domain: 'iot_robotics',
      yearLabel: '2026',
      description:
        'Automated soil-moisture watering controller powered by a small solar panel and relay-driven water pump to prevent over-watering.',
      objectives:
        'Read soil humidity accurately, run watering schedules only below set thresholds, and log daily pump runtimes.',
      codeDescription: `FIRMWARE (src/irrigation.ino — Arduino Nano):
- Reads capacitive soil moisture sensor on A0 every 10 minutes.
- Applies hysteresis (ON below 32%, OFF above 55%) to avoid rapid relay chattering.
- Drives 5V single-channel relay module connected to 12V submersible pump.`,
      upgradeIdeas: [
        'Add rain forecast API check to skip watering before rainfall',
        'Support 4 independent watering zones with solenoid valves',
        'Log soil moisture history over Wi-Fi using ESP8266/ESP32',
      ],
      components: [
        {
          name: 'Capacitive Soil Moisture Sensor v1.2',
          category: 'sensor',
          quantity: 2,
          unitCost: 110,
          currency: 'INR',
          vendorName: 'Robu.in',
          purchaseUrl: 'https://robu.in/',
          notes: 'Corrosion-resistant compared to resistive probes.',
        },
        {
          name: '6V 5W Mini Solar Panel',
          category: 'electronic',
          quantity: 1,
          unitCost: 390,
          currency: 'INR',
          vendorName: 'Amazon India',
          purchaseUrl: 'https://www.amazon.in/',
          notes: 'Pair with charge controller & 18650 pack.',
        },
        {
          name: '12V Mini Submersible Water Pump',
          category: 'actuator',
          quantity: 1,
          unitCost: 240,
          currency: 'INR',
          vendorName: 'Local Hardware Store',
          purchaseUrl: '',
          notes: 'Keep intake filter clear of soil debris.',
        },
      ],
      literatureSurvey: [
        {
          title: 'Closed-Loop Soil Moisture Irrigation Using Capacitive Probes',
          authors: 'P. Nair, H. Deshmukh',
          year: '2023',
          venue: 'Precision Agriculture Tech',
          url: 'https://scholar.google.com/',
          summary: 'Shows 34% lower water consumption compared to fixed-timer irrigation setups.',
        },
        {
          title: 'Solar-Harvesting Power Budgets for Field Microcontrollers',
          authors: 'L. Gomez',
          year: '2024',
          venue: 'IEEE GreenTech Conference',
          url: 'https://ieeexplore.ieee.org/',
          summary: 'Details sizing rules for mini solar panels and sleep-duty cycles under partial shade.',
        },
      ],
      startDate: new Date('2026-10-01'),
      endDate: new Date(Date.now() + 60 * 86400000),
      status: 'active',
      priority: 'medium',
      progress: 37,
      technologies: ['Arduino Nano', 'C++', 'Capacitive Sensors', 'Relay Module', 'Solar'],
      repositoryUrl: 'https://github.com/example/solar-irrigation',
      createdBy: admin._id,
      outgoingDeveloper: null, // Both null so "No one has opted" renders visibly!
      incomingDeveloper: null,
      teamMembers: ['Arjun Desai', 'Divya Menon'],
    },
    {
      title: 'ECG Arrhythmia Detection Model',
      code: 'RES-401',
      domain: 'research',
      yearLabel: '2025',
      description:
        'Machine learning pipeline that preprocesses 1-lead ECG signals, extracts R-peak intervals, and classifies 5 heartbeat arrhythmia classes.',
      objectives:
        'Reach >94% macro-F1 on MIT-BIH benchmark data while keeping inference fast enough for edge hardware.',
      codeDescription: `PIPELINE (notebooks/ + src/):
1. Bandpass filter (0.5–40 Hz) removes baseline wander and powerline noise.
2. Pan-Tompkins peak detector slices beats around each R-peak (180 samples/beat).
3. Compact 1D-CNN trained in PyTorch exports cleanly to ONNX for CPU inference.`,
      upgradeIdeas: [
        'Quantize trained ONNX model to INT8 for Raspberry Pi Zero deployment',
        'Add Grad-CAM style saliency plot highlighting abnormal waveform segments',
        'Build a simple browser CSV uploader for quick waveform inspection',
      ],
      components: [
        {
          name: 'MIT-BIH Arrhythmia Open Dataset',
          category: 'software',
          quantity: 1,
          unitCost: 0,
          currency: 'INR',
          vendorName: 'PhysioNet',
          purchaseUrl: 'https://physionet.org/content/mitdb/1.0.0/',
          notes: 'Standard 48 half-hour ECG recordings.',
        },
        {
          name: 'AD8232 Single-Lead ECG Sensor Kit',
          category: 'sensor',
          quantity: 1,
          unitCost: 620,
          currency: 'INR',
          vendorName: 'Quartz Components',
          purchaseUrl: 'https://quartzcomponents.com/',
          notes: 'Optional hardware kit for live demo capture (non-medical).',
        },
      ],
      literatureSurvey: [
        {
          title: 'ECG Heartbeat Classification: A Deep Transferable Representation',
          authors: 'M. Kachuee, S. Fazeli, M. Sarrafzadeh',
          year: '2018',
          venue: 'IEEE ICHI',
          url: 'https://arxiv.org/abs/1805.00794',
          summary: 'Benchmarks 1D residual CNNs across 5 heartbeat classes on MIT-BIH with strong cross-patient accuracy.',
        },
        {
          title: 'A Real-Time QRS Detection Algorithm (Pan-Tompkins)',
          authors: 'J. Pan, W. J. Tompkins',
          year: '1985',
          venue: 'IEEE Transactions on Biomedical Engineering',
          url: 'https://ieeexplore.ieee.org/',
          summary: 'Classic low-complexity bandpass, derivative, and squaring pipeline for reliable R-peak detection.',
        },
      ],
      startDate: new Date('2025-11-12'),
      endDate: new Date(Date.now() + 35 * 86400000),
      status: 'active',
      priority: 'high',
      progress: 54,
      technologies: ['Python', 'PyTorch', 'SciPy', 'NumPy', 'ONNX', 'Jupyter'],
      repositoryUrl: 'https://github.com/example/ecg-arrhythmia-cnn',
      createdBy: admin._id,
      outgoingDeveloper: outgoing._id,
      incomingDeveloper: null,
      teamMembers: ['Priya Sharma', 'Tanvi Bhat', 'Rahul Verma'],
      previousHolderContact: {
        fullName: 'Priya Sharma',
        email: 'outgoing@parampara.dev',
        phone: '+91 98450 11223',
        institution: 'BMS Institute of Technology & Management',
        department: 'Signal Processing & AI Lab',
        availability: 'Sat–Sun, 11:00 AM – 4:00 PM IST',
      },
    },
    {
      title: '3-Axis Desktop CNC Pen Plotter',
      code: 'MEC-302',
      domain: 'mechanical',
      yearLabel: '2026',
      description:
        'Low-cost belt-driven desktop plotter using 2020 aluminum extrusions, NEMA-17 stepper motors, and GRBL firmware to draw SVG vector art accurately.',
      objectives:
        'Maintain ±0.2 mm repeatability over an A4 plotting area and convert SVG files straight to G-code.',
      codeDescription: `MOTION & FIRMWARE:
- CoreXY belt geometry driven by 2x NEMA-17 steppers + A4988 drivers on CNC Shield V3.
- Arduino Uno runs GRBL v1.1 with pen lift mapped to PWM servo (M3/M5 commands).
- Python helper script converts SVG paths to clean G-code and streams over USB serial.`,
      upgradeIdeas: [
        'Swap pen holder for a low-power laser engraving head (with safety shielding)',
        'Add limit switches on X/Y axes for automatic homing at startup',
        'Build a drag-and-drop web UI to preview G-code toolpaths before drawing',
      ],
      components: [
        {
          name: '2020 V-Slot Aluminum Extrusion Kit (500mm)',
          category: 'mechanical',
          quantity: 4,
          unitCost: 260,
          currency: 'INR',
          vendorName: 'Robu.in',
          purchaseUrl: 'https://robu.in/',
          notes: 'Rigid frame bars with corner brackets & T-nuts.',
        },
        {
          name: 'NEMA-17 Stepper Motor (1.5A, 4.2 kg-cm)',
          category: 'actuator',
          quantity: 2,
          unitCost: 680,
          currency: 'INR',
          vendorName: 'Robu.in',
          purchaseUrl: 'https://robu.in/',
          notes: 'Requires 12V 5A regulated power supply.',
        },
        {
          name: 'Arduino Uno + CNC Shield V3 + A4988 Drivers',
          category: 'electronic',
          quantity: 1,
          unitCost: 590,
          currency: 'INR',
          vendorName: 'ElectronicsComp.com',
          purchaseUrl: 'https://www.electronicscomp.com/',
          notes: 'Tune Vref potentiometer on A4988 carefully before powering motors.',
        },
      ],
      literatureSurvey: [
        {
          title: 'CoreXY Belt Routing Kinematics and Tensioning Analysis',
          authors: 'I. E. Moyer',
          year: '2012',
          venue: 'MIT Media Lab Notes',
          url: 'https://corexy.com/',
          summary: 'Original mathematical formulation explaining stationary-motor X/Y coupling for lower moving mass.',
        },
        {
          title: 'Open-Source GRBL Motion Control Evaluation on 8-bit Microcontrollers',
          authors: 'S. Jeon, G. Chamitoff',
          year: '2023',
          venue: 'Mechatronics Open Review',
          url: 'https://scholar.google.com/',
          summary: 'Measures acceleration look-ahead accuracy and step jitter for desktop plotters running at 30 kHz.',
        },
      ],
      startDate: new Date('2026-06-05'),
      endDate: new Date(Date.now() + 14 * 86400000),
      status: 'completed',
      priority: 'medium',
      progress: 89,
      technologies: ['SolidWorks', 'GRBL', 'Arduino Uno', 'Python', 'G-Code', 'CoreXY'],
      repositoryUrl: 'https://github.com/example/desktop-cnc-plotter',
      createdBy: admin._id,
      outgoingDeveloper: outgoing._id,
      incomingDeveloper: incoming._id,
      teamMembers: ['Rohan Kulkarni', 'Priya Sharma', 'Aditya Shetty', 'Kiran Gowda'],
      previousHolderContact: {
        fullName: 'Priya Sharma',
        email: 'outgoing@parampara.dev',
        phone: '+91 98450 11223',
        institution: 'BMS Institute of Technology & Management',
        department: 'Mechanical Workshop',
        availability: 'Mon–Fri, 5:00 PM – 7:00 PM IST',
      },
    },
  ]);

  // Architecture modules + dependencies for PRM-103 (Billing Portal)
  const [modUi, modApi, modAuth, modDb] = await ProjectModule.insertMany([
    {
      project: billingProject._id,
      name: 'Billing React UI',
      description: 'Invoice dashboard, usage charts, and admin billing controls.',
      category: 'frontend',
      technologies: ['React.js', 'Vite', 'Native CSS'],
      owner: outgoing._id,
      status: 'completed',
      isCritical: false,
      position: { x: 60, y: 170 },
    },
    {
      project: billingProject._id,
      name: 'Billing REST API',
      description: 'Express APIs for metering ingestion, invoice generation, and webhooks.',
      category: 'backend',
      technologies: ['Node.js', 'Express.js'],
      owner: outgoing._id,
      status: 'completed',
      isCritical: true,
      position: { x: 350, y: 170 },
    },
    {
      project: billingProject._id,
      name: 'Auth Middleware',
      description: 'Validates HTTP-only JWT cookies and enforces role access.',
      category: 'auth',
      technologies: ['jsonwebtoken', 'bcryptjs'],
      owner: null, // Intentionally ownerless so Missing Info flags it!
      status: 'incomplete',
      isCritical: true,
      position: { x: 650, y: 80 },
    },
    {
      project: billingProject._id,
      name: 'MongoDB parampara',
      description: 'Stores invoices, usage records, users, and activity logs.',
      category: 'database',
      technologies: ['MongoDB', 'Mongoose'],
      owner: outgoing._id,
      status: 'completed',
      isCritical: true,
      position: { x: 650, y: 270 },
    },
  ]);

  const dependencies = await Dependency.insertMany([
    {
      project: billingProject._id,
      sourceModule: modUi._id,
      targetModule: modApi._id,
      relationshipType: 'calls_api',
      description: 'Sends authenticated JSON requests with HTTP-only JWT cookies.',
      isCritical: true,
      createdBy: outgoing._id,
    },
    {
      project: billingProject._id,
      sourceModule: modApi._id,
      targetModule: modAuth._id,
      relationshipType: 'authenticates_via',
      description: '',
      isCritical: true,
      createdBy: outgoing._id,
    },
    {
      project: billingProject._id,
      sourceModule: modApi._id,
      targetModule: modDb._id,
      relationshipType: 'reads_writes',
      description: 'Persists billing ledgers, invoices, and webhook idempotency keys.',
      isCritical: true,
      createdBy: outgoing._id,
    },
  ]);

  const tasks = await ProjectTask.insertMany([
    {
      project: billingProject._id,
      weekNumber: 1,
      source: 'manual',
      title: 'Review existing MERN folder structure and auth cookies',
      description: 'Trace /api/auth routes, HTTP-only JWT cookie settings, and Mongoose schemas.',
      status: 'completed',
      priority: 'medium',
      assignedTo: incoming._id,
      createdBy: outgoing._id,
      completedAt: new Date(Date.now() - 10 * 86400000),
    },
    {
      project: billingProject._id,
      weekNumber: 1,
      source: 'manual',
      title: 'Implement invoice pagination & CSV export',
      description: 'Server-side pagination endpoint completed and verified.',
      status: 'completed',
      priority: 'high',
      assignedTo: outgoing._id,
      createdBy: outgoing._id,
      completedAt: new Date(Date.now() - 7 * 86400000),
    },
    {
      project: billingProject._id,
      weekNumber: 2,
      source: 'manual',
      title: 'Verify MongoDB indexes on invoices and usage ledgers',
      description: 'Confirm unique invoice identifiers and query plans in staging.',
      status: 'completed',
      priority: 'medium',
      assignedTo: incoming._id,
      createdBy: incoming._id,
      completedAt: new Date(Date.now() - 2 * 86400000),
    },
    {
      project: billingProject._id,
      weekNumber: 2,
      source: 'manual',
      title: 'Add retry backoff for failed usage webhooks',
      description: 'Use exponential backoff and record dead-letter attempts in MongoDB.',
      status: 'pending',
      priority: 'high',
      dueDate: nextWeek,
      assignedTo: incoming._id,
      createdBy: outgoing._id,
    },
    {
      project: billingProject._id,
      weekNumber: 3,
      source: 'manual',
      title: 'Add webhook idempotency keys to stop duplicate inserts',
      description: 'Store event IDs with a unique index before applying usage metering deltas.',
      status: 'pending',
      priority: 'critical',
      dueDate: nextWeek,
      assignedTo: incoming._id,
      createdBy: incoming._id,
    },
    {
      project: cncProject._id,
      weekNumber: 1,
      source: 'manual',
      title: 'Verify 2020 extrusion squareness and belt tension',
      description: 'Check diagonals within ±0.5 mm and verify smooth CoreXY carriage glide.',
      status: 'completed',
      priority: 'high',
      assignedTo: incoming._id,
      createdBy: outgoing._id,
      completedAt: new Date(Date.now() - 8 * 86400000),
    },
    {
      project: cncProject._id,
      weekNumber: 1,
      source: 'manual',
      title: 'Calibrate A4988 Vref current limits for NEMA-17 steppers',
      description: 'Tuned driver reference voltage and tested 20-minute motion run.',
      status: 'completed',
      priority: 'high',
      assignedTo: incoming._id,
      createdBy: incoming._id,
      completedAt: new Date(Date.now() - 5 * 86400000),
    },
    {
      project: cncProject._id,
      weekNumber: 2,
      source: 'manual',
      title: 'Mount X/Y limit switches for automatic homing',
      description: 'Wire NC switches to CNC Shield V3 and enable $22=1 in GRBL.',
      status: 'pending',
      priority: 'medium',
      dueDate: nextWeek,
      assignedTo: incoming._id,
      createdBy: incoming._id,
    },
    {
      project: weatherProject._id,
      weekNumber: 1,
      source: 'manual',
      title: 'Calibrate MQ-135 baseline resistance (R0) in fresh air',
      description: 'Log baseline resistance after 20-minute heater warm-up.',
      status: 'completed',
      priority: 'medium',
      assignedTo: outgoing._id,
      createdBy: outgoing._id,
      completedAt: new Date(Date.now() - 6 * 86400000),
    },
    {
      project: weatherProject._id,
      weekNumber: 2,
      source: 'manual',
      title: 'Test solar charging enclosure outdoors',
      description: 'Verify temperature drift inside 3D-printed case over 48 hours.',
      status: 'pending',
      priority: 'medium',
      dueDate: nextMonth,
      assignedTo: null,
      createdBy: outgoing._id,
    },
    {
      project: botProject._id,
      weekNumber: 1,
      source: 'manual',
      title: 'Verify L298N PWM polarity across all 4 motors',
      description: 'Confirm synchronized forward/reverse direction before track runs.',
      status: 'completed',
      priority: 'medium',
      assignedTo: outgoing._id,
      createdBy: outgoing._id,
      completedAt: new Date(Date.now() - 5 * 86400000),
    },
    {
      project: botProject._id,
      weekNumber: 2,
      source: 'manual',
      title: 'Tune Kd value for sharp 90-degree turns',
      description: 'Current bot overshoots slightly above 0.55 m/s.',
      status: 'pending',
      priority: 'high',
      dueDate: nextWeek,
      assignedTo: null,
      createdBy: outgoing._id,
    },
    {
      project: irrigationProject._id,
      weekNumber: 1,
      source: 'manual',
      title: 'Benchmark capacitive soil probes in dry vs saturated soil',
      description: 'Record raw analog values to lock in ON/OFF hysteresis thresholds.',
      status: 'pending',
      priority: 'medium',
      assignedTo: null,
      createdBy: admin._id,
    },
    {
      project: ecgProject._id,
      weekNumber: 1,
      source: 'manual',
      title: 'Export trained PyTorch 1D-CNN model checkpoint to ONNX',
      description: 'Verify macro-F1 matches PyTorch validation within 0.2%.',
      status: 'pending',
      priority: 'high',
      assignedTo: null,
      createdBy: outgoing._id,
    },
  ]);

  const issues = await ProjectIssue.insertMany([
    {
      project: billingProject._id,
      title: 'Safari cookie SameSite expiration on local HTTPS proxy',
      description: 'Session cookies occasionally drop when switching between http://localhost and https preview.',
      severity: 'medium',
      status: 'open',
      troubleshootingNotes: 'Use Vite proxy locally so cookies remain same-origin on http://localhost.',
      reportedBy: outgoing._id,
    },
    {
      project: billingProject._id,
      title: 'Duplicate webhook events during retry spikes',
      description: 'Concurrent retries occasionally trigger double metering log inserts.',
      severity: 'high',
      status: 'open',
      troubleshootingNotes: '',
      reportedBy: outgoing._id,
    },
    {
      project: weatherProject._id,
      title: 'MQ-135 drifts during first 15 minutes after cold boot',
      description: 'Gas sensor heater element needs warm-up time before accurate ppm readings.',
      severity: 'low',
      status: 'open',
      troubleshootingNotes: 'Ignore initial 15-minute readings in firmware warm-up loop.',
      reportedBy: outgoing._id,
    },
  ]);

  const billingTasks = tasks.filter((t) => String(t.project) === String(billingProject._id));
  const billingIssues = issues.filter((i) => String(i.project) === String(billingProject._id));

  const sections = {
    projectOverview:
      'Cloud Billing Portal tracks tenant resource consumption, computes monthly invoices, and exposes self-service billing dashboards.',
    projectObjectives:
      'Ensure accurate metering, zero-loss handover continuity, and clear documentation for new builders.',
    currentDevelopmentStatus:
      'Core invoicing APIs and React dashboards are live in staging; webhook retry hardening remains pending.',
    completedTasksSummary:
      'Invoice pagination, CSV export, HTTP-only JWT cookie authentication, and MongoDB schema indexes are completed.',
    pendingTasksSummary:
      'Add exponential retry backoff for failed usage webhooks and complete monthly reconciliation cron documentation.',
    unresolvedBugsSummary:
      'Two open bugs tracked: Safari SameSite cookie warning (workaround documented) and duplicate webhook retry inserts.',
    technicalArchitecture:
      '3-tier MERN architecture: React.js + Vite frontend calls Express REST APIs via HTTP-only JWT cookies. Express services persist data in MongoDB parampara.',
    technologiesAndFrameworks: ['MongoDB', 'Express.js', 'React.js', 'Node.js', 'Vite'],
    databaseInformation:
      'Primary database is MongoDB ("parampara"). Core collections include users, projects, handovers, handoverversions, projectmodules, dependencies, projecttasks, projectissues, and activitylogs.',
    apiDocumentation:
      'REST groups: /api/auth, /api/users, /api/projects, /api/handovers, /api/tasks, /api/issues, /api/documents, /api/modules, /api/dependencies, /api/ai, /api/assessments, /api/activities, /api/dashboard.',
    localSetupInstructions:
      'Run npm run install:all, configure server/.env from server/.env.example, run npm run seed, then start npm run dev:server and npm run dev:client.',
    environmentConfiguration:
      'MONGODB_URI=<your_mongodb_uri>\nJWT_SECRET=<32_char_random_secret>\nGEMINI_API_KEY=<optional_gemini_key>\nCLIENT_URL=http://localhost:5173',
    deploymentInstructions:
      'Build the React bundle with npm run build:client. Express serves client/dist automatically for non-/api routes.',
    knownLimitations:
      'Scanned image PDFs without embedded text require OCR before uploading to Upload Docs.',
    importantResources: [
      {
        label: 'Cloud Billing Repository',
        url: 'https://github.com/example/cloud-billing-portal',
        type: 'repository',
      },
    ],
    technicalDecisions: [
      {
        decision: 'HTTP-only JWT Cookies',
        rationale: 'Protects session tokens from client-side XSS attacks compared to localStorage.',
        impact: 'Requires credentials: "include" on fetch and CORS credentials enabled.',
      },
      {
        decision: 'Rule-based Doc Scoring',
        rationale: 'Guarantees transparent, repeatable 0–100 documentation scores without AI drift.',
        impact: 'Scoring rules are transparent and unit-tested independently.',
      },
    ],
    recommendations:
      'Fix the webhook idempotency bug first, then assign an owner to Auth Middleware in the App Map.',
    testingInstructions:
      'Run npm --prefix server test for backend tests and npm --prefix client run build to confirm clean compilation.',
  };

  const completeness = evaluateCompleteness({ sections, tasks: billingTasks, issues: billingIssues });
  const readinessScore = calculateReadinessScore({
    sections,
    project: billingProject,
    tasks: billingTasks,
    issues: billingIssues,
    modules: [modUi, modApi, modAuth, modDb],
    dependencies,
    secretWarnings: [],
  });
  const knowledgeGaps = detectKnowledgeGaps({
    sections,
    tasks: billingTasks,
    issues: billingIssues,
    modules: [modUi, modApi, modAuth, modDb],
    dependencies,
    secretWarnings: [],
  });

  const handover = await Handover.create({
    project: billingProject._id,
    title: 'Cloud Billing Portal — Complete Handover',
    versionNumber: 1,
    status: 'submitted',
    createdBy: outgoing._id,
    assignedTo: incoming._id,
    submittedAt: new Date(),
    isLocked: true,
    sections,
    completenessReport: {
      percentage: completeness.percentage,
      completedSections: completeness.completedSections,
      missingSections: completeness.missingSections,
      incompleteSections: completeness.incompleteSections,
      suggestions: completeness.suggestions,
      checkedAt: completeness.checkedAt,
    },
    readinessScore,
    knowledgeGaps,
  });

  await createVersionSnapshot({
    handover,
    updatedBy: outgoing._id,
    previousStatus: 'draft',
    newStatus: 'submitted',
    changeSummary: 'Initial complete handover submission.',
  });

  const assessment = await ReadinessAssessment.create({
    project: billingProject._id,
    handover: handover._id,
    title: 'Cloud Billing Portal — Quick Knowledge Quiz',
    description: 'Checks understanding of setup, auth, database, and open bugs.',
    passThreshold: 70,
    status: 'published',
    generatedBy: 'manual',
    createdBy: outgoing._id,
  });

  await AssessmentQuestion.insertMany([
    {
      assessment: assessment._id,
      project: billingProject._id,
      category: 'architecture',
      questionText: 'How are JWT session tokens stored in Cloud Billing Portal?',
      options: ['Browser localStorage', 'HTTP-only Cookies', 'URL query parameters', 'SessionStorage JSON'],
      correctOptionIndex: 1,
      explanation: 'HTTP-only cookies mitigate XSS token theft as documented in Technical Decisions.',
      sourceRef: { sourceType: 'handover', section: 'technicalDecisions' },
      order: 1,
    },
    {
      assessment: assessment._id,
      project: billingProject._id,
      category: 'database',
      questionText: 'What is the name of the primary MongoDB database?',
      options: ['billing_prod', 'cloud_db', 'parampara', 'app_store'],
      correctOptionIndex: 2,
      explanation: 'All application collections live inside the MongoDB database named "parampara".',
      sourceRef: { sourceType: 'handover', section: 'databaseInformation' },
      order: 2,
    },
    {
      assessment: assessment._id,
      project: billingProject._id,
      category: 'setup',
      questionText: 'Which command builds the React production frontend bundle?',
      options: ['npm run build:client', 'npm run seed', 'npm run start:server', 'node src/app.js'],
      correctOptionIndex: 0,
      explanation: 'npm run build:client executes vite build and outputs to client/dist.',
      sourceRef: { sourceType: 'handover', section: 'deploymentInstructions' },
      order: 3,
    },
    {
      assessment: assessment._id,
      project: billingProject._id,
      category: 'known_issues',
      questionText: 'Which high-severity issue should a new builder investigate early?',
      options: [
        'Missing favicon on login page',
        'Duplicate webhook events during retry spikes',
        'Dark mode contrast on charts',
        'Font family loading delay',
      ],
      correctOptionIndex: 1,
      explanation: 'Concurrent webhook retries currently trigger duplicate metering inserts and need idempotency.',
      sourceRef: { sourceType: 'handover', section: 'unresolvedBugsSummary' },
      order: 4,
    },
  ]);

  await ActivityLog.insertMany([
    {
      actor: admin._id,
      project: weatherProject._id,
      entityType: 'project',
      entityId: weatherProject._id,
      action: 'PROJECT_CREATED',
      summary: 'Aarav Mehta added electronics project "Smart Weather & Air Quality Station" (ELX-101).',
    },
    {
      actor: admin._id,
      project: botProject._id,
      entityType: 'project',
      entityId: botProject._id,
      action: 'PROJECT_CREATED',
      summary: 'Aarav Mehta added mechanical project "Automated Line-Following Cargo Bot" (MEC-201).',
    },
    {
      actor: admin._id,
      project: billingProject._id,
      entityType: 'handover',
      entityId: handover._id,
      action: 'HANDOVER_SUBMITTED',
      summary: 'Priya Sharma submitted handover "Cloud Billing Portal — Complete Handover" (v1).',
    },
  ]);

  console.log('[Seed] Created demo accounts + Electronics, Mechanical, and Software projects.');
}

module.exports = { seedDemoData };
