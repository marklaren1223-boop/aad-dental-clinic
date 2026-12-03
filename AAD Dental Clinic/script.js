// =========================================
// CREDENTIALS, ROLES & STORAGE KEYS
// =========================================
const DEFAULT_DOCTOR_NAME = "Dr. Ardeen Oida";

const ROLE_DESCRIPTIONS = {
  Admin: {
    title: "System Management",
    summary:
      "Full control over the website and users: manage Staff and Dr. Ardeen Oida accounts, monitor the clinic dashboard, manage services and treatment prices, view all appointments and payment history, manage billing and cancellation fees, generate daily/weekly/monthly reports, and configure system settings."
  },
  Staff: {
    title: "Appointment Management",
    summary:
      "Daily clinic operations: confirm or reject appointment requests, reschedule or cancel appointments, register new patients, manage patient information, record payments and issue receipts, check consultation schedules, notify patients, and manage check-ins."
  },
  Doctor: {
    title: "Dental Consultation & Treatment",
    summary:
      "Patient care and treatment: view personal consultation schedule with Dr. Ardeen Oida, check patient dental history, add diagnosis and treatment notes, update treatment records, mark appointments Completed, cancel consultations without patient fees, and set consultation availability."
  }
};

const STORAGE_BOOKINGS_KEY = "aad_dental_appointments_v4";
const STORAGE_PATIENTS_KEY = "aad_dental_patients_v6";
const STORAGE_STAFF_SESSION_KEY = "aad_dental_staff_session_v2";
const STORAGE_STAFF_ACCOUNTS_KEY = "aad_dental_staff_accounts_v2";
const STORAGE_PATIENT_USERS_KEY = "aad_dental_patient_accounts_v5";
const STORAGE_CURRENT_PATIENT_KEY = "aad_dental_logged_in_patient_v5";
const STORAGE_ACTIVITY_LOG_KEY = "aad_dental_activity_history_v2";
const STORAGE_SERVICES_KEY = "aad_dental_services_catalog_v1";
const STORAGE_SETTINGS_KEY = "aad_dental_system_settings_v2";
const STORAGE_DOC_AVAIL_KEY = "aad_dental_doctor_availability_v1";
const STORAGE_PATIENT_NOTIFS_KEY = "aad_dental_patient_notifications_v1";

const COUNTDOWN_SECONDS = 30;
const CLINIC_LOGO = "images/aad-logo.jpg";
const FB_PAGE_LOGO = "images/aad-fbpage.jpg";

// =========================================
// SUPABASE CLOUD SYNC & WRITE HELPERS
// =========================================
let isSyncingFromSupabase = false;

function mapDbAppointmentToApp(row) {
  return {
    id: row.apt_code,
    receiptNo: row.receipt_no || `RCP-${String(row.apt_code || "").replace("APT-", "")}`,
    lastName: row.last_name || "",
    firstName: row.first_name || "",
    middleName: row.middle_name || "",
    phone: row.phone || "",
    email: row.email || "",
    category: row.category || "Consultation",
    service: row.service || "",
    duration: row.duration || "30 mins",
    rate: row.rate || "₱500",
    paymentMethod: row.payment_method || "Cash",
    paymentStatus: row.payment_status || "Pending",
    amountPaid: row.amount_paid || "₱0",
    dateISO: row.date_iso || "",
    timeSlot: row.time_slot || "",
    schedule: row.schedule || "",
    doctorName: row.doctor_name || DEFAULT_DOCTOR_NAME,
    toothArea: row.tooth_area || "",
    diagnosis: row.diagnosis || "",
    treatmentNotes: row.treatment_notes || "",
    notes: row.notes || "None",
    status: row.status || "Pending",
    cancelledBy: row.cancelled_by || null,
    cancellationFee: row.cancellation_fee || "₱0",
    cancellationFeeStatus: row.cancellation_fee_status || "N/A",
    cancellationReason: row.cancellation_reason || "",
    recordType: row.record_type || "Initial Booking",
    followUpOf: row.follow_up_of || null
  };
}

function mapAppAppointmentToDb(apt) {
  return {
    apt_code: apt.id,
    receipt_no: apt.receiptNo || `RCP-${String(apt.id || "").replace("APT-", "")}`,
    last_name: apt.lastName || "",
    first_name: apt.firstName || "",
    middle_name: apt.middleName || "",
    phone: apt.phone || "",
    email: apt.email || "",
    category: apt.category || "Consultation",
    service: apt.service || "",
    duration: apt.duration || "30 mins",
    rate: apt.rate || "₱500",
    payment_method: apt.paymentMethod || "Cash",
    payment_status: apt.paymentStatus || "Pending",
    amount_paid: apt.amountPaid || "₱0",
    date_iso: apt.dateISO,
    time_slot: apt.timeSlot,
    schedule: apt.schedule || "",
    doctor_name: apt.doctorName || DEFAULT_DOCTOR_NAME,
    tooth_area: apt.toothArea || "",
    diagnosis: apt.diagnosis || "",
    treatment_notes: apt.treatmentNotes || "",
    notes: apt.notes || "None",
    status: apt.status || "Pending",
    cancelled_by: apt.cancelledBy || null,
    cancellation_fee: apt.cancellationFee || "₱0",
    cancellation_fee_status: apt.cancellationFeeStatus || "N/A",
    cancellation_reason: apt.cancellationReason || "",
    record_type: apt.recordType || "Initial Booking",
    follow_up_of: apt.followUpOf || null
  };
}

async function upsertAppointmentToSupabase(apt) {
  if (typeof supabaseClient === "undefined" || !supabaseClient || isSyncingFromSupabase) return;
  const { error } = await supabaseClient
    .from("appointments")
    .upsert(mapAppAppointmentToDb(apt), { onConflict: "apt_code" });
  if (error) console.error("Supabase appointment save error:", error.message);
}

async function upsertPatientUserToSupabase(user, index = 0) {
  if (typeof supabaseClient === "undefined" || !supabaseClient || isSyncingFromSupabase) return;
  const payload = {
    patient_code: user.patientId || `PAT-${String(index + 1).padStart(3, "0")}`,
    last_name: user.lastName || "",
    first_name: user.firstName || "",
    middle_name: user.middleName || "",
    birthdate: user.birthdate || null,
    age: String(user.age || ""),
    sex: user.sex || "",
    religion: user.religion || "",
    home_address: user.homeAddress || "",
    occupation: user.occupation || "",
    guardian: user.guardian || "",
    phone: user.phone || "",
    email: (user.email || "").toLowerCase(),
    password: user.password || "",
    role: user.role || "Patient",
    email_verified: Boolean(user.emailVerified),
    phone_verified: Boolean(user.phoneVerified),
    email_reminders: user.emailReminders !== false,
    sms_reminders: user.smsReminders !== false
  };
  const { error } = await supabaseClient
    .from("patient_profiles")
    .upsert(payload, { onConflict: "email" });
  if (error) console.error("Supabase patient profile save error:", error.message);
}

async function syncAllFromSupabase() {
  if (typeof supabaseClient === "undefined" || !supabaseClient) return;
  isSyncingFromSupabase = true;
  try {
    const { data: aptRows, error: aptErr } = await supabaseClient
      .from("appointments")
      .select("*")
      .order("created_at", { ascending: false });

    if (!aptErr && Array.isArray(aptRows) && aptRows.length > 0) {
      const mappedApts = aptRows.map(mapDbAppointmentToApp);
      localStorage.setItem(STORAGE_BOOKINGS_KEY, JSON.stringify(mappedApts));
      syncPatientsFromAppointments(mappedApts);
    }

    const { data: patRows, error: patErr } = await supabaseClient
      .from("patient_profiles")
      .select("*");

    if (!patErr && Array.isArray(patRows) && patRows.length > 0) {
      const mappedUsers = patRows.map((r) => ({
        patientId: r.patient_code,
        lastName: r.last_name || "",
        firstName: r.first_name || "",
        middleName: r.middle_name || "",
        birthdate: r.birthdate || "",
        age: r.age || "",
        sex: r.sex || "",
        religion: r.religion || "",
        homeAddress: r.home_address || "",
        occupation: r.occupation || "",
        guardian: r.guardian || "",
        phone: r.phone || "",
        email: r.email || "",
        password: r.password || "",
        role: r.role || "Patient",
        emailVerified: Boolean(r.email_verified),
        phoneVerified: Boolean(r.phone_verified),
        emailReminders: r.email_reminders !== false,
        smsReminders: r.sms_reminders !== false
      }));
      localStorage.setItem(STORAGE_PATIENT_USERS_KEY, JSON.stringify(mappedUsers));
    }

    populateAvailableTimeSlotsForDate(bookingDateInput.value);
    updateSummaryDisplay();
    if (isAdminLoggedIn()) refreshAdminViews();
    if (getCurrentPatientUser()) refreshPatientDashboardData();
  } finally {
    isSyncingFromSupabase = false;
  }
}

window.addEventListener("DOMContentLoaded", () => {
  syncAllFromSupabase();
});

// =========================================
// DEFAULT DENTAL SERVICES CATALOG
// =========================================
const DEFAULT_DENTAL_SERVICES = [
  {
    id: "consultation",
    number: "01",
    title: "Consultation",
    meta: "500 PHP",
    duration: "30 mins",
    description: "A comprehensive oral check-up and evaluation with the dentist to assess your dental health and discuss treatment options.",
    actionLabel: "BOOK CONSULTATION →",
    image: "https://images.unsplash.com/photo-1606811841689-23dfddce3e95?auto=format&fit=crop&w=800&q=80",
    directBooking: true,
    priceLabel: "₱500"
  },
  {
    id: "periodontics",
    number: "02",
    title: "Periodontics (Gum & Cleaning Care)",
    meta: "1 Service",
    duration: "45–60 mins",
    description: "Specialized gum and teeth cleaning procedures to maintain periodontal health and prevent gum disease.",
    actionLabel: "VIEW SERVICES →",
    image: "https://images.unsplash.com/photo-1588776814546-1ffcf47267a5?auto=format&fit=crop&w=800&q=80",
    items: [
      {
        name: "Oral Prophylaxis",
        duration: "45 mins",
        description: "Professional teeth cleaning to remove plaque, tartar, and stains; levels depend on the amount of buildup.",
        variants: [
          { label: "Light", price: "₱1,000", duration: "30–40 mins" },
          { label: "Moderate", price: "₱1,300", duration: "45 mins" },
          { label: "Heavy", price: "₱2,500", duration: "60 mins" },
          {
            label: "Fluoride Application with OP",
            price: "₱2,000",
            duration: "60 mins",
            subnote: "A professional cleaning followed by a protective fluoride treatment to strengthen tooth enamel and prevent cavities."
          }
        ]
      }
    ]
  },
  {
    id: "oral-surgery",
    number: "03",
    title: "Oral Surgery",
    meta: "3 Services",
    duration: "45–90 mins",
    description: "Safe tooth extraction and minor oral surgical treatments performed under local anesthesia.",
    actionLabel: "VIEW SERVICES →",
    image: "https://images.unsplash.com/photo-1609840114035-3c981b782dfe?auto=format&fit=crop&w=800&q=80",
    items: [
      {
        name: "Simple Extraction",
        price: "₱1,000",
        duration: "30–45 mins",
        description: "Gentle removal of a visible, damaged, or problematic tooth under local anesthesia."
      },
      {
        name: "Multiple Extraction",
        price: "₱800 / tooth",
        duration: "60 mins",
        description: "Removal of two or more teeth during a single dental visit."
      },
      {
        name: "Odontectomy",
        price: "₱12,000",
        duration: "90 mins",
        description: "Minor surgical removal of an impacted or difficult-to-reach tooth, such as a wisdom tooth."
      }
    ]
  },
  {
    id: "restorative-dentistry",
    number: "04",
    title: "Restorative Dentistry",
    meta: "4 Services",
    duration: "45–90 mins",
    description: "Restorative treatments that repair damaged teeth, prevent decay, and enhance smile aesthetics.",
    actionLabel: "VIEW SERVICES →",
    image: "https://images.unsplash.com/photo-1598256989800-fe5f95da9787?auto=format&fit=crop&w=800&q=80",
    items: [
      {
        name: "Composite Filling (Pasta)",
        price: "₱1,000",
        duration: "45 mins",
        description: "Tooth-colored filling used to repair cavities, chips, or minor fractures (additional charges apply for extra tooth surfaces)."
      },
      {
        name: "Pit and Fissure Sealant",
        price: "₱1,000",
        duration: "30 mins",
        description: "A thin protective coating applied to the chewing surfaces of back teeth to prevent cavities."
      },
      {
        name: "Veneers",
        duration: "60–90 mins",
        description: "Thin, custom-crafted shells bonded to the front of teeth to improve their shape, color, and overall appearance.",
        note: "*Depending on the materials used",
        variants: [
          { label: "Direct Composite", price: "₱5,000 / unit", duration: "60 mins" },
          { label: "Indirect", price: "₱18,000", duration: "90 mins" }
        ]
      },
      {
        name: "Bleaching (Full Mouth)",
        price: "₱15,000",
        duration: "90 mins",
        description: "Professional teeth whitening treatment to brighten and remove deep stains across your entire smile."
      }
    ]
  },
  {
    id: "endodontics",
    number: "05",
    title: "Endodontics (Root Care)",
    meta: "2 Services",
    duration: "60–90 mins",
    description: "Targeted root and nerve treatments aimed at saving infected or sensitive teeth.",
    actionLabel: "VIEW SERVICES →",
    image: "https://images.unsplash.com/photo-1629909615184-74f495363b67?auto=format&fit=crop&w=800&q=80",
    items: [
      {
        name: "Pulp Capping",
        price: "₱4,000",
        duration: "45 mins",
        description: "A protective medicated dressing placed over an exposed or nearly exposed tooth nerve to save the tooth and avoid a root canal."
      },
      {
        name: "Root Canal Therapy",
        price: "₱8,000 / canal",
        duration: "90 mins",
        description: "Treatment to remove infected or damaged nerve tissue inside a tooth, saving it from extraction."
      }
    ]
  },
  {
    id: "prosthodontics",
    number: "06",
    title: "Prosthodontics (Tooth Replacement)",
    meta: "3 Services",
    duration: "60–90 mins",
    description: "Fixed and removable dental prosthetics designed to replace missing teeth and restore chewing function.",
    actionLabel: "VIEW SERVICES →",
    image: "https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=800&q=80",
    items: [
      {
        name: "Jacket Crown and Bridge",
        duration: "60–90 mins",
        description: "Fixed caps or replacement teeth that cover damaged teeth or fill gaps, available in various durable and natural-looking materials.",
        variants: [
          { label: "Plastic", price: "₱5,000 / unit", duration: "60 mins" },
          { label: "Porcelain", price: "₱8,000 / unit", duration: "75 mins" },
          { label: "Tilite", price: "₱12,000", duration: "75 mins" },
          { label: "Emax", price: "₱20,000 / unit", duration: "90 mins" },
          { label: "Zirconia", price: "₱25,000 / unit", duration: "90 mins" }
        ]
      },
      {
        name: "Removable Partial Denture",
        duration: "60 mins",
        description: "Removable appliance designed to replace one or more missing teeth and restore your bite.",
        variants: [
          { label: "Stayplate", subnote: "*Up to 3 Teeth (Ant. or Post.)", price: "₱5,000 / arch", duration: "45 mins" },
          { label: "One Piece Metal (Plastic)", price: "₱30,000 / arch", duration: "60 mins" },
          { label: "Thermoplastic / Flexite", price: "₱18,000 / arch", duration: "60 mins" }
        ]
      },
      {
        name: "Complete Denture",
        duration: "60 mins",
        description: "Full set of removable replacement teeth for patients missing all teeth in the upper or lower jaw.",
        variants: [
          { label: "Plastic", price: "₱10,000 / arch", duration: "60 mins" },
          { label: "Ivocap / Thermosens", price: "₱25,000 / arch", duration: "60 mins" }
        ]
      }
    ]
  },
  {
    id: "radiograph",
    number: "07",
    title: "Radiograph (Dental X-Rays)",
    meta: "3 Services",
    duration: "15–30 mins",
    description: "Diagnostic dental imaging to support accurate diagnosis and treatment planning.",
    actionLabel: "VIEW SERVICES →",
    image: "https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&w=800&q=80",
    items: [
      {
        name: "Periapical X-ray",
        price: "₱500",
        duration: "15 mins",
        description: "Focused X-ray showing the entire structure of a specific tooth, from crown to root."
      },
      {
        name: "Panoramic X-ray",
        price: "₱1,000",
        duration: "20 mins",
        description: "Wide-view X-ray capturing all your teeth, upper and lower jaws, and surrounding structures in a single image."
      },
      {
        name: "Cephalometric X-ray",
        price: "₱1,100",
        duration: "20 mins",
        description: "Side-view X-ray of the head and jaw, commonly used to plan orthodontic (braces) treatment."
      }
    ]
  },
  {
    id: "orthodontics",
    number: "08",
    title: "Orthodontics",
    meta: "1 Service",
    duration: "60 mins",
    description: "Orthodontic alignment care for healthier tooth positioning and bite balance.",
    actionLabel: "VIEW SERVICES →",
    image: "https://images.unsplash.com/photo-1593022356769-11f762e25ed9?auto=format&fit=crop&w=800&q=80",
    items: [
      {
        name: "Conventional Orthodontic Treatment",
        price: "₱60,000",
        duration: "60 mins",
        description: "Traditional braces used to gradually align crooked teeth, close gaps, and correct bite issues."
      }
    ]
  }
];

// =========================================
// DOM ELEMENTS
// =========================================
const homePageView = document.getElementById("homePageView");
const heroSection = document.getElementById("heroSection");
const mainCatalogSection = document.getElementById("services");
const servicesGrid = document.getElementById("servicesGrid");
const contactPageView = document.getElementById("contactPageView");
const aboutUsView = document.getElementById("aboutUsView");
const navHomeBtn = document.getElementById("navHomeBtn");
const navServicesBtn = document.getElementById("navServicesBtn");
const navContactBtn = document.getElementById("navContactBtn");
const navAboutBtn = document.getElementById("navAboutBtn");
const navPatientDashboardBtn = document.getElementById("navPatientDashboardBtn");
const navUserProfileBtn = document.getElementById("navUserProfileBtn");
const patientNavLinks = document.getElementById("patientNavLinks");

const categoryPageView = document.getElementById("categoryPageView");
const categoryPageTitle = document.getElementById("categoryPageTitle");
const categoryPageDesc = document.getElementById("categoryPageDesc");
const categoryNumberTag = document.getElementById("categoryNumberTag");
const categoryCountBadge = document.getElementById("categoryCountBadge");
const subservicesList = document.getElementById("subservicesList");

const patientDashboardView = document.getElementById("patientDashboardView");
const adminDashboardView = document.getElementById("adminDashboardView");

const authModal = document.getElementById("authModal");
const patientHistoryModal = document.getElementById("patientHistoryModal");
const followUpModal = document.getElementById("followUpModal");
const receiptModal = document.getElementById("receiptModal");
const autoLogoutModal = document.getElementById("autoLogoutModal");
const cancelAppointmentModal = document.getElementById("cancelAppointmentModal");
const rescheduleModal = document.getElementById("rescheduleModal");
const treatmentRecordModal = document.getElementById("treatmentRecordModal");
const recordPaymentModal = document.getElementById("recordPaymentModal");
const staffPatientModal = document.getElementById("staffPatientModal");
const editServicePriceModal = document.getElementById("editServicePriceModal");
const loginErrorMsg = document.getElementById("loginErrorMsg");

const bookingModal = document.getElementById("bookingModal");
const bookingSuccessModal = document.getElementById("bookingSuccessModal");
const bookingDateInput = document.getElementById("bookingDate");
const bookingTimeSelect = document.getElementById("bookingTime");
const slotAvailabilityNote = document.getElementById("slotAvailabilityNote");
const confirmBookingSubmitBtn = document.getElementById("confirmBookingSubmitBtn");

const summaryServiceName = document.getElementById("summaryServiceName");
const summaryServiceMeta = document.getElementById("summaryServiceMeta");
const summaryServicePrice = document.getElementById("summaryServicePrice");
const summaryBadge = document.getElementById("summaryBadge");
const summaryDateTime = document.getElementById("summaryDateTime");
const summaryPaymentMethod = document.getElementById("summaryPaymentMethod");
const summaryTotal = document.getElementById("summaryTotal");

let activeFollowUpPatient = null;
let currentBookingDuration = "30 mins";
let currentHistoryPatientKey = null;
let inactivityTimerId = null;
let countdownIntervalId = null;

let pendingBookingRequest = null;
let pendingSignUpDraft = null;
let pendingSignUpCode = null;
let pendingSignUpChannel = "both";
let pendingForgotTargetUser = null;
let pendingForgotCode = null;
let pendingForgotChannel = "both";

// =========================================
// SYSTEM SETTINGS, SERVICES CATALOG & DOCTOR AVAILABILITY
// =========================================
function getSystemSettings() {
  const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
  if (raw) return JSON.parse(raw);

  const defaults = {
    clinicName: "AAD Dental Clinic",
    clinicPhone: "+63 918 578 2346",
    clinicEmail: "naioby_2007@yahoo.com.ph",
    cancellationFeeAmount: 500,
    advanceBookingDays: 1,
    inactivityMinutes: 2,
    emailJsServiceId: "",
    emailJsTemplateId: "",
    emailJsPublicKey: "",
    smsWebhookUrl: ""
  };
  localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(defaults));
  return defaults;
}

function saveSystemSettings(settings) {
  localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
}

function formatPeso(num) {
  const n = Number(num) || 0;
  return `₱${n.toLocaleString("en-US")}`;
}

function parsePesoAmount(str) {
  if (typeof str === "number") return str;
  const cleaned = String(str || "").replace(/[^\d.]/g, "");
  return cleaned ? Number(cleaned) : 0;
}

function getCancellationFeeFormatted() {
  return formatPeso(getSystemSettings().cancellationFeeAmount);
}

function getServicesCatalog() {
  const raw = localStorage.getItem(STORAGE_SERVICES_KEY);
  if (raw) return JSON.parse(raw);
  localStorage.setItem(STORAGE_SERVICES_KEY, JSON.stringify(DEFAULT_DENTAL_SERVICES));
  return JSON.parse(JSON.stringify(DEFAULT_DENTAL_SERVICES));
}

function saveServicesCatalog(list) {
  localStorage.setItem(STORAGE_SERVICES_KEY, JSON.stringify(list));
}

function getDoctorAvailability() {
  const raw = localStorage.getItem(STORAGE_DOC_AVAIL_KEY);
  if (raw) return JSON.parse(raw);

  const defaults = {
    doctorName: DEFAULT_DOCTOR_NAME,
    availableDays: [1, 2, 3, 4, 5, 6], // Mon-Sat
    startTimeMinutes: 9 * 60, // 9:00 AM
    endTimeMinutes: 17 * 60,  // 5:00 PM
    blockedDates: []
  };
  localStorage.setItem(STORAGE_DOC_AVAIL_KEY, JSON.stringify(defaults));
  return defaults;
}

function saveDoctorAvailability(avail) {
  localStorage.setItem(STORAGE_DOC_AVAIL_KEY, JSON.stringify(avail));
}

// =========================================
// OTP DELIVERY ENGINE (EMAILJS + SMS WEBHOOK + MAILTO/SMS FALLBACK)
// =========================================
async function dispatchVerificationCode({ email, phone, code, channel, purposeLabel }) {
  const settings = getSystemSettings();
  const statusParts = [];

  if (channel === "email" || channel === "both") {
    if (settings.emailJsServiceId && settings.emailJsTemplateId && settings.emailJsPublicKey) {
      try {
        const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            service_id: settings.emailJsServiceId,
            template_id: settings.emailJsTemplateId,
            user_id: settings.emailJsPublicKey,
            template_params: {
              to_email: email,
              otp_code: code,
              purpose: purposeLabel,
              clinic_name: settings.clinicName
            }
          })
        });
        statusParts.push(res.ok ? `Email sent via EmailJS to ${email}` : `Email gateway returned ${res.status} (local inbox fallback ready)`);
      } catch (_err) {
        statusParts.push(`Email gateway unreachable (local inbox / Email app ready)`);
      }
    } else {
      statusParts.push(`Email ready for ${email}`);
    }
  }

  if (channel === "sms" || channel === "both") {
    if (settings.smsWebhookUrl) {
      try {
        const res = await fetch(settings.smsWebhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: phone,
            code,
            message: `${settings.clinicName} ${purposeLabel} OTP: ${code}`
          })
        });
        statusParts.push(res.ok ? `SMS sent via gateway to ${phone}` : `SMS gateway returned ${res.status} (local inbox fallback ready)`);
      } catch (_err) {
        statusParts.push(`SMS gateway unreachable (local inbox / SMS app ready)`);
      }
    } else {
      statusParts.push(`SMS ready for ${phone}`);
    }
  }

  return statusParts.join(" • ");
}

// =========================================
// VALIDATION & SANITIZATION HELPERS
// =========================================
function sanitizeTextNoNumbers(inputEl) {
  if (!inputEl) return;
  inputEl.value = inputEl.value.replace(/[0-9]/g, "");
}

function sanitizeDigitsOnly(inputEl) {
  if (!inputEl) return;
  inputEl.value = inputEl.value.replace(/[^0-9]/g, "");
}

function sanitizePhoneInput(inputEl) {
  if (!inputEl) return;
  inputEl.value = inputEl.value.replace(/\D/g, "").slice(0, 11);
}

function isValidElevenDigitPhone(phone) {
  return /^\d{11}$/.test(String(phone || "").trim());
}

function isValidGmailAddress(email) {
  const trimmed = String(email || "").trim().toLowerCase();
  const gmailRegex = /^[a-z0-9](?:[a-z0-9._+-]*[a-z0-9])?@gmail\.com$/;
  if (!gmailRegex.test(trimmed)) return false;
  const localPart = trimmed.split("@")[0];
  if (!localPart || localPart.includes("..")) return false;
  return localPart.length <= 64;
}

function calculateAgeFromBirthdate(birthdateISO) {
  if (!birthdateISO) return "";
  const parts = birthdateISO.split("-");
  if (parts.length !== 3) return "";
  const birth = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(birth.getTime())) return "";

  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age >= 0 ? String(age) : "";
}

function syncAgeFromBirthdate() {
  const birthEl = document.getElementById("signUpBirthdate");
  const ageEl = document.getElementById("signUpAge");
  if (!birthEl || !ageEl) return;
  const computed = calculateAgeFromBirthdate(birthEl.value);
  if (computed !== "") ageEl.value = computed;
}

function syncProfileAgeFromBirthdate() {
  const birthEl = document.getElementById("pProfBirthdate");
  const ageEl = document.getElementById("pProfAge");
  if (!birthEl || !ageEl) return;
  const computed = calculateAgeFromBirthdate(birthEl.value);
  if (computed !== "") ageEl.value = computed;
}

function syncStaffPatAge() {
  const birthEl = document.getElementById("spBirthdate");
  const ageEl = document.getElementById("spAge");
  if (!birthEl || !ageEl) return;
  const computed = calculateAgeFromBirthdate(birthEl.value);
  if (computed !== "") ageEl.value = computed;
}

function sanitizeTimeValue(timeStr) {
  return String(timeStr || "").trim();
}

function generateSixDigitCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function formatFullPatientName(person) {
  const last = (person.lastName || "").trim();
  const first = (person.firstName || "").trim();
  const middle = (person.middleName || "").trim();
  if (last && first) {
    return middle ? `${last}, ${first} ${middle}` : `${last}, ${first}`;
  }
  return `${first} ${last}`.trim() || "Patient";
}

function formatMinutesToSlotLabel(totalMins) {
  const hours24 = Math.floor(totalMins / 60);
  const minutes = totalMins % 60;
  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${String(hours12).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${period}`;
}

// =========================================
// DATE & ADVANCE BOOKING HELPERS
// =========================================
function toLocalISODate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isDateUnavailableForDoctor(dateISO) {
  if (!dateISO) return { unavailable: true, reason: "Invalid date." };
  const parts = dateISO.split("-");
  if (parts.length !== 3) return { unavailable: true, reason: "Invalid date." };
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  const avail = getDoctorAvailability();

  if (!avail.availableDays.includes(d.getDay())) {
    return {
      unavailable: true,
      reason: `${avail.doctorName} does not hold clinic consultations on this day of the week.`
    };
  }
  const blocked = (avail.blockedDates || []).find((b) => b.dateISO === dateISO);
  if (blocked) {
    return {
      unavailable: true,
      reason: `${avail.doctorName} is unavailable on ${formatReadableDate(dateISO)}${blocked.reason ? ` (${blocked.reason})` : ""}.`
    };
  }
  return { unavailable: false, reason: "" };
}

function getMinimumAdvanceBookingDateISO() {
  const settings = getSystemSettings();
  const daysAhead = Math.max(1, Number(settings.advanceBookingDays) || 1);
  const candidate = new Date();
  candidate.setHours(0, 0, 0, 0);
  candidate.setDate(candidate.getDate() + daysAhead);

  let guard = 0;
  while (isDateUnavailableForDoctor(toLocalISODate(candidate)).unavailable && guard < 60) {
    candidate.setDate(candidate.getDate() + 1);
    guard += 1;
  }
  return toLocalISODate(candidate);
}

function getNextValidClinicDateISO(startDateISO, daysOffset = 0) {
  const base = startDateISO ? new Date(startDateISO + "T00:00:00") : new Date();
  base.setDate(base.getDate() + daysOffset);
  const minISO = getMinimumAdvanceBookingDateISO();
  const minDate = new Date(minISO + "T00:00:00");
  if (base < minDate) {
    base.setTime(minDate.getTime());
  }
  let guard = 0;
  while (isDateUnavailableForDoctor(toLocalISODate(base)).unavailable && guard < 60) {
    base.setDate(base.getDate() + 1);
    guard += 1;
  }
  return toLocalISODate(base);
}

function configureAdvanceDateInput(inputEl, desiredISO = null) {
  if (!inputEl) return;
  const minISO = getMinimumAdvanceBookingDateISO();
  inputEl.min = minISO;

  let candidate = desiredISO || inputEl.value || minISO;
  if (candidate < minISO || isDateUnavailableForDoctor(candidate).unavailable) {
    candidate = getNextValidClinicDateISO(candidate, 0);
  }
  inputEl.value = candidate;
}

// =========================================
// APPLY CLINIC & FACEBOOK LOGOS
// =========================================
function applyClinicLogos() {
  const logoElements = document.querySelectorAll(
    ".nav-logo-img, .hero-logo-img, .topbar-logo-img, .footer-logo-img"
  );
  logoElements.forEach((img) => {
    img.src = CLINIC_LOGO;
  });
  const fbLogoEl = document.getElementById("fbPageLogoImg");
  if (fbLogoEl) fbLogoEl.src = FB_PAGE_LOGO;
}

// =========================================
// PATIENT NOTIFICATIONS STORAGE
// =========================================
function getAllPatientNotifications() {
  const raw = localStorage.getItem(STORAGE_PATIENT_NOTIFS_KEY);
  return raw ? JSON.parse(raw) : [];
}

function saveAllPatientNotifications(list) {
  localStorage.setItem(STORAGE_PATIENT_NOTIFS_KEY, JSON.stringify(list));
}

function addPatientNotification(patientEmail, title, message, type = "info") {
  if (!patientEmail) return;
  const list = getAllPatientNotifications();
  list.unshift({
    id: `NTF-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`,
    patientEmail: String(patientEmail).trim().toLowerCase(),
    title,
    message,
    type,
    timestamp: new Date().toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }),
    read: false
  });
  saveAllPatientNotifications(list);
}

// =========================================
// STORAGE HELPERS (APPOINTMENTS, PATIENTS, ACTIVITY HISTORY)
// =========================================
function getActivityHistory() {
  const raw = localStorage.getItem(STORAGE_ACTIVITY_LOG_KEY);
  return raw ? JSON.parse(raw) : [];
}

function logActivity(action, details, patientName = "Clinic System", paymentMethod = null, amount = null) {
  const logs = getActivityHistory();
  const now = new Date();
  const staff = getStaffSession();
  const actor = staff ? `${staff.fullName} (${staff.role})` : "Patient / Web Portal";
  logs.unshift({
    id: `ACT-${Date.now().toString().slice(-6)}`,
    timestamp: now.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }),
    dateISO: toLocalISODate(now),
    actor,
    patientName,
    action,
    details,
    paymentMethod,
    amount
  });
  localStorage.setItem(STORAGE_ACTIVITY_LOG_KEY, JSON.stringify(logs));
}

function buildPatientKey(person) {
  const last = String(person.lastName || "").trim().toLowerCase();
  const first = String(person.firstName || "").trim().toLowerCase();
  const middle = String(person.middleName || "").trim().toLowerCase();
  const cleanPhone = String(person.phone || "").replace(/\s+/g, "");
  return `${last}_${first}_${middle}_${cleanPhone}`;
}

function ensurePatientAccountInRecords(accountObj) {
  const existingRaw = localStorage.getItem(STORAGE_PATIENTS_KEY);
  const existingPatients = existingRaw ? JSON.parse(existingRaw) : [];
  const key = buildPatientKey(accountObj);
  const resolvedAge = accountObj.age || calculateAgeFromBirthdate(accountObj.birthdate) || "—";

  let record = existingPatients.find(
    (p) => p.key === key || (accountObj.email && p.email && p.email.toLowerCase() === accountObj.email.toLowerCase())
  );

  if (!record) {
    record = {
      key,
      patientId: `PAT-${String(existingPatients.length + 1).padStart(3, "0")}`,
      lastName: accountObj.lastName || "",
      firstName: accountObj.firstName || "",
      middleName: accountObj.middleName || "",
      birthdate: accountObj.birthdate || "—",
      age: resolvedAge,
      sex: accountObj.sex || "—",
      religion: accountObj.religion || "—",
      homeAddress: accountObj.homeAddress || "—",
      occupation: accountObj.occupation || "—",
      guardian: accountObj.guardian || "—",
      phone: accountObj.phone || "—",
      email: accountObj.email || "—",
      emailVerified: Boolean(accountObj.emailVerified),
      visits: []
    };
    existingPatients.push(record);
  } else {
    record.lastName = accountObj.lastName || record.lastName;
    record.firstName = accountObj.firstName || record.firstName;
    record.middleName = accountObj.middleName || record.middleName;
    record.birthdate = accountObj.birthdate || record.birthdate;
    record.age = accountObj.age || record.age || calculateAgeFromBirthdate(record.birthdate) || "—";
    record.sex = accountObj.sex || record.sex;
    record.religion = accountObj.religion || record.religion;
    record.homeAddress = accountObj.homeAddress || record.homeAddress;
    record.occupation = accountObj.occupation || record.occupation;
    record.guardian = accountObj.guardian || record.guardian;
    record.phone = accountObj.phone || record.phone;
    record.email = accountObj.email || record.email;
    if (accountObj.emailVerified) record.emailVerified = true;
  }

  localStorage.setItem(STORAGE_PATIENTS_KEY, JSON.stringify(existingPatients));
  return existingPatients;
}

function getAppointments() {
  const raw = localStorage.getItem(STORAGE_BOOKINGS_KEY);
  if (raw) return JSON.parse(raw);

  const initialAppointments = [
    {
      id: "APT-1001",
      lastName: "Santos",
      firstName: "Maria",
      middleName: "Reyes",
      phone: "09175550192",
      email: "maria.santos@gmail.com",
      category: "Orthodontics",
      service: "Conventional Orthodontic Treatment",
      duration: "60 mins",
      rate: "₱60,000",
      paymentMethod: "GCash",
      paymentStatus: "Paid",
      amountPaid: "₱60,000",
      receiptNo: "RCP-1001",
      dateISO: "2026-10-24",
      timeSlot: "10:30 AM",
      schedule: "Oct 24, 2026, 10:30 AM",
      doctorName: DEFAULT_DOCTOR_NAME,
      toothArea: "Upper & Lower Arch",
      diagnosis: "Class I Malocclusion with mild crowding",
      treatmentNotes: "Initial braces installation completed. Advised soft diet and monthly adjustment.",
      notes: "Initial braces installation. Schedule monthly adjustment.",
      status: "Completed",
      cancelledBy: null,
      cancellationFee: "₱0",
      cancellationFeeStatus: "N/A",
      cancellationReason: "",
      recordType: "Initial Booking",
      followUpOf: null
    },
    {
      id: "APT-1002",
      lastName: "Santos",
      firstName: "Maria",
      middleName: "Reyes",
      phone: "09175550192",
      email: "maria.santos@gmail.com",
      category: "Periodontics (Gum & Cleaning Care)",
      service: "Oral Prophylaxis — Moderate",
      duration: "45 mins",
      rate: "₱1,300",
      paymentMethod: "Maya",
      paymentStatus: "Pending",
      amountPaid: "₱0",
      receiptNo: "RCP-1002",
      dateISO: "2026-12-05",
      timeSlot: "09:45 AM",
      schedule: "Dec 5, 2026, 09:45 AM",
      doctorName: DEFAULT_DOCTOR_NAME,
      toothArea: "",
      diagnosis: "",
      treatmentNotes: "",
      notes: "Follow-up cleaning as advised during consultation.",
      status: "Confirmed",
      cancelledBy: null,
      cancellationFee: "₱0",
      cancellationFeeStatus: "N/A",
      cancellationReason: "",
      recordType: "Initial Booking",
      followUpOf: null
    }
  ];
  localStorage.setItem(STORAGE_BOOKINGS_KEY, JSON.stringify(initialAppointments));
  syncPatientsFromAppointments(initialAppointments);
  if (getActivityHistory().length === 0) {
    logActivity("Initialized Clinic Records", "Loaded sample clinic records APT-1001 and APT-1002", "Santos, Maria Reyes", "GCash", "₱60,000");
  }
  return initialAppointments;
}

function saveAppointments(list) {
  localStorage.setItem(STORAGE_BOOKINGS_KEY, JSON.stringify(list));
  syncPatientsFromAppointments(list);
  list.forEach((apt) => upsertAppointmentToSupabase(apt));
}

function getPatientRecords() {
  const users = getPatientUsers();
  users.forEach((u) => ensurePatientAccountInRecords(u));
  const raw = localStorage.getItem(STORAGE_PATIENTS_KEY);
  if (raw) return JSON.parse(raw);
  return syncPatientsFromAppointments(getAppointments());
}

function syncPatientsFromAppointments(appointments) {
  const existingRaw = localStorage.getItem(STORAGE_PATIENTS_KEY);
  const existingPatients = existingRaw ? JSON.parse(existingRaw) : [];
  const patientMap = new Map();

  existingPatients.forEach((p) => patientMap.set(p.key, p));

  appointments.forEach((apt) => {
    const key = buildPatientKey(apt);
    let record = Array.from(patientMap.values()).find(
      (p) => p.key === key || (apt.email && p.email && p.email.toLowerCase() === apt.email.toLowerCase())
    );

    if (!record) {
      const birth = apt.birthdate || "1998-05-15";
      record = {
        key,
        patientId: `PAT-${String(patientMap.size + 1).padStart(3, "0")}`,
        lastName: apt.lastName || "",
        firstName: apt.firstName || "",
        middleName: apt.middleName || "",
        birthdate: birth,
        age: apt.age || calculateAgeFromBirthdate(birth) || "—",
        sex: apt.sex || "Female",
        religion: apt.religion || "Roman Catholic",
        homeAddress: apt.homeAddress || "North Fairview, Quezon City",
        occupation: apt.occupation || "Private Employee",
        guardian: apt.guardian || "Elena Santos - Homemaker",
        phone: apt.phone || "",
        email: apt.email || "",
        emailVerified: true,
        visits: []
      };
      patientMap.set(key, record);
    }

    record.phone = apt.phone || record.phone;
    record.email = apt.email || record.email;
    if (apt.middleName) record.middleName = apt.middleName;
    if (apt.age) record.age = apt.age;

    const existingVisitIdx = record.visits.findIndex((v) => v.appointmentId === apt.id);
    const visitEntry = {
      appointmentId: apt.id,
      receiptNo: apt.receiptNo || `RCP-${apt.id.replace("APT-", "")}`,
      dateISO: apt.dateISO,
      schedule: apt.schedule,
      category: apt.category,
      service: apt.service,
      duration: apt.duration || "45 mins",
      rate: apt.rate,
      paymentMethod: apt.paymentMethod || "Cash",
      paymentStatus: apt.paymentStatus || "Pending",
      amountPaid: apt.amountPaid || "₱0",
      doctorName: apt.doctorName || DEFAULT_DOCTOR_NAME,
      toothArea: apt.toothArea || "",
      diagnosis: apt.diagnosis || "",
      treatmentNotes: apt.treatmentNotes || "",
      notes: apt.notes,
      status: apt.status,
      cancelledBy: apt.cancelledBy || null,
      cancellationFee: apt.cancellationFee || "₱0",
      cancellationFeeStatus: apt.cancellationFeeStatus || "N/A",
      recordType: apt.recordType || (apt.followUpOf ? "Follow-Up" : "Initial Booking"),
      followUpOf: apt.followUpOf || null
    };

    if (existingVisitIdx >= 0) {
      record.visits[existingVisitIdx] = visitEntry;
    } else {
      record.visits.push(visitEntry);
    }
  });

  const mergedList = Array.from(patientMap.values());
  localStorage.setItem(STORAGE_PATIENTS_KEY, JSON.stringify(mergedList));
  return mergedList;
}

function formatStatusClass(status) {
  return `status-${String(status || "Pending").replace(/\s+/g, "-")}`;
}

// =========================================
// TIME SLOTS (RESPECTS DOCTOR AVAILABILITY)
// =========================================
function getAllClinicSlots() {
  const avail = getDoctorAvailability();
  const startMinutes = Number(avail.startTimeMinutes) || 9 * 60;
  const endMinutes = Number(avail.endTimeMinutes) || 17 * 60;
  const gapMinutes = 45;
  const slots = [];

  for (let mins = startMinutes; mins <= endMinutes; mins += gapMinutes) {
    slots.push(formatMinutesToSlotLabel(mins));
  }
  return slots;
}

function getAvailableSlotsForDate(selectedDateISO, ignoreAppointmentId = null) {
  const allSlots = getAllClinicSlots();
  if (!selectedDateISO || isDateUnavailableForDoctor(selectedDateISO).unavailable) {
    return { allSlots, availableSlots: [] };
  }

  const appointments = getAppointments();
  const bookedSlotsForDate = appointments
    .filter(
      (apt) =>
        apt.id !== ignoreAppointmentId &&
        apt.dateISO === selectedDateISO &&
        apt.status !== "Cancelled" &&
        apt.status !== "Rejected"
    )
    .map((apt) => apt.timeSlot);

  const availableSlots = allSlots.filter((slot) => !bookedSlotsForDate.includes(slot));
  return { allSlots, availableSlots };
}

function populateAvailableTimeSlotsForDate(selectedDateISO) {
  const minISO = getMinimumAdvanceBookingDateISO();

  if (!selectedDateISO || selectedDateISO < minISO) {
    configureAdvanceDateInput(bookingDateInput, minISO);
    selectedDateISO = bookingDateInput.value;
  }

  const docCheck = isDateUnavailableForDoctor(selectedDateISO);
  if (docCheck.unavailable) {
    bookingTimeSelect.innerHTML = `<option value="" disabled selected>Doctor unavailable on this date</option>`;
    confirmBookingSubmitBtn.disabled = true;
    slotAvailabilityNote.textContent = docCheck.reason;
    return;
  }

  const { allSlots, availableSlots } = getAvailableSlotsForDate(selectedDateISO);

  if (availableSlots.length === 0) {
    bookingTimeSelect.innerHTML = `<option value="" disabled selected>No available time slots for this date</option>`;
    confirmBookingSubmitBtn.disabled = true;
    slotAvailabilityNote.textContent = "All time slots for this date are already booked. Please pick another date.";
  } else {
    bookingTimeSelect.innerHTML = availableSlots
      .map((slot, index) => `<option value="${slot}" ${index === 0 ? "selected" : ""}>${slot}</option>`)
      .join("");
    confirmBookingSubmitBtn.disabled = false;

    const hiddenCount = allSlots.length - availableSlots.length;
    slotAvailabilityNote.textContent =
      hiddenCount > 0
        ? `${availableSlots.length} slot(s) available (${hiddenCount} booked slot(s) hidden). Advance booking (1+ day ahead) active.`
        : `${availableSlots.length} time slots available (45-min intervals). Advance booking (1+ day ahead) active.`;
  }
}

function onBookingDateChange() {
  const docCheck = isDateUnavailableForDoctor(bookingDateInput.value);
  if (docCheck.unavailable) {
    alert(`${docCheck.reason} Selecting the next available consultation day.`);
    configureAdvanceDateInput(bookingDateInput, getNextValidClinicDateISO(bookingDateInput.value, 1));
  } else if (bookingDateInput.value && bookingDateInput.value < getMinimumAdvanceBookingDateISO()) {
    alert("Same-day or past dates are not allowed. Appointments require advance booking.");
    configureAdvanceDateInput(bookingDateInput, getMinimumAdvanceBookingDateISO());
  }
  populateAvailableTimeSlotsForDate(bookingDateInput.value);
  updateSummaryDisplay();
}

// =========================================
// NAVIGATION (HOME, SERVICES, CONTACTS, ABOUT US, DASHBOARDS)
// =========================================
function setActivePatientNav(activeTab) {
  const buttons = [
    { key: "home", el: navHomeBtn },
    { key: "services", el: navServicesBtn },
    { key: "contact", el: navContactBtn },
    { key: "about", el: navAboutBtn }
  ];

  buttons.forEach(({ key, el }) => {
    if (!el) return;
    if (key === activeTab) {
      el.classList.remove("btn-outline");
      el.classList.add("btn-primary");
    } else {
      el.classList.remove("btn-primary");
      el.classList.add("btn-outline");
    }
  });
}

function hideAllPrimaryViews() {
  homePageView.classList.add("hidden");
  heroSection.classList.add("hidden");
  mainCatalogSection.classList.add("hidden");
  categoryPageView.classList.add("hidden");
  contactPageView.classList.add("hidden");
  aboutUsView.classList.add("hidden");
  patientDashboardView.classList.add("hidden");
  adminDashboardView.classList.add("hidden");
}

function openHomeView() {
  hideAllPrimaryViews();
  homePageView.classList.remove("hidden");
  patientNavLinks.classList.remove("hidden");
  setActivePatientNav("home");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openServicesView() {
  hideAllPrimaryViews();
  heroSection.classList.remove("hidden");
  mainCatalogSection.classList.remove("hidden");
  patientNavLinks.classList.remove("hidden");
  renderServices();
  setActivePatientNav("services");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openContactView() {
  hideAllPrimaryViews();
  contactPageView.classList.remove("hidden");
  patientNavLinks.classList.remove("hidden");
  setActivePatientNav("contact");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openAboutView() {
  hideAllPrimaryViews();
  aboutUsView.classList.remove("hidden");
  patientNavLinks.classList.remove("hidden");
  setActivePatientNav("about");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderServices() {
  const catalog = getServicesCatalog();
  servicesGrid.innerHTML = catalog
    .map((service) => {
      const clickHandler = service.directBooking
        ? `openBookingModal('${escapeQuotes(service.title)}', '${escapeQuotes(service.title)}', '${escapeQuotes(service.priceLabel)}', '${escapeQuotes(service.duration)}')`
        : `openCategoryPage('${service.id}')`;

      return `
        <article class="service-card">
          <div class="card-image-wrap">
            <span class="card-number">${service.number}</span>
            <img src="${service.image}" alt="${service.title}" loading="lazy" />
          </div>
          <div class="card-body">
            <div class="card-header-row">
              <div>
                <h2 class="card-title">${service.title}</h2>
                <div class="card-badges-row">
                  <span class="card-meta-pill">${service.meta}</span>
                  <span class="duration-pill">Est. ${service.duration}</span>
                </div>
              </div>
              <button
                type="button"
                class="circle-arrow-btn"
                onclick="${clickHandler}"
                aria-label="Open ${service.title}"
              >
                &#8599;
              </button>
            </div>
            <p class="card-desc-text">${service.description}</p>
            <button
              type="button"
              class="btn btn-primary card-btn-full"
              onclick="${clickHandler}"
            >
              ${service.actionLabel}
            </button>
          </div>
        </article>
      `;
    })
    .join("");
}

function openCategoryPage(categoryId) {
  const category = getServicesCatalog().find((c) => c.id === categoryId);
  if (!category || !category.items) return;

  categoryNumberTag.textContent = category.number;
  categoryPageTitle.textContent = category.title;
  categoryPageDesc.textContent = `${category.description} (Est. ${category.duration})`;
  categoryCountBadge.textContent = `${category.meta} • Est. ${category.duration}`;

  subservicesList.innerHTML = category.items
    .map((item, idx) => {
      const numLabel = String(idx + 1).padStart(2, "0");
      const itemDuration = item.duration || category.duration;

      if (item.variants && item.variants.length > 0) {
        const variantsHtml = item.variants
          .map((variant) => {
            const fullTreatmentName = `${item.name} — ${variant.label}`;
            const varDuration = variant.duration || itemDuration;
            return `
              <div class="variant-item">
                <div>
                  <div class="variant-name">${variant.label}</div>
                  <div class="variant-duration">Est. ${varDuration}</div>
                  ${variant.subnote ? `<div class="variant-subnote">${variant.subnote}</div>` : ""}
                </div>
                <div class="variant-footer">
                  <span class="variant-price">${variant.price}</span>
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    onclick="openBookingModal('${escapeQuotes(fullTreatmentName)}', '${escapeQuotes(category.title)}', '${escapeQuotes(variant.price)}', '${escapeQuotes(varDuration)}')"
                  >
                    Book Now &rarr;
                  </button>
                </div>
              </div>
            `;
          })
          .join("");

        return `
          <div class="subservice-card">
            <div class="subservice-main-row">
              <div class="subservice-title-group">
                <span class="subservice-index">${numLabel}</span>
                <div>
                  <h3 class="subservice-name">${item.name} <span class="duration-inline">&bull; Est. ${itemDuration}</span></h3>
                  ${item.description ? `<p class="subservice-desc">${item.description}</p>` : ""}
                  ${item.note ? `<p class="subservice-note">${item.note}</p>` : ""}
                </div>
              </div>
              <span class="badge-mauve">${item.variants.length} Options</span>
            </div>
            <div class="variants-grid">
              ${variantsHtml}
            </div>
          </div>
        `;
      }

      return `
        <div class="subservice-card">
          <div class="subservice-main-row">
            <div class="subservice-title-group">
              <span class="subservice-index">${numLabel}</span>
              <div>
                <h3 class="subservice-name">${item.name} <span class="duration-inline">&bull; Est. ${itemDuration}</span></h3>
                ${item.description ? `<p class="subservice-desc">${item.description}</p>` : ""}
                ${item.note ? `<p class="subservice-note">${item.note}</p>` : ""}
              </div>
            </div>
            <div class="subservice-action-group">
              <span class="subservice-price">${item.price}</span>
              <button
                type="button"
                class="btn btn-primary btn-sm"
                onclick="openBookingModal('${escapeQuotes(item.name)}', '${escapeQuotes(category.title)}', '${escapeQuotes(item.price)}', '${escapeQuotes(itemDuration)}')"
              >
                Book Now &rarr;
              </button>
            </div>
          </div>
        </div>
      `;
    })
    .join("");

  hideAllPrimaryViews();
  heroSection.classList.remove("hidden");
  categoryPageView.classList.remove("hidden");
  patientNavLinks.classList.remove("hidden");
  setActivePatientNav("services");
  categoryPageView.scrollIntoView({ behavior: "smooth" });
}

function escapeQuotes(str) {
  return String(str).replace(/'/g, "\\'");
}

// =========================================
// STAFF / ADMIN / DOCTOR ACCOUNTS & ROLES
// =========================================
function getStaffAccounts() {
  const raw = localStorage.getItem(STORAGE_STAFF_ACCOUNTS_KEY);
  if (raw) return JSON.parse(raw);

  const defaults = [
    {
      id: "STF-001",
      fullName: "Admin",
      username: "admin",
      password: "aad2026",
      role: "Admin",
      active: true
    },
    {
      id: "STF-002",
      fullName: "Staff",
      username: "staff1",
      password: "stf2026",
      role: "Staff",
      active: true
    },
    {
      id: "STF-003",
      fullName: "Dr. Ardeen Oida",
      username: "doctor1",
      password: "doc2026",
      role: "Doctor",
      active: true
    }
  ];
  localStorage.setItem(STORAGE_STAFF_ACCOUNTS_KEY, JSON.stringify(defaults));
  return defaults;
}

function saveStaffAccounts(list) {
  localStorage.setItem(STORAGE_STAFF_ACCOUNTS_KEY, JSON.stringify(list));
}

function getStaffSession() {
  const raw = sessionStorage.getItem(STORAGE_STAFF_SESSION_KEY);
  return raw ? JSON.parse(raw) : null;
}

function isAdminLoggedIn() {
  return Boolean(getStaffSession());
}

function populateStaffSelectOptions() {
  const selectEl = document.getElementById("targetStaffSelect");
  if (!selectEl) return;
  const accounts = getStaffAccounts();
  selectEl.innerHTML = accounts
    .map((acc) => `<option value="${acc.username}">${acc.fullName} (${acc.username} — ${acc.role})</option>`)
    .join("");
}

function renderStaffAccountsTable() {
  const accounts = getStaffAccounts();
  const tbody = document.getElementById("staffAccountsTableBody");
  if (!tbody) return;

  tbody.innerHTML = accounts
    .map((acc) => {
      const statusLabel = acc.active !== false ? "Active" : "Deactivated";
      const statusClass = acc.active !== false ? "status-Confirmed" : "status-Deactivated";
      const toggleLabel = acc.active !== false ? "Deactivate" : "Activate";
      const isPrimaryAdmin = acc.username.toLowerCase() === "admin";

      return `
        <tr>
          <td><div class="table-primary-text">${acc.fullName}</div></td>
          <td>${acc.username}</td>
          <td><span class="badge-mauve">${acc.role}</span></td>
          <td><span class="status-pill ${statusClass}">${statusLabel}</span></td>
          <td>
            <div class="table-actions-cell">
              <button type="button" class="btn btn-outline btn-xs" onclick="editStaffAccount('${acc.id}')">Edit</button>
              ${
                isPrimaryAdmin
                  ? `<span class="table-sub-text">Primary Admin</span>`
                  : `<button type="button" class="btn btn-neutral btn-xs" onclick="toggleStaffActive('${acc.id}')">${toggleLabel}</button>`
              }
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  populateStaffSelectOptions();
}

function editStaffAccount(staffId) {
  const acc = getStaffAccounts().find((a) => a.id === staffId);
  if (!acc) return;

  document.getElementById("editingStaffId").value = acc.id;
  document.getElementById("newStaffName").value = acc.fullName;
  document.getElementById("newStaffUsername").value = acc.username;
  document.getElementById("newStaffRole").value = acc.role;
  document.getElementById("newStaffPassword").value = acc.password;
  document.getElementById("staffFormHeading").textContent = `Edit Account (${acc.username})`;
  document.getElementById("saveStaffSubmitBtn").textContent = "Save Changes";
  document.getElementById("cancelEditStaffBtn").classList.remove("hidden");
  document.getElementById("addStaffMessage").textContent = "";
}

function resetStaffForm() {
  document.getElementById("editingStaffId").value = "";
  document.getElementById("addStaffAccountForm").reset();
  document.getElementById("staffFormHeading").textContent = "Add Staff / Doctor / Admin Account";
  document.getElementById("saveStaffSubmitBtn").textContent = "+ Create Account";
  document.getElementById("cancelEditStaffBtn").classList.add("hidden");
}

function toggleStaffActive(staffId) {
  const accounts = getStaffAccounts();
  const idx = accounts.findIndex((a) => a.id === staffId);
  if (idx < 0) return;

  accounts[idx].active = accounts[idx].active === false;
  saveStaffAccounts(accounts);
  logActivity(
    accounts[idx].active ? "Activated Staff Account" : "Deactivated Staff Account",
    `${accounts[idx].fullName} (${accounts[idx].role}) marked ${accounts[idx].active ? "Active" : "Deactivated"}`,
    accounts[idx].fullName
  );
  renderStaffAccountsTable();
}

function handleSaveStaffAccount(event) {
  event.preventDefault();
  const editingId = document.getElementById("editingStaffId").value;
  const fullName = document.getElementById("newStaffName").value.trim();
  const username = document.getElementById("newStaffUsername").value.trim();
  const role = document.getElementById("newStaffRole").value;
  const password = document.getElementById("newStaffPassword").value;
  const msgEl = document.getElementById("addStaffMessage");

  const accounts = getStaffAccounts();

  if (editingId) {
    const idx = accounts.findIndex((a) => a.id === editingId);
    if (idx < 0) return;
    if (accounts.some((a) => a.id !== editingId && a.username.toLowerCase() === username.toLowerCase())) {
      msgEl.textContent = "Username already exists on another account.";
      return;
    }
    accounts[idx].fullName = fullName;
    accounts[idx].username = username;
    accounts[idx].role = role;
    accounts[idx].password = password;
    saveStaffAccounts(accounts);
    logActivity("Edited User Account", `Updated ${role} account '${username}' (${fullName})`, fullName);
    resetStaffForm();
    renderStaffAccountsTable();
    msgEl.textContent = `Account updated for ${fullName} (${role}).`;
    return;
  }

  if (accounts.some((a) => a.username.toLowerCase() === username.toLowerCase())) {
    msgEl.textContent = "Username already exists. Choose a different username.";
    return;
  }

  accounts.push({
    id: `STF-${String(accounts.length + 1).padStart(3, "0")}`,
    fullName,
    username,
    password,
    role,
    active: true
  });
  saveStaffAccounts(accounts);
  renderStaffAccountsTable();
  logActivity("Created Staff Account", `Added ${role} account '${username}' (${fullName})`, fullName);

  event.target.reset();
  msgEl.textContent = `Account created for ${fullName} with role: ${role}.`;
}

function handleChangeStaffPassword(event) {
  event.preventDefault();
  const targetUsername = document.getElementById("targetStaffSelect").value;
  const newPass = document.getElementById("updatedStaffPassword").value;
  const confirmPass = document.getElementById("confirmUpdatedStaffPassword").value;
  const msgEl = document.getElementById("passwordChangeMessage");

  if (newPass !== confirmPass) {
    msgEl.textContent = "New password and confirmation password do not match.";
    return;
  }

  const accounts = getStaffAccounts();
  const idx = accounts.findIndex((a) => a.username === targetUsername);
  if (idx < 0) return;

  accounts[idx].password = newPass;
  saveStaffAccounts(accounts);
  logActivity("Updated Password", `Password updated for '${targetUsername}' (${accounts[idx].role})`, accounts[idx].fullName);

  event.target.reset();
  msgEl.textContent = `Password successfully updated for ${accounts[idx].username}.`;
}

// =========================================
// PATIENT ACCOUNT PORTAL & SEED ACCOUNT
// =========================================
function getPatientUsers() {
  const raw = localStorage.getItem(STORAGE_PATIENT_USERS_KEY);
  if (raw) return JSON.parse(raw);

  const seedUsers = [
    {
      lastName: "Santos",
      firstName: "Maria",
      middleName: "Reyes",
      birthdate: "1998-05-15",
      age: calculateAgeFromBirthdate("1998-05-15"),
      sex: "Female",
      religion: "Roman Catholic",
      homeAddress: "North Fairview, Quezon City",
      occupation: "Private Employee",
      guardian: "Elena Santos - Homemaker",
      phone: "09175550192",
      email: "maria.santos@gmail.com",
      password: "patient2026",
      role: "Patient",
      emailVerified: true,
      phoneVerified: true,
      emailReminders: true,
      smsReminders: true
    }
  ];
  localStorage.setItem(STORAGE_PATIENT_USERS_KEY, JSON.stringify(seedUsers));
  return seedUsers;
}

function savePatientUsers(users) {
  localStorage.setItem(STORAGE_PATIENT_USERS_KEY, JSON.stringify(users));
  users.forEach((u, i) => upsertPatientUserToSupabase(u, i));
}

function getCurrentPatientUser() {
  const raw = sessionStorage.getItem(STORAGE_CURRENT_PATIENT_KEY);
  return raw ? JSON.parse(raw) : null;
}

function updateUserIconState() {
  const currentPatient = getCurrentPatientUser();
  const staffSession = getStaffSession();

  if (staffSession) {
    navUserProfileBtn.classList.add("signed-in");
    navUserProfileBtn.title = `${staffSession.fullName} (${staffSession.role})`;
    navPatientDashboardBtn.classList.add("hidden");
  } else if (currentPatient) {
    navUserProfileBtn.classList.add("signed-in");
    navUserProfileBtn.title = `Patient Dashboard — ${formatFullPatientName(currentPatient)}`;
    navPatientDashboardBtn.classList.remove("hidden");
  } else {
    navUserProfileBtn.classList.remove("signed-in");
    navUserProfileBtn.title = "Account Sign In / Sign Up";
    navPatientDashboardBtn.classList.add("hidden");
  }
}

function handleUserIconClick() {
  if (isAdminLoggedIn()) {
    openAdminDashboard();
    return;
  }

  const currentPatient = getCurrentPatientUser();
  if (currentPatient) {
    openPatientDashboard("dashboard");
  } else {
    // Opened from top navbar Profile Icon -> Admin / Staff Login tab IS inside here
    pendingBookingRequest = null;
    document.getElementById("authRequiredNotice").classList.add("hidden");
    switchAuthTab("signin", true);
    authModal.classList.add("active");
  }
}

function openAuthRequiredForBooking(bookingReq = null) {
  pendingBookingRequest = bookingReq;
  document.getElementById("authRequiredNotice").classList.remove("hidden");
  // When booking an appointment, Admin Login option must NOT be displayed
  switchAuthTab("signin", false);
  authModal.classList.add("active");
}

function closeAuthModal() {
  pendingBookingRequest = null;
  document.getElementById("authRequiredNotice").classList.add("hidden");
  authModal.classList.remove("active");
}

function hideAllAuthPanels() {
  document.getElementById("patientSignInPanel").classList.add("hidden");
  document.getElementById("patientSignUpPanel").classList.add("hidden");
  document.getElementById("forgotPasswordPanel").classList.add("hidden");
  document.getElementById("adminLoginPanel").classList.add("hidden");
}

function switchAuthTab(mode, allowAdminTab = null) {
  const tabsWrap = document.getElementById("authModeTabs");
  const tabSignInBtn = document.getElementById("tabPatientSignInBtn");
  const tabSignUpBtn = document.getElementById("tabPatientSignUpBtn");
  const tabAdminBtn = document.getElementById("tabAdminSignInBtn");

  const showAdminOption = allowAdminTab !== null ? allowAdminTab : !pendingBookingRequest;
  tabAdminBtn.classList.toggle("hidden", !showAdminOption);

  document.getElementById("patientLoginErrorMsg").classList.add("hidden");
  document.getElementById("patientSignUpErrorMsg").classList.add("hidden");
  document.getElementById("signUpVerifyErrorMsg").classList.add("hidden");
  loginErrorMsg.classList.add("hidden");

  tabsWrap.classList.remove("hidden");
  hideAllAuthPanels();

  [tabSignInBtn, tabSignUpBtn, tabAdminBtn].forEach((btn) => {
    btn.classList.remove("btn-primary");
    btn.classList.add("btn-outline");
  });

  if (mode === "signup") {
    document.getElementById("patientSignUpPanel").classList.remove("hidden");
    document.getElementById("signUpStep1FormWrap").classList.remove("hidden");
    document.getElementById("signUpStep2VerifyWrap").classList.add("hidden");
    tabSignUpBtn.classList.replace("btn-outline", "btn-primary");
    document.getElementById("authModalBadge").textContent = "PATIENT REGISTRATION";
    document.getElementById("authModalTitle").textContent = "Sign Up";
  } else if (mode === "admin" && showAdminOption) {
    document.getElementById("adminLoginPanel").classList.remove("hidden");
    tabAdminBtn.classList.replace("btn-outline", "btn-primary");
    document.getElementById("authModalBadge").textContent = "ADMIN / STAFF / DOCTOR";
    document.getElementById("authModalTitle").textContent = "Clinic Staff Login";
  } else {
    document.getElementById("patientSignInPanel").classList.remove("hidden");
    tabSignInBtn.classList.replace("btn-outline", "btn-primary");
    document.getElementById("authModalBadge").textContent = "PATIENT PORTAL";
    document.getElementById("authModalTitle").textContent = "Sign In";
  }
}

function openForgotPasswordPanel() {
  document.getElementById("authModeTabs").classList.add("hidden");
  hideAllAuthPanels();
  document.getElementById("forgotPasswordPanel").classList.remove("hidden");
  document.getElementById("forgotStep1RequestWrap").classList.remove("hidden");
  document.getElementById("forgotStep2ResetWrap").classList.add("hidden");
  document.getElementById("forgotRequestErrorMsg").classList.add("hidden");
  document.getElementById("forgotResetErrorMsg").classList.add("hidden");

  const prefillEmail = document.getElementById("patientLoginEmail").value.trim();
  if (prefillEmail) {
    document.getElementById("forgotEmailInput").value = prefillEmail;
  }

  document.getElementById("authModalBadge").textContent = "ACCOUNT RECOVERY";
  document.getElementById("authModalTitle").textContent = "Forgot Password";
}

function renderSignUpOtpStepUI(email, phone, code, channel, deliveryStatus) {
  const targetDesc =
    channel === "both"
      ? `${email} and SMS ${phone}`
      : channel === "sms"
        ? `SMS ${phone}`
        : `${email}`;

  document.getElementById("signUpSentEmailNotice").textContent =
    `We sent a 6-digit verification code to ${targetDesc}. Enter the code below to verify your account.`;
  document.getElementById("signUpDeliveryStatusText").textContent = deliveryStatus;

  const emailBtn = document.getElementById("signUpEmailMailtoLink");
  const smsBtn = document.getElementById("signUpSmsLink");
  const emailCard = document.getElementById("signUpDemoEmailCard");
  const smsCard = document.getElementById("signUpDemoSmsCard");

  const showEmail = channel === "email" || channel === "both";
  const showSms = channel === "sms" || channel === "both";

  emailBtn.classList.toggle("hidden", !showEmail);
  emailCard.classList.toggle("hidden", !showEmail);
  smsBtn.classList.toggle("hidden", !showSms);
  smsCard.classList.toggle("hidden", !showSms);

  emailBtn.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent("AAD Dental Clinic — Verification Code")}&body=${encodeURIComponent(`Your AAD Dental Clinic verification code is: ${code}`)}`;
  smsBtn.href = `sms:${phone}?body=${encodeURIComponent(`AAD Dental Clinic OTP: ${code}`)}`;

  document.getElementById("signUpDemoEmailTo").textContent = email;
  document.getElementById("signUpDemoSmsTo").textContent = phone;
  document.getElementById("signUpGeneratedCodeDisplay").textContent = code;
  document.getElementById("signUpGeneratedSmsCodeDisplay").textContent = code;
  document.getElementById("signUpDemoInboxBox").classList.add("hidden");
}

function toggleSignUpDemoInbox() {
  document.getElementById("signUpDemoInboxBox").classList.toggle("hidden");
}

function toggleForgotDemoInbox() {
  document.getElementById("forgotDemoInboxBox").classList.toggle("hidden");
}

async function handleSendSignUpAuthCode(event) {
  event.preventDefault();

  const lastNameEl = document.getElementById("signUpLastName");
  const firstNameEl = document.getElementById("signUpFirstName");
  const middleNameEl = document.getElementById("signUpMiddleName");
  const ageEl = document.getElementById("signUpAge");
  const religionEl = document.getElementById("signUpReligion");
  const occupationEl = document.getElementById("signUpOccupation");
  const guardianEl = document.getElementById("signUpGuardian");
  const phoneEl = document.getElementById("signUpPhone");

  [lastNameEl, firstNameEl, middleNameEl, religionEl, occupationEl, guardianEl].forEach(sanitizeTextNoNumbers);
  sanitizeDigitsOnly(ageEl);
  sanitizePhoneInput(phoneEl);

  const lastName = lastNameEl.value.trim();
  const firstName = firstNameEl.value.trim();
  const middleName = middleNameEl.value.trim();
  const birthdate = document.getElementById("signUpBirthdate").value;
  const age = ageEl.value.trim() || calculateAgeFromBirthdate(birthdate) || "—";
  const sex = document.getElementById("signUpSex").value;
  const religion = religionEl.value.trim();
  const homeAddress = document.getElementById("signUpHomeAddress").value.trim();
  const occupation = occupationEl.value.trim();
  const guardian = guardianEl.value.trim();
  const phone = phoneEl.value.trim();
  const email = document.getElementById("signUpEmail").value.trim().toLowerCase();
  const otpChannel = document.getElementById("signUpOtpChannel").value || "both";
  const password = document.getElementById("signUpPassword").value;
  const confirmPassword = document.getElementById("signUpConfirmPassword").value;
  const errEl = document.getElementById("patientSignUpErrorMsg");

  if (!isValidElevenDigitPhone(phone)) {
    errEl.textContent = "Cellphone number must be exactly 11 digits (e.g., 09171234567).";
    errEl.classList.remove("hidden");
    return;
  }

  if (!isValidGmailAddress(email)) {
    errEl.textContent = "Incomplete or invalid Gmail address. Please enter a valid @gmail.com email (e.g., name@gmail.com).";
    errEl.classList.remove("hidden");
    return;
  }

  if (password !== confirmPassword) {
    errEl.textContent = "Passwords do not match. Please re-enter the same password.";
    errEl.classList.remove("hidden");
    return;
  }

  const users = getPatientUsers();
  if (users.some((u) => u.email.toLowerCase() === email)) {
    errEl.textContent = "An account with this Gmail address already exists.";
    errEl.classList.remove("hidden");
    return;
  }

  errEl.classList.add("hidden");
  pendingSignUpChannel = otpChannel;
  pendingSignUpDraft = {
    lastName,
    firstName,
    middleName,
    birthdate,
    age,
    sex,
    religion,
    homeAddress,
    occupation,
    guardian,
    phone,
    email,
    password,
    role: "Patient",
    emailVerified: otpChannel === "email" || otpChannel === "both",
    phoneVerified: otpChannel === "sms" || otpChannel === "both",
    emailReminders: true,
    smsReminders: true
  };
  pendingSignUpCode = generateSixDigitCode();

  const deliveryStatus = await dispatchVerificationCode({
    email,
    phone,
    code: pendingSignUpCode,
    channel: otpChannel,
    purposeLabel: "Account Sign Up"
  });

  renderSignUpOtpStepUI(email, phone, pendingSignUpCode, otpChannel, deliveryStatus);

  document.getElementById("signUpAuthCodeInput").value = "";
  document.getElementById("signUpVerifyErrorMsg").classList.add("hidden");
  document.getElementById("signUpStep1FormWrap").classList.add("hidden");
  document.getElementById("signUpStep2VerifyWrap").classList.remove("hidden");
}

async function resendSignUpAuthCode() {
  if (!pendingSignUpDraft) return;
  pendingSignUpCode = generateSixDigitCode();
  const deliveryStatus = await dispatchVerificationCode({
    email: pendingSignUpDraft.email,
    phone: pendingSignUpDraft.phone,
    code: pendingSignUpCode,
    channel: pendingSignUpChannel,
    purposeLabel: "Account Sign Up (Resend)"
  });
  renderSignUpOtpStepUI(
    pendingSignUpDraft.email,
    pendingSignUpDraft.phone,
    pendingSignUpCode,
    pendingSignUpChannel,
    deliveryStatus
  );
  document.getElementById("signUpVerifyErrorMsg").classList.add("hidden");
  alert("A new 6-digit verification code has been dispatched.");
}

function backToSignUpDetails() {
  document.getElementById("signUpStep2VerifyWrap").classList.add("hidden");
  document.getElementById("signUpStep1FormWrap").classList.remove("hidden");
}

function completePatientLoginSession(matchedUser) {
  sessionStorage.setItem(STORAGE_CURRENT_PATIENT_KEY, JSON.stringify(matchedUser));
  ensurePatientAccountInRecords(matchedUser);
  updateUserIconState();
  resetInactivityTimer();

  const resumeBooking = pendingBookingRequest;
  closeAuthModal();

  if (resumeBooking) {
    openBookingModal(
      resumeBooking.serviceName,
      resumeBooking.categoryName,
      resumeBooking.priceLabel,
      resumeBooking.durationLabel
    );
  } else {
    openPatientDashboard("dashboard");
  }
}

function handleVerifySignUpCode(event) {
  event.preventDefault();
  const enteredCode = sanitizeTimeValue(document.getElementById("signUpAuthCodeInput").value);
  const errEl = document.getElementById("signUpVerifyErrorMsg");

  if (!pendingSignUpDraft || enteredCode !== pendingSignUpCode) {
    errEl.textContent = "Invalid verification code. Please check the 6-digit code sent to your Email or SMS.";
    errEl.classList.remove("hidden");
    return;
  }

  const createdAccount = { ...pendingSignUpDraft, emailVerified: true, phoneVerified: true };
  const users = getPatientUsers();
  users.push(createdAccount);
  savePatientUsers(users);
  ensurePatientAccountInRecords(createdAccount);
  addPatientNotification(
    createdAccount.email,
    "Welcome to AAD Dental Clinic",
    "Your patient account is verified. You can now book appointments, check dental records, and view billing statements.",
    "info"
  );
  logActivity(
    "Patient Account Created",
    `Verified via ${pendingSignUpChannel.toUpperCase()} OTP (${createdAccount.email} / ${createdAccount.phone})`,
    formatFullPatientName(createdAccount)
  );

  pendingSignUpDraft = null;
  pendingSignUpCode = null;
  errEl.classList.add("hidden");
  document.getElementById("patientSignUpForm").reset();
  document.getElementById("verifySignUpCodeForm").reset();

  completePatientLoginSession(createdAccount);
}

async function handleSendForgotPasswordCode(event) {
  event.preventDefault();
  const identifier = document.getElementById("forgotEmailInput").value.trim().toLowerCase();
  const channel = document.getElementById("forgotOtpChannel").value || "both";
  const errEl = document.getElementById("forgotRequestErrorMsg");

  const users = getPatientUsers();
  const matched = users.find(
    (u) => u.email.toLowerCase() === identifier || u.phone === identifier
  );
  if (!matched) {
    errEl.textContent = "No patient account found matching that Gmail address or 11-digit phone number.";
    errEl.classList.remove("hidden");
    return;
  }

  errEl.classList.add("hidden");
  pendingForgotTargetUser = matched;
  pendingForgotChannel = channel;
  pendingForgotCode = generateSixDigitCode();

  const deliveryStatus = await dispatchVerificationCode({
    email: matched.email,
    phone: matched.phone,
    code: pendingForgotCode,
    channel,
    purposeLabel: "Password Reset"
  });

  const targetDesc =
    channel === "both"
      ? `${matched.email} and SMS ${matched.phone}`
      : channel === "sms"
        ? `SMS ${matched.phone}`
        : `${matched.email}`;

  document.getElementById("forgotSentEmailNotice").textContent =
    `A 6-digit password reset code has been sent to ${targetDesc}. Enter the code and choose a new password.`;
  document.getElementById("forgotDeliveryStatusText").textContent = deliveryStatus;

  const showEmail = channel === "email" || channel === "both";
  const showSms = channel === "sms" || channel === "both";

  const emailLink = document.getElementById("forgotEmailMailtoLink");
  const smsLink = document.getElementById("forgotSmsLink");
  emailLink.classList.toggle("hidden", !showEmail);
  smsLink.classList.toggle("hidden", !showSms);
  document.getElementById("forgotDemoEmailCard").classList.toggle("hidden", !showEmail);
  document.getElementById("forgotDemoSmsCard").classList.toggle("hidden", !showSms);

  emailLink.href = `mailto:${encodeURIComponent(matched.email)}?subject=${encodeURIComponent("AAD Dental Clinic — Password Reset Code")}&body=${encodeURIComponent(`Your AAD Dental Clinic password reset code is: ${pendingForgotCode}`)}`;
  smsLink.href = `sms:${matched.phone}?body=${encodeURIComponent(`AAD Dental Clinic Reset OTP: ${pendingForgotCode}`)}`;

  document.getElementById("forgotDemoEmailTo").textContent = matched.email;
  document.getElementById("forgotDemoSmsTo").textContent = matched.phone;
  document.getElementById("forgotGeneratedCodeDisplay").textContent = pendingForgotCode;
  document.getElementById("forgotGeneratedSmsCodeDisplay").textContent = pendingForgotCode;
  document.getElementById("forgotDemoInboxBox").classList.add("hidden");

  document.getElementById("forgotCodeInput").value = "";
  document.getElementById("forgotNewPasswordInput").value = "";
  document.getElementById("forgotConfirmPasswordInput").value = "";
  document.getElementById("forgotResetErrorMsg").classList.add("hidden");
  document.getElementById("forgotStep1RequestWrap").classList.add("hidden");
  document.getElementById("forgotStep2ResetWrap").classList.remove("hidden");
}

function handleResetPasswordWithCode(event) {
  event.preventDefault();
  const codeVal = sanitizeTimeValue(document.getElementById("forgotCodeInput").value);
  const newPass = document.getElementById("forgotNewPasswordInput").value;
  const confirmPass = document.getElementById("forgotConfirmPasswordInput").value;
  const errEl = document.getElementById("forgotResetErrorMsg");

  if (!pendingForgotTargetUser || codeVal !== pendingForgotCode) {
    errEl.textContent = "Invalid reset code. Please check the 6-digit code sent to your Email or SMS.";
    errEl.classList.remove("hidden");
    return;
  }

  if (newPass !== confirmPass) {
    errEl.textContent = "New password and re-entered password do not match.";
    errEl.classList.remove("hidden");
    return;
  }

  const users = getPatientUsers();
  const idx = users.findIndex((u) => u.email.toLowerCase() === pendingForgotTargetUser.email.toLowerCase());
  if (idx < 0) return;

  users[idx].password = newPass;
  savePatientUsers(users);
  logActivity("Password Reset", `Reset password via ${pendingForgotChannel.toUpperCase()} OTP for ${users[idx].email}`, formatFullPatientName(users[idx]));

  pendingForgotTargetUser = null;
  pendingForgotCode = null;
  errEl.classList.add("hidden");
  alert("Your password has been reset. You can now sign in with your new password.");
  switchAuthTab("signin", true);
}

function handlePatientSignIn(event) {
  event.preventDefault();
  const email = document.getElementById("patientLoginEmail").value.trim().toLowerCase();
  const password = document.getElementById("patientLoginPassword").value;

  const users = getPatientUsers();
  const matched = users.find((u) => u.email.toLowerCase() === email && u.password === password);

  if (matched) {
    logActivity("Patient Sign In", `Signed in (${email})`, formatFullPatientName(matched));
    event.target.reset();
    completePatientLoginSession(matched);
  } else {
    document.getElementById("patientLoginErrorMsg").classList.remove("hidden");
  }
}

function logoutPatient(reasonMessage = null) {
  sessionStorage.removeItem(STORAGE_CURRENT_PATIENT_KEY);
  updateUserIconState();
  closeAuthModal();
  openHomeView();
  if (reasonMessage) alert(reasonMessage);
}

// =========================================
// PATIENT PORTAL DASHBOARD (8 SECTIONS, ZERO EMOJIS)
// =========================================
function openPatientDashboard(initialSection = "dashboard") {
  const patient = getCurrentPatientUser();
  if (!patient) {
    handleUserIconClick();
    return;
  }

  hideAllPrimaryViews();
  patientDashboardView.classList.remove("hidden");
  patientNavLinks.classList.remove("hidden");

  document.getElementById("patientDashUserLabel").textContent = formatFullPatientName(patient);
  document.getElementById("patientDashEmailLabel").textContent = patient.email;
  document.getElementById("pPolicyFeeText").textContent = getCancellationFeeFormatted();
  document.getElementById("pBookCancelFeeLabel").textContent = getCancellationFeeFormatted();

  switchPatientSection(initialSection);
  refreshPatientDashboardData();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function switchPatientSection(sectionName) {
  const sections = {
    dashboard: document.getElementById("patientDashOverviewSection"),
    book: document.getElementById("patientDashBookSection"),
    appointments: document.getElementById("patientDashAppointmentsSection"),
    records: document.getElementById("patientDashRecordsSection"),
    billing: document.getElementById("patientDashBillingSection"),
    notifications: document.getElementById("patientDashNotificationsSection"),
    profile: document.getElementById("patientDashProfileSection"),
    settings: document.getElementById("patientDashSettingsSection")
  };

  const buttons = {
    dashboard: document.getElementById("pSideDashboardBtn"),
    book: document.getElementById("pSideBookBtn"),
    appointments: document.getElementById("pSideAppointmentsBtn"),
    records: document.getElementById("pSideRecordsBtn"),
    billing: document.getElementById("pSideBillingBtn"),
    notifications: document.getElementById("pSideNotificationsBtn"),
    profile: document.getElementById("pSideProfileBtn"),
    settings: document.getElementById("pSideSettingsBtn")
  };

  const headings = {
    dashboard: { title: "Dashboard", sub: "Summary of your upcoming visits, dental history, billing balance, and alerts." },
    book: { title: "Book an Appointment", sub: "Select a dental service, preferred date, and available consultation slot." },
    appointments: { title: "My Appointments", sub: "Track appointment statuses, assigned dentist, and manage cancellations." },
    records: { title: "My Dental Records", sub: "View consultation notes, diagnoses, and completed dental treatments." },
    billing: { title: "Billing & Payments", sub: "View treatment charges, cancellation fees, payment methods, and official receipts." },
    notifications: { title: "Notifications", sub: "Clinic updates on appointment confirmations, rescheduling, and status changes." },
    profile: { title: "My Profile", sub: "Keep your personal details and 11-digit contact number up to date." },
    settings: { title: "Settings", sub: "Manage account password and appointment reminder preferences." }
  };

  Object.keys(sections).forEach((key) => {
    if (sections[key]) sections[key].classList.toggle("hidden", key !== sectionName);
    if (buttons[key]) buttons[key].classList.toggle("active", key === sectionName);
  });

  if (headings[sectionName]) {
    document.getElementById("patientSectionHeading").textContent = headings[sectionName].title;
    document.getElementById("patientSectionSubheading").textContent = headings[sectionName].sub;
  }

  refreshPatientDashboardData();
}

function getPatientOwnAppointments(patient) {
  const email = String(patient.email || "").trim().toLowerCase();
  const fullName = formatFullPatientName(patient).toLowerCase();
  return getAppointments()
    .filter(
      (apt) =>
        (apt.email && apt.email.toLowerCase() === email) ||
        formatFullPatientName(apt).toLowerCase() === fullName
    )
    .sort((a, b) => String(b.dateISO || "").localeCompare(String(a.dateISO || "")));
}

function refreshPatientDashboardData() {
  const patient = getCurrentPatientUser();
  if (!patient) return;

  const myApts = getPatientOwnAppointments(patient);
  const myNotifs = getAllPatientNotifications().filter(
    (n) => n.patientEmail === String(patient.email).toLowerCase()
  );
  const unreadCount = myNotifs.filter((n) => !n.read).length;

  const upcoming = myApts.filter((a) => ["Pending", "Confirmed", "Checked In", "Followed Up"].includes(a.status));
  const completed = myApts.filter((a) => a.status === "Completed");

  let outstandingBalance = 0;
  myApts.forEach((a) => {
    if (a.status === "Cancelled" && a.cancelledBy === "Patient" && a.cancellationFeeStatus === "Unpaid") {
      outstandingBalance += parsePesoAmount(a.cancellationFee);
    } else if (a.status !== "Cancelled" && a.status !== "Rejected" && a.paymentStatus !== "Paid") {
      outstandingBalance += parsePesoAmount(a.rate);
    }
  });

  document.getElementById("pStatUpcoming").textContent = upcoming.length;
  document.getElementById("pStatCompleted").textContent = completed.length;
  document.getElementById("pStatBalance").textContent = formatPeso(outstandingBalance);
  document.getElementById("pStatNotifications").textContent = unreadCount;

  const unreadBadge = document.getElementById("pNotifUnreadBadge");
  if (unreadCount > 0) {
    unreadBadge.textContent = unreadCount;
    unreadBadge.classList.remove("hidden");
  } else {
    unreadBadge.classList.add("hidden");
  }

  const nextBox = document.getElementById("patientNextAppointmentBox");
  const nextSorted = upcoming.slice().sort((a, b) => String(a.dateISO).localeCompare(String(b.dateISO)));
  if (nextSorted.length === 0) {
    nextBox.innerHTML = `<p class="table-sub-text">No upcoming appointments scheduled.</p>`;
  } else {
    const nextApt = nextSorted[0];
    nextBox.innerHTML = `
      <div class="visit-record-item" style="margin-top: 6px;">
        <div class="visit-record-top">
          <div>
            <div class="visit-record-service">${nextApt.service} (${nextApt.rate})</div>
            <div class="visit-record-meta">${nextApt.schedule} &bull; ${nextApt.doctorName || DEFAULT_DOCTOR_NAME} &bull; Ref: ${nextApt.id}</div>
          </div>
          <span class="status-pill ${formatStatusClass(nextApt.status)}">${nextApt.status}</span>
        </div>
      </div>
    `;
  }

  renderPatientDashBookSelectors();
  renderPatientMyAppointments(myApts);
  renderPatientDentalRecords(myApts);
  renderPatientBillingTable(myApts);
  renderPatientNotificationsList(myNotifs);
  populatePatientProfileForm(patient);
  populatePatientSettingsForm(patient);
}

function renderPatientDashBookSelectors() {
  const catSelect = document.getElementById("pBookCategory");
  if (!catSelect) return;
  const catalog = getServicesCatalog();
  const prevCat = catSelect.value;

  catSelect.innerHTML = catalog
    .map((c) => `<option value="${c.id}">${c.number} — ${c.title}</option>`)
    .join("");

  if (prevCat && catalog.some((c) => c.id === prevCat)) {
    catSelect.value = prevCat;
  }

  populatePatientDashServiceOptions();

  const pBookDateEl = document.getElementById("pBookDate");
  configureAdvanceDateInput(pBookDateEl, pBookDateEl.value);
  populatePatientDashTimeSlots();
}

function populatePatientDashServiceOptions() {
  const catId = document.getElementById("pBookCategory").value;
  const svcSelect = document.getElementById("pBookService");
  const cat = getServicesCatalog().find((c) => c.id === catId);
  if (!cat || !svcSelect) return;

  const options = [];
  if (cat.directBooking) {
    options.push({
      label: `${cat.title} (${cat.priceLabel})`,
      name: cat.title,
      price: cat.priceLabel,
      duration: cat.duration
    });
  } else if (cat.items) {
    cat.items.forEach((item) => {
      if (item.variants && item.variants.length > 0) {
        item.variants.forEach((v) => {
          const fullName = `${item.name} — ${v.label}`;
          options.push({
            label: `${fullName} (${v.price})`,
            name: fullName,
            price: v.price,
            duration: v.duration || item.duration || cat.duration
          });
        });
      } else {
        options.push({
          label: `${item.name} (${item.price})`,
          name: item.name,
          price: item.price,
          duration: item.duration || cat.duration
        });
      }
    });
  }

  svcSelect.innerHTML = options
    .map(
      (o, idx) =>
        `<option value="${idx}" data-name="${o.name}" data-price="${o.price}" data-duration="${o.duration}">${o.label}</option>`
    )
    .join("");

  updatePatientDashServiceMeta();
}

function updatePatientDashServiceMeta() {
  const svcSelect = document.getElementById("pBookService");
  const selectedOpt = svcSelect.options[svcSelect.selectedIndex];
  if (!selectedOpt) return;
  document.getElementById("pBookRatePreview").value = selectedOpt.dataset.price || "₱500";
  document.getElementById("pBookDurationPreview").value = selectedOpt.dataset.duration || "30 mins";
}

function onPatientDashDateChange() {
  const dateEl = document.getElementById("pBookDate");
  const docCheck = isDateUnavailableForDoctor(dateEl.value);
  if (docCheck.unavailable) {
    alert(`${docCheck.reason} Selecting the next available consultation day.`);
    configureAdvanceDateInput(dateEl, getNextValidClinicDateISO(dateEl.value, 1));
  } else if (dateEl.value && dateEl.value < getMinimumAdvanceBookingDateISO()) {
    alert("Same-day or past dates are not allowed.");
    configureAdvanceDateInput(dateEl, getMinimumAdvanceBookingDateISO());
  }
  populatePatientDashTimeSlots();
}

function populatePatientDashTimeSlots() {
  const dateEl = document.getElementById("pBookDate");
  const timeSelect = document.getElementById("pBookTime");
  const noteEl = document.getElementById("pBookSlotNote");
  const submitBtn = document.getElementById("pBookSubmitBtn");

  const docCheck = isDateUnavailableForDoctor(dateEl.value);
  if (docCheck.unavailable) {
    timeSelect.innerHTML = `<option value="" disabled selected>Unavailable</option>`;
    submitBtn.disabled = true;
    noteEl.textContent = docCheck.reason;
    return;
  }

  const { allSlots, availableSlots } = getAvailableSlotsForDate(dateEl.value);
  if (availableSlots.length === 0) {
    timeSelect.innerHTML = `<option value="" disabled selected>No slots left for this date</option>`;
    submitBtn.disabled = true;
    noteEl.textContent = "All time slots for this date are already booked.";
  } else {
    timeSelect.innerHTML = availableSlots
      .map((slot, i) => `<option value="${slot}" ${i === 0 ? "selected" : ""}>${slot}</option>`)
      .join("");
    submitBtn.disabled = false;
    const hidden = allSlots.length - availableSlots.length;
    noteEl.textContent = `${availableSlots.length} slot(s) available${hidden > 0 ? ` (${hidden} already booked)` : ""}.`;
  }
}

function handlePatientDashBookingSubmit(event) {
  event.preventDefault();
  const patient = getCurrentPatientUser();
  if (!patient) return;

  const catId = document.getElementById("pBookCategory").value;
  const cat = getServicesCatalog().find((c) => c.id === catId);
  const svcSelect = document.getElementById("pBookService");
  const selectedOpt = svcSelect.options[svcSelect.selectedIndex];
  const dateISO = document.getElementById("pBookDate").value;
  const timeSlot = document.getElementById("pBookTime").value;
  const paymentMethod = document.getElementById("pBookPaymentMethod").value;
  const notes = document.getElementById("pBookNotes").value.trim() || "None";

  if (!selectedOpt || !dateISO || !timeSlot) {
    alert("Please select a valid service, date, and time slot.");
    return;
  }

  const appointments = getAppointments();
  const isTaken = appointments.some(
    (apt) => apt.dateISO === dateISO && apt.timeSlot === timeSlot && apt.status !== "Cancelled" && apt.status !== "Rejected"
  );
  if (isTaken) {
    alert("That time slot was just booked. Please choose another available slot.");
    populatePatientDashTimeSlots();
    return;
  }

  const nextNum = 1001 + appointments.length;
  const newApt = {
    id: `APT-${nextNum}`,
    receiptNo: `RCP-${nextNum}`,
    lastName: patient.lastName,
    firstName: patient.firstName,
    middleName: patient.middleName,
    birthdate: patient.birthdate || "—",
    age: patient.age || calculateAgeFromBirthdate(patient.birthdate) || "—",
    sex: patient.sex || "—",
    religion: patient.religion || "—",
    homeAddress: patient.homeAddress || "—",
    occupation: patient.occupation || "—",
    guardian: patient.guardian || "—",
    phone: patient.phone,
    email: patient.email,
    category: cat ? cat.title : "Consultation",
    service: selectedOpt.dataset.name,
    duration: selectedOpt.dataset.duration || "30 mins",
    rate: selectedOpt.dataset.price || "₱500",
    paymentMethod,
    paymentStatus: "Pending",
    amountPaid: "₱0",
    dateISO,
    timeSlot,
    schedule: `${formatReadableDate(dateISO)}, ${timeSlot}`,
    doctorName: DEFAULT_DOCTOR_NAME,
    toothArea: "",
    diagnosis: "",
    treatmentNotes: "",
    notes,
    status: "Pending",
    cancelledBy: null,
    cancellationFee: "₱0",
    cancellationFeeStatus: "N/A",
    cancellationReason: "",
    recordType: "Initial Booking",
    followUpOf: null
  };

  appointments.unshift(newApt);
  saveAppointments(appointments);
  addPatientNotification(
    patient.email,
    `Booking Submitted (${newApt.id})`,
    `Your appointment request for ${newApt.service} on ${newApt.schedule} has been submitted and is pending confirmation.`,
    "info"
  );
  logActivity(
    "Booked Appointment",
    `${newApt.id} (${newApt.service}) on ${newApt.schedule} via ${paymentMethod}`,
    formatFullPatientName(newApt),
    paymentMethod,
    newApt.rate
  );

  document.getElementById("pBookNotes").value = "";
  refreshPatientDashboardData();
  openConfirmationModal(newApt);
}

function renderPatientMyAppointments(myApts) {
  const tbody = document.getElementById("patientMyAppointmentsBody");
  if (!tbody) return;

  if (myApts.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding: 28px; color: var(--text-muted);">You have no appointments yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = myApts
    .map((apt) => {
      const canClientCancel = ["Pending", "Confirmed"].includes(apt.status);
      let cancelInfo = "";
      if (apt.status === "Cancelled") {
        if (apt.cancelledBy === "Doctor") {
          cancelInfo = `<div class="table-sub-text">Cancelled by Doctor &bull; No Fee (₱0)</div>`;
        } else {
          cancelInfo = `<div class="table-sub-text">Cancelled by Client &bull; Fee: <strong>${apt.cancellationFee}</strong> (${apt.cancellationFeeStatus})</div>`;
        }
      }

      return `
        <tr>
          <td>
            <div class="table-primary-text">${apt.schedule}</div>
            <div class="table-sub-text">${apt.id}</div>
          </td>
          <td>
            <div class="table-primary-text">${apt.service}</div>
            <div class="table-sub-text">${apt.doctorName || DEFAULT_DOCTOR_NAME} &bull; ${apt.rate}</div>
          </td>
          <td>${apt.notes || "None"}</td>
          <td>
            <span class="status-pill ${formatStatusClass(apt.status)}">${apt.status}</span>
            ${cancelInfo}
          </td>
          <td>
            <div class="table-actions-cell">
              ${
                canClientCancel
                  ? `<button type="button" class="btn btn-neutral btn-xs" onclick="cancelAppointmentByClient('${apt.id}')">Cancel Appointment</button>`
                  : `<button type="button" class="btn btn-outline btn-xs" onclick="openReceiptModal('${apt.id}')">View Receipt</button>`
              }
            </div>
          </td>
        </tr>
      `;
    })
    .join("");
}

function cancelAppointmentByClient(appointmentId) {
  const patient = getCurrentPatientUser();
  if (!patient) return;

  const feeStr = getCancellationFeeFormatted();
  const confirmed = confirm(
    `Client Cancellation Policy:\nIf you cancel this appointment, a cancellation fee of ${feeStr} will apply to your account.\n\nDo you want to proceed with cancelling ${appointmentId}?`
  );
  if (!confirmed) return;

  const appointments = getAppointments();
  const target = appointments.find((a) => a.id === appointmentId);
  if (!target) return;

  target.status = "Cancelled";
  target.cancelledBy = "Patient";
  target.cancellationFee = feeStr;
  target.cancellationFeeStatus = "Unpaid";
  target.cancellationReason = "Cancelled by patient via Patient Portal";
  saveAppointments(appointments);

  addPatientNotification(
    target.email,
    `Appointment Cancelled (${target.id})`,
    `You cancelled ${target.service} (${target.schedule}). A client cancellation fee of ${feeStr} applies.`,
    "warning"
  );
  logActivity(
    "Client Cancelled Appointment",
    `${target.id} cancelled by patient. Cancellation fee applied: ${feeStr}`,
    formatFullPatientName(target),
    target.paymentMethod,
    feeStr
  );

  refreshPatientDashboardData();
  populateAvailableTimeSlotsForDate(bookingDateInput.value);
}

function renderPatientDentalRecords(myApts) {
  const listEl = document.getElementById("patientMyDentalRecordsList");
  if (!listEl) return;

  const records = myApts.filter(
    (a) => a.status === "Completed" || a.status === "Followed Up" || a.diagnosis || a.treatmentNotes
  );

  if (records.length === 0) {
    listEl.innerHTML = `<div class="info-card"><p class="table-sub-text">No dental treatment records recorded yet.</p></div>`;
    return;
  }

  listEl.innerHTML = records
    .map(
      (r) => `
      <div class="visit-record-item">
        <div class="visit-record-top">
          <div>
            <div class="visit-record-service">${r.service}</div>
            <div class="visit-record-meta">${r.schedule} &bull; Dentist: ${r.doctorName || DEFAULT_DOCTOR_NAME} &bull; Ref: ${r.appointmentId || r.id}</div>
          </div>
          <span class="status-pill ${formatStatusClass(r.status)}">${r.status}</span>
        </div>
        ${r.toothArea ? `<div class="table-sub-text"><strong>Tooth / Area:</strong> ${r.toothArea}</div>` : ""}
        <div class="visit-record-notes">
          <div><strong>Diagnosis:</strong> ${r.diagnosis || "Pending clinical diagnosis entry"}</div>
          <div style="margin-top: 4px;"><strong>Treatment Notes:</strong> ${r.treatmentNotes || r.notes || "No clinical notes"}</div>
        </div>
      </div>
    `
    )
    .join("");
}

function printCurrentPatientRecords() {
  const patient = getCurrentPatientUser();
  if (!patient) return;
  const records = getPatientRecords();
  const match = records.find((p) => p.email && p.email.toLowerCase() === patient.email.toLowerCase());
  if (match) {
    currentHistoryPatientKey = match.key;
    printPatientRecordHistory();
  }
}

function renderPatientBillingTable(myApts) {
  const tbody = document.getElementById("patientBillingTableBody");
  if (!tbody) return;

  let totalBilled = 0;
  let totalPaid = 0;
  let totalCancelFeesDue = 0;

  myApts.forEach((a) => {
    if (a.status === "Cancelled") {
      if (a.cancelledBy === "Patient") {
        const feeVal = parsePesoAmount(a.cancellationFee);
        totalBilled += feeVal;
        if (a.cancellationFeeStatus === "Paid") {
          totalPaid += feeVal;
        } else if (a.cancellationFeeStatus === "Unpaid") {
          totalCancelFeesDue += feeVal;
        }
      }
    } else if (a.status !== "Rejected") {
      const rateVal = parsePesoAmount(a.rate);
      totalBilled += rateVal;
      if (a.paymentStatus === "Paid") {
        totalPaid += parsePesoAmount(a.amountPaid || a.rate);
      }
    }
  });

  document.getElementById("pBillTotal").textContent = formatPeso(totalBilled);
  document.getElementById("pBillPaid").textContent = formatPeso(totalPaid);
  document.getElementById("pBillCancelFees").textContent = formatPeso(totalCancelFeesDue);

  if (myApts.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding: 28px; color: var(--text-muted);">No billing records available.</td></tr>`;
    return;
  }

  tbody.innerHTML = myApts
    .map((a) => {
      const receiptNo = a.receiptNo || `RCP-${a.id.replace("APT-", "")}`;
      const cancelFeeLabel =
        a.status === "Cancelled"
          ? a.cancelledBy === "Doctor"
            ? "₱0 (Cancelled by Doctor — No Fee)"
            : `${a.cancellationFee} (${a.cancellationFeeStatus})`
          : "None";

      const paymentStatusLabel =
        a.status === "Cancelled"
          ? a.cancelledBy === "Doctor"
            ? "Waived"
            : a.cancellationFeeStatus
          : a.paymentStatus || "Pending";

      return `
        <tr>
          <td>
            <div class="table-primary-text">${receiptNo}</div>
            <div class="table-sub-text">${a.id}</div>
          </td>
          <td>
            <div class="table-primary-text">${a.service}</div>
            <div class="table-sub-text">${a.schedule}</div>
          </td>
          <td>
            <div class="table-primary-text">${a.status === "Cancelled" ? "Service Waived" : a.rate}</div>
            <div class="table-sub-text">Cancellation Fee: ${cancelFeeLabel}</div>
          </td>
          <td>
            <div class="table-primary-text">${a.paymentMethod || "Cash"}</div>
            <span class="status-pill ${paymentStatusLabel === "Paid" ? "status-Completed" : "status-Pending"}">${paymentStatusLabel}</span>
          </td>
          <td>
            <button type="button" class="btn btn-outline btn-xs" onclick="openReceiptModal('${a.id}')">View Receipt</button>
          </td>
        </tr>
      `;
    })
    .join("");
}

function renderPatientNotificationsList(myNotifs) {
  const listEl = document.getElementById("patientNotificationsList");
  if (!listEl) return;

  if (myNotifs.length === 0) {
    listEl.innerHTML = `<div class="info-card"><p class="table-sub-text">No notifications yet.</p></div>`;
    return;
  }

  listEl.innerHTML = myNotifs
    .map(
      (n) => `
      <div class="activity-feed-item ${n.read ? "" : "notif-unread"}">
        <div class="visit-record-top">
          <div>
            <strong>${n.title}</strong>
            ${n.read ? "" : `<span class="badge-mauve" style="margin-left: 8px;">New</span>`}
          </div>
          <span class="table-sub-text">${n.timestamp}</span>
        </div>
        <div class="table-sub-text" style="color: var(--neutral-text); margin-top: 4px;">${n.message}</div>
      </div>
    `
    )
    .join("");
}

function markAllPatientNotificationsRead() {
  const patient = getCurrentPatientUser();
  if (!patient) return;
  const email = String(patient.email).toLowerCase();
  const list = getAllPatientNotifications().map((n) =>
    n.patientEmail === email ? { ...n, read: true } : n
  );
  saveAllPatientNotifications(list);
  refreshPatientDashboardData();
}

function populatePatientProfileForm(patient) {
  document.getElementById("pProfLastName").value = patient.lastName || "";
  document.getElementById("pProfFirstName").value = patient.firstName || "";
  document.getElementById("pProfMiddleName").value = patient.middleName || "";
  document.getElementById("pProfBirthdate").value = patient.birthdate || "";
  document.getElementById("pProfAge").value = patient.age || calculateAgeFromBirthdate(patient.birthdate) || "";
  document.getElementById("pProfSex").value = patient.sex || "Female";
  document.getElementById("pProfReligion").value = patient.religion || "";
  document.getElementById("pProfAddress").value = patient.homeAddress || "";
  document.getElementById("pProfOccupation").value = patient.occupation || "";
  document.getElementById("pProfGuardian").value = patient.guardian || "";
  document.getElementById("pProfPhone").value = patient.phone || "";
  document.getElementById("pProfEmail").value = patient.email || "";
}

function handleUpdatePatientProfile(event) {
  event.preventDefault();
  const patient = getCurrentPatientUser();
  if (!patient) return;

  const phoneEl = document.getElementById("pProfPhone");
  sanitizePhoneInput(phoneEl);
  const phone = phoneEl.value.trim();
  const msgEl = document.getElementById("pProfSaveMsg");

  if (!isValidElevenDigitPhone(phone)) {
    msgEl.textContent = "Phone number must be exactly 11 digits.";
    return;
  }

  const updated = {
    ...patient,
    lastName: document.getElementById("pProfLastName").value.trim(),
    firstName: document.getElementById("pProfFirstName").value.trim(),
    middleName: document.getElementById("pProfMiddleName").value.trim(),
    birthdate: document.getElementById("pProfBirthdate").value,
    age: document.getElementById("pProfAge").value.trim(),
    sex: document.getElementById("pProfSex").value,
    religion: document.getElementById("pProfReligion").value.trim(),
    homeAddress: document.getElementById("pProfAddress").value.trim(),
    occupation: document.getElementById("pProfOccupation").value.trim(),
    guardian: document.getElementById("pProfGuardian").value.trim(),
    phone
  };

  const users = getPatientUsers();
  const idx = users.findIndex((u) => u.email.toLowerCase() === patient.email.toLowerCase());
  if (idx >= 0) {
    users[idx] = updated;
    savePatientUsers(users);
  }
  sessionStorage.setItem(STORAGE_CURRENT_PATIENT_KEY, JSON.stringify(updated));
  ensurePatientAccountInRecords(updated);
  updateUserIconState();
  document.getElementById("patientDashUserLabel").textContent = formatFullPatientName(updated);
  msgEl.textContent = "Profile updated successfully.";
}

function populatePatientSettingsForm(patient) {
  document.getElementById("pPrefEmailReminders").checked = patient.emailReminders !== false;
  document.getElementById("pPrefSmsReminders").checked = patient.smsReminders !== false;
}

function handlePatientChangePassword(event) {
  event.preventDefault();
  const patient = getCurrentPatientUser();
  if (!patient) return;

  const curr = document.getElementById("pSetCurrentPass").value;
  const nextP = document.getElementById("pSetNewPass").value;
  const confP = document.getElementById("pSetConfirmPass").value;
  const msgEl = document.getElementById("pSetPassMsg");

  if (curr !== patient.password) {
    msgEl.textContent = "Current password is incorrect.";
    return;
  }
  if (nextP !== confP) {
    msgEl.textContent = "New password and confirmation do not match.";
    return;
  }

  const users = getPatientUsers();
  const idx = users.findIndex((u) => u.email.toLowerCase() === patient.email.toLowerCase());
  if (idx >= 0) {
    users[idx].password = nextP;
    savePatientUsers(users);
    sessionStorage.setItem(STORAGE_CURRENT_PATIENT_KEY, JSON.stringify(users[idx]));
  }
  event.target.reset();
  msgEl.textContent = "Password updated successfully.";
}

function handleSavePatientPreferences(event) {
  event.preventDefault();
  const patient = getCurrentPatientUser();
  if (!patient) return;

  const emailPref = document.getElementById("pPrefEmailReminders").checked;
  const smsPref = document.getElementById("pPrefSmsReminders").checked;

  const users = getPatientUsers();
  const idx = users.findIndex((u) => u.email.toLowerCase() === patient.email.toLowerCase());
  if (idx >= 0) {
    users[idx].emailReminders = emailPref;
    users[idx].smsReminders = smsPref;
    savePatientUsers(users);
    sessionStorage.setItem(STORAGE_CURRENT_PATIENT_KEY, JSON.stringify(users[idx]));
  }
  document.getElementById("pPrefSaveMsg").textContent = "Preferences saved.";
}

// =========================================
// AUTO-LOGOUT WITH NOTIFICATION WARNING
// =========================================
function clearInactivityTimers() {
  if (inactivityTimerId) {
    clearTimeout(inactivityTimerId);
    inactivityTimerId = null;
  }
  if (countdownIntervalId) {
    clearInterval(countdownIntervalId);
    countdownIntervalId = null;
  }
}

function hasActiveAuthenticatedSession() {
  return Boolean(getStaffSession() || getCurrentPatientUser());
}

function resetInactivityTimer() {
  clearInactivityTimers();
  if (!hasActiveAuthenticatedSession()) return;

  const mins = Math.max(1, Number(getSystemSettings().inactivityMinutes) || 2);
  inactivityTimerId = setTimeout(() => {
    showAutoLogoutWarningModal();
  }, mins * 60000);
}

function showAutoLogoutWarningModal() {
  if (!hasActiveAuthenticatedSession()) return;
  let secondsLeft = COUNTDOWN_SECONDS;
  document.getElementById("autoLogoutCountdown").textContent = secondsLeft;
  autoLogoutModal.classList.add("active");

  countdownIntervalId = setInterval(() => {
    secondsLeft -= 1;
    const el = document.getElementById("autoLogoutCountdown");
    if (el) el.textContent = Math.max(0, secondsLeft);
    if (secondsLeft <= 0) {
      executeScheduledLogout();
    }
  }, 1000);
}

function staySignedIn() {
  clearInactivityTimers();
  autoLogoutModal.classList.remove("active");
  resetInactivityTimer();
}

function executeScheduledLogout() {
  clearInactivityTimers();
  autoLogoutModal.classList.remove("active");

  if (getStaffSession()) {
    sessionStorage.removeItem(STORAGE_STAFF_SESSION_KEY);
    updateUserIconState();
    openHomeView();
    alert("You were automatically logged out due to inactivity.");
  } else if (getCurrentPatientUser()) {
    sessionStorage.removeItem(STORAGE_CURRENT_PATIENT_KEY);
    updateUserIconState();
    openHomeView();
    alert("You were automatically signed out due to inactivity.");
  }
}

["click", "keydown", "mousemove", "scroll", "touchstart"].forEach((evtName) => {
  window.addEventListener(evtName, () => {
    if (hasActiveAuthenticatedSession() && !autoLogoutModal.classList.contains("active")) {
      resetInactivityTimer();
    }
  });
});

// =========================================
// PUBLIC PATIENT BOOKING MODAL
// =========================================
function openBookingModal(serviceName, categoryName = "AAD Dental Clinic", priceLabel = "₱500", durationLabel = "30 mins") {
  const currentPatient = getCurrentPatientUser();
  if (!currentPatient) {
    openAuthRequiredForBooking({ serviceName, categoryName, priceLabel, durationLabel });
    return;
  }

  currentBookingDuration = durationLabel || "30 mins";
  summaryServiceName.textContent = serviceName;
  summaryServiceMeta.textContent = `${categoryName} • Est. ${currentBookingDuration}`;
  summaryBadge.textContent = categoryName.toUpperCase();
  summaryServicePrice.textContent = priceLabel;
  summaryTotal.textContent = priceLabel;
  document.getElementById("bookingModalCancelFee").textContent = getCancellationFeeFormatted();

  document.getElementById("lastName").value = currentPatient.lastName || "";
  document.getElementById("firstName").value = currentPatient.firstName || "";
  document.getElementById("middleName").value = currentPatient.middleName || "";
  document.getElementById("phone").value = currentPatient.phone || "";
  document.getElementById("email").value = currentPatient.email || "";

  configureAdvanceDateInput(bookingDateInput, bookingDateInput.value);
  populateAvailableTimeSlotsForDate(bookingDateInput.value);
  updateSummaryDisplay();
  bookingModal.classList.add("active");
}

function closeBookingModal() {
  bookingModal.classList.remove("active");
}

function openConfirmationModal(appointment) {
  document.getElementById("confirmationMessageText").textContent =
    "Hi Patient! Thank you for booking an appointment! Please wait for our clinic staff to confirm your schedule.";
  document.getElementById("confRefId").textContent = appointment.id;
  document.getElementById("confPatientName").textContent = formatFullPatientName(appointment);
  document.getElementById("confServiceName").textContent = appointment.service;
  document.getElementById("confDuration").textContent = appointment.duration || "30 mins";
  document.getElementById("confSchedule").textContent = appointment.schedule;
  document.getElementById("confPaymentMethod").textContent = appointment.paymentMethod || "Cash";
  document.getElementById("confRate").textContent = appointment.rate;

  bookingSuccessModal.classList.add("active");
}

function closeConfirmationModal() {
  bookingSuccessModal.classList.remove("active");
}

function formatReadableDate(dateISO) {
  if (!dateISO) return "";
  const [y, m, d] = dateISO.split("-");
  const dateObj = new Date(Number(y), Number(m) - 1, Number(d));
  return dateObj.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function updateSummaryDisplay() {
  const dateVal = bookingDateInput.value;
  const timeVal = sanitizeTimeValue(bookingTimeSelect.value);
  const payMethod = document.getElementById("paymentMethod").value || "Cash";

  if (summaryPaymentMethod) summaryPaymentMethod.textContent = payMethod;

  if (!timeVal) {
    summaryDateTime.textContent = `${formatReadableDate(dateVal)} — No slots left`;
    return;
  }

  summaryDateTime.textContent = dateVal
    ? `${formatReadableDate(dateVal)}, ${timeVal}`
    : timeVal;
}

function handleBookingSubmit(event) {
  event.preventDefault();

  const currentPatient = getCurrentPatientUser();
  if (!currentPatient) {
    closeBookingModal();
    openAuthRequiredForBooking({
      serviceName: summaryServiceName.textContent,
      categoryName: summaryBadge.textContent,
      priceLabel: summaryTotal.textContent,
      durationLabel: currentBookingDuration
    });
    return;
  }

  const lastNameEl = document.getElementById("lastName");
  const firstNameEl = document.getElementById("firstName");
  const middleNameEl = document.getElementById("middleName");
  const phoneEl = document.getElementById("phone");

  [lastNameEl, firstNameEl, middleNameEl].forEach(sanitizeTextNoNumbers);
  sanitizePhoneInput(phoneEl);

  const phone = phoneEl.value.trim();
  if (!isValidElevenDigitPhone(phone)) {
    alert("Cellphone number must be exactly 11 digits (e.g., 09171234567).");
    return;
  }

  const dateISO = bookingDateInput.value;
  const timeSlot = sanitizeTimeValue(bookingTimeSelect.value);
  const minISO = getMinimumAdvanceBookingDateISO();

  if (!dateISO || !timeSlot) {
    alert("Please select an available date and time slot.");
    return;
  }

  if (dateISO < minISO) {
    alert("Advance booking is required. Please pick a future date.");
    configureAdvanceDateInput(bookingDateInput, minISO);
    populateAvailableTimeSlotsForDate(bookingDateInput.value);
    return;
  }

  const docCheck = isDateUnavailableForDoctor(dateISO);
  if (docCheck.unavailable) {
    alert(docCheck.reason);
    return;
  }

  const appointments = getAppointments();
  const isAlreadyTaken = appointments.some(
    (apt) => apt.dateISO === dateISO && apt.timeSlot === timeSlot && apt.status !== "Cancelled" && apt.status !== "Rejected"
  );
  if (isAlreadyTaken) {
    alert("Sorry, that time slot was just booked. Please select another available time.");
    populateAvailableTimeSlotsForDate(dateISO);
    updateSummaryDisplay();
    return;
  }

  const nextNum = 1001 + appointments.length;
  const paymentMethod = document.getElementById("paymentMethod").value || "Cash";
  const categoryName = summaryBadge.textContent
    ? getServicesCatalog().find((c) => c.title.toUpperCase() === summaryBadge.textContent)?.title || summaryBadge.textContent
    : "Consultation";

  const newAppointment = {
    id: `APT-${nextNum}`,
    receiptNo: `RCP-${nextNum}`,
    lastName: lastNameEl.value.trim(),
    firstName: firstNameEl.value.trim(),
    middleName: middleNameEl.value.trim(),
    birthdate: currentPatient.birthdate || "—",
    age: currentPatient.age || calculateAgeFromBirthdate(currentPatient.birthdate) || "—",
    sex: currentPatient.sex || "—",
    religion: currentPatient.religion || "—",
    homeAddress: currentPatient.homeAddress || "—",
    occupation: currentPatient.occupation || "—",
    guardian: currentPatient.guardian || "—",
    phone,
    email: document.getElementById("email").value.trim(),
    category: categoryName,
    service: summaryServiceName.textContent,
    duration: currentBookingDuration,
    rate: summaryTotal.textContent,
    paymentMethod,
    paymentStatus: "Pending",
    amountPaid: "₱0",
    dateISO,
    timeSlot,
    schedule: `${formatReadableDate(dateISO)}, ${timeSlot}`,
    doctorName: DEFAULT_DOCTOR_NAME,
    toothArea: "",
    diagnosis: "",
    treatmentNotes: "",
    notes: document.getElementById("notes").value.trim() || "None",
    status: "Pending",
    cancelledBy: null,
    cancellationFee: "₱0",
    cancellationFeeStatus: "N/A",
    cancellationReason: "",
    recordType: "Initial Booking",
    followUpOf: null
  };

  appointments.unshift(newAppointment);
  saveAppointments(appointments);
  addPatientNotification(
    newAppointment.email,
    `Appointment Requested (${newAppointment.id})`,
    `Your booking for ${newAppointment.service} on ${newAppointment.schedule} with ${DEFAULT_DOCTOR_NAME} is pending confirmation.`,
    "info"
  );
  logActivity(
    "Booked Appointment",
    `${newAppointment.id} (${newAppointment.service}) on ${newAppointment.schedule} via ${paymentMethod}`,
    formatFullPatientName(newAppointment),
    paymentMethod,
    newAppointment.rate
  );

  closeBookingModal();
  event.target.reset();
  configureAdvanceDateInput(bookingDateInput, dateISO);
  populateAvailableTimeSlotsForDate(bookingDateInput.value);
  updateSummaryDisplay();

  if (isAdminLoggedIn()) refreshAdminViews();
  openConfirmationModal(newAppointment);
}

// =========================================
// ADMIN / STAFF / DOCTOR AUTHENTICATION & ROLE-BASED PORTAL
// =========================================
function handleAdminLogin(event) {
  event.preventDefault();
  const user = document.getElementById("adminUsername").value.trim();
  const pass = document.getElementById("adminPassword").value;

  const accounts = getStaffAccounts();
  const matched = accounts.find(
    (acc) => acc.username.toLowerCase() === user.toLowerCase() && acc.password === pass
  );

  if (!matched) {
    loginErrorMsg.textContent = "Invalid username or password.";
    loginErrorMsg.classList.remove("hidden");
    return;
  }

  if (matched.active === false) {
    loginErrorMsg.textContent = "This account has been deactivated by the Admin.";
    loginErrorMsg.classList.remove("hidden");
    return;
  }

  sessionStorage.setItem(
    STORAGE_STAFF_SESSION_KEY,
    JSON.stringify({
      id: matched.id,
      username: matched.username,
      fullName: matched.fullName,
      role: matched.role
    })
  );
  logActivity("Staff Sign In", `Logged in as ${matched.role} (${matched.fullName})`, matched.fullName);
  closeAuthModal();
  event.target.reset();
  updateUserIconState();
  resetInactivityTimer();
  openAdminDashboard();
}

function logoutStaff(reasonMessage = null) {
  clearInactivityTimers();
  sessionStorage.removeItem(STORAGE_STAFF_SESSION_KEY);
  updateUserIconState();
  openHomeView();
  if (reasonMessage) alert(reasonMessage);
}

function applyRolePermissionsUI(role) {
  const isAdmin = role === "Admin";
  const isStaff = role === "Staff";
  const isDoctor = role === "Doctor";

  document.getElementById("sideBillingBtn").classList.toggle("hidden", isDoctor);
  document.getElementById("sideAvailabilityBtn").classList.toggle("hidden", false);
  document.getElementById("sideServicesBtn").classList.toggle("hidden", !isAdmin);
  document.getElementById("sideReportsBtn").classList.toggle("hidden", !isAdmin);
  document.getElementById("sideHistoryBtn").classList.toggle("hidden", isDoctor);
  document.getElementById("sideStaffBtn").classList.toggle("hidden", !isAdmin);
  document.getElementById("sideSettingsBtn").classList.toggle("hidden", !isAdmin);

  document.getElementById("registerPatientBtn").classList.toggle("hidden", isDoctor);

  const saveDocBtn = document.getElementById("saveDocAvailabilityBtn");
  const addBlockBtn = document.getElementById("addBlockedDateBtn");
  if (saveDocBtn) saveDocBtn.classList.toggle("hidden", isStaff);
  if (addBlockBtn) addBlockBtn.classList.toggle("hidden", isStaff);

  const roleMeta = ROLE_DESCRIPTIONS[role] || ROLE_DESCRIPTIONS.Admin;
  document.getElementById("activeStaffRoleTitle").textContent = roleMeta.title;
  document.getElementById("clinicPortalRoleScope").textContent = `${role.toUpperCase()} — ${roleMeta.title.toUpperCase()}`;
  document.getElementById("roleResponsibilitiesTitle").textContent = `${role} Responsibilities`;
  document.getElementById("roleResponsibilitiesDesc").textContent = roleMeta.summary;
}

function openAdminDashboard() {
  const session = getStaffSession();
  if (!session) return;

  hideAllPrimaryViews();
  patientNavLinks.classList.add("hidden");
  adminDashboardView.classList.remove("hidden");

  document.getElementById("activeStaffRoleBadge").textContent = `ROLE: ${session.role.toUpperCase()}`;
  document.getElementById("activeStaffUserLabel").textContent = session.fullName;
  document.getElementById("adminPolicyCancelFee").textContent = getCancellationFeeFormatted();

  applyRolePermissionsUI(session.role);
  switchAdminSection("dashboard");
  refreshAdminViews();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function switchAdminSection(sectionName) {
  const sections = {
    dashboard: document.getElementById("adminDashboardSection"),
    appointments: document.getElementById("adminAppointmentsSection"),
    records: document.getElementById("adminRecordsSection"),
    billing: document.getElementById("adminBillingSection"),
    availability: document.getElementById("adminAvailabilitySection"),
    services: document.getElementById("adminServicesSection"),
    reports: document.getElementById("adminReportsSection"),
    history: document.getElementById("adminHistorySection"),
    staff: document.getElementById("adminStaffSection"),
    settings: document.getElementById("adminSettingsSection")
  };

  const buttons = {
    dashboard: document.getElementById("sideDashboardBtn"),
    appointments: document.getElementById("sideAppointmentsBtn"),
    records: document.getElementById("sideRecordsBtn"),
    billing: document.getElementById("sideBillingBtn"),
    availability: document.getElementById("sideAvailabilityBtn"),
    services: document.getElementById("sideServicesBtn"),
    reports: document.getElementById("sideReportsBtn"),
    history: document.getElementById("sideHistoryBtn"),
    staff: document.getElementById("sideStaffBtn"),
    settings: document.getElementById("sideSettingsBtn")
  };

  const headings = {
    dashboard: { title: "Dashboard", sub: "Monitor clinic appointments, patient counts, and active role responsibilities." },
    appointments: { title: "Appointments", sub: "Manage appointment requests, check-ins, rescheduling, treatment notes, and cancellations." },
    records: { title: "Patients & Dental Records", sub: "View full patient profiles, dental treatment history, register new patients, and print records." },
    billing: { title: "Billing & Cancellation Fees", sub: "Record patient payments, manage cancellation fees, and issue official receipts." },
    availability: { title: "Doctor Consultation Schedule", sub: "View or configure Dr. Ardeen Oida's consultation days, clinic hours, and unavailable dates." },
    services: { title: "Services & Treatment Pricing", sub: "Update service fees and treatment durations across the clinic catalog." },
    reports: { title: "Clinic Reports", sub: "Generate daily, weekly, and monthly appointment and billing summaries." },
    history: { title: "Activity & Payment History", sub: "Audit trail of clinic bookings, status changes, billing updates, and user management." },
    staff: { title: "User Accounts (Staff & Doctor)", sub: "Add, edit, and deactivate Staff, Doctor, and Admin user accounts." },
    settings: { title: "System Settings", sub: "Configure clinic contact information, cancellation fee policy, OTP gateways, and session security." }
  };

  Object.keys(sections).forEach((key) => {
    if (sections[key]) sections[key].classList.toggle("hidden", key !== sectionName);
    if (buttons[key]) buttons[key].classList.toggle("active", key === sectionName);
  });

  if (headings[sectionName]) {
    document.getElementById("adminSectionHeading").textContent = headings[sectionName].title;
    document.getElementById("adminSectionSubheading").textContent = headings[sectionName].sub;
  }

  if (sectionName === "appointments") renderAdminTable();
  if (sectionName === "records") renderPatientRecordsTable();
  if (sectionName === "billing") renderBillingManagementTable();
  if (sectionName === "availability") renderDoctorAvailabilityPanel();
  if (sectionName === "services") renderAdminServicesPricingTable();
  if (sectionName === "reports") {
    const refInput = document.getElementById("reportReferenceDate");
    if (refInput && !refInput.value) refInput.value = toLocalISODate(new Date());
    renderClinicReport();
  }
  if (sectionName === "history") renderActivityHistory();
  if (sectionName === "staff") renderStaffAccountsTable();
  if (sectionName === "settings") populateSystemSettingsForm();
}

function refreshAdminViews() {
  const appointments = getAppointments();
  const patients = getPatientRecords();

  document.getElementById("statTotal").textContent = appointments.length;
  document.getElementById("statPending").textContent = appointments.filter((a) => a.status === "Pending").length;
  document.getElementById("statConfirmed").textContent = appointments.filter(
    (a) => a.status === "Confirmed" || a.status === "Checked In"
  ).length;
  document.getElementById("statCompleted").textContent = appointments.filter((a) => a.status === "Completed").length;
  document.getElementById("statFollowedUp").textContent = appointments.filter((a) => a.status === "Followed Up").length;
  document.getElementById("statPatients").textContent = patients.length;

  renderAdminTable();
  renderPatientRecordsTable();
  renderBillingManagementTable();
  renderActivityHistory();
  renderStaffAccountsTable();
}

function clearAppointmentDateFilters() {
  document.getElementById("dateFromFilter").value = "";
  document.getElementById("dateToFilter").value = "";
  renderAdminTable();
}

function renderAdminTable() {
  const session = getStaffSession();
  const role = session ? session.role : "Admin";
  const appointments = getAppointments();
  const searchQuery = (document.getElementById("adminSearchInput")?.value || "").toLowerCase();
  const statusFilter = document.getElementById("adminStatusFilter")?.value || "ALL";
  const dateFrom = document.getElementById("dateFromFilter")?.value || "";
  const dateTo = document.getElementById("dateToFilter")?.value || "";

  const filtered = appointments
    .filter((apt) => {
      const matchesStatus = statusFilter === "ALL" || apt.status === statusFilter;
      const matchesFrom = !dateFrom || (apt.dateISO && apt.dateISO >= dateFrom);
      const matchesTo = !dateTo || (apt.dateISO && apt.dateISO <= dateTo);
      const recordTag = apt.recordType || (apt.followUpOf ? "Follow-Up" : "Initial Booking");
      const fullName = formatFullPatientName(apt);
      const haystack = `${fullName} ${apt.phone} ${apt.email} ${apt.service} ${apt.category} ${apt.paymentMethod || ""} ${recordTag} ${apt.followUpOf || ""}`.toLowerCase();
      return matchesStatus && matchesFrom && matchesTo && haystack.includes(searchQuery);
    })
    .sort((a, b) => String(a.dateISO || "").localeCompare(String(b.dateISO || "")));

  const tbody = document.getElementById("appointmentsTableBody");
  if (!tbody) return;

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align:center; padding: 32px; color: var(--text-muted);">
          No appointments found matching your filter.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered
    .map((apt) => {
      const isFollowUp = Boolean(apt.followUpOf) || apt.recordType === "Follow-Up";
      const recordBadgeHtml = isFollowUp
        ? `<span class="badge-mauve" style="margin-top: 6px;">Follow-Up (from ${apt.followUpOf || "Visit"})</span>`
        : `<span class="table-sub-text">Initial Booking</span>`;

      let actionButtons = "";

      if (apt.status === "Cancelled" || apt.status === "Rejected") {
        const feeNote =
          apt.status === "Cancelled"
            ? apt.cancelledBy === "Doctor"
              ? "Cancelled by Doctor (No Fee)"
              : `Cancelled by ${apt.cancelledBy || "Patient"} (Fee: ${apt.cancellationFee})`
            : "Request Rejected";
        actionButtons = `<span class="table-sub-text" style="font-style: italic;">${feeNote}</span>`;
      } else if (role === "Doctor") {
        actionButtons = `
          <button type="button" class="btn btn-outline btn-xs" onclick="openTreatmentRecordModal('${apt.id}')">Diagnosis &amp; Notes</button>
          <button type="button" class="btn btn-outline btn-xs" onclick="openPatientHistoryByEmailOrPhone('${escapeQuotes(apt.email)}', '${escapeQuotes(apt.phone)}')">Dental History</button>
          ${
            apt.status !== "Completed"
              ? `<button type="button" class="btn btn-mauve btn-xs" onclick="updateAppointmentStatus('${apt.id}', 'Completed')">Completed</button>
                 <button type="button" class="btn btn-neutral btn-xs" onclick="doctorCancelAppointment('${apt.id}')">Cancel (No Fee)</button>`
              : `<button type="button" class="btn btn-primary btn-xs" onclick="openFollowUpModal('${apt.id}')">+ Follow-Up</button>`
          }
        `;
      } else if (role === "Staff") {
        actionButtons = `
          ${
            apt.status === "Pending"
              ? `<button type="button" class="btn btn-primary btn-xs" onclick="updateAppointmentStatus('${apt.id}', 'Confirmed')">Confirm</button>
                 <button type="button" class="btn btn-neutral btn-xs" onclick="updateAppointmentStatus('${apt.id}', 'Rejected')">Reject</button>`
              : ""
          }
          ${
            apt.status === "Confirmed" || apt.status === "Followed Up"
              ? `<button type="button" class="btn btn-mauve btn-xs" onclick="updateAppointmentStatus('${apt.id}', 'Checked In')">Check In</button>`
              : ""
          }
          ${
            apt.status !== "Completed"
              ? `<button type="button" class="btn btn-outline btn-xs" onclick="openRescheduleModal('${apt.id}')">Reschedule</button>
                 <button type="button" class="btn btn-neutral btn-xs" onclick="openCancelAppointmentModal('${apt.id}')">Cancel</button>`
              : `<button type="button" class="btn btn-primary btn-xs" onclick="openFollowUpModal('${apt.id}')">+ Follow-Up</button>`
          }
          <button type="button" class="btn btn-outline btn-xs" onclick="notifyPatientAboutAppointment('${apt.id}')">Notify</button>
          <button type="button" class="btn btn-outline btn-xs" onclick="openRecordPaymentModal('${apt.id}')">Payment</button>
          <button type="button" class="btn btn-outline btn-xs" onclick="openReceiptModal('${apt.id}')">Receipt</button>
        `;
      } else {
        actionButtons = `
          ${
            apt.status === "Pending"
              ? `<button type="button" class="btn btn-primary btn-xs" onclick="updateAppointmentStatus('${apt.id}', 'Confirmed')">Confirm</button>
                 <button type="button" class="btn btn-neutral btn-xs" onclick="updateAppointmentStatus('${apt.id}', 'Rejected')">Reject</button>`
              : ""
          }
          ${
            apt.status === "Confirmed" || apt.status === "Followed Up"
              ? `<button type="button" class="btn btn-mauve btn-xs" onclick="updateAppointmentStatus('${apt.id}', 'Checked In')">Check In</button>`
              : ""
          }
          ${
            apt.status !== "Completed"
              ? `<button type="button" class="btn btn-outline btn-xs" onclick="openRescheduleModal('${apt.id}')">Reschedule</button>
                 <button type="button" class="btn btn-mauve btn-xs" onclick="updateAppointmentStatus('${apt.id}', 'Completed')">Completed</button>
                 <button type="button" class="btn btn-neutral btn-xs" onclick="openCancelAppointmentModal('${apt.id}')">Cancel</button>`
              : `<button type="button" class="btn btn-primary btn-xs" onclick="openFollowUpModal('${apt.id}')">+ Follow-Up</button>`
          }
          <button type="button" class="btn btn-outline btn-xs" onclick="openTreatmentRecordModal('${apt.id}')">Treatment Notes</button>
          <button type="button" class="btn btn-outline btn-xs" onclick="openRecordPaymentModal('${apt.id}')">Payment</button>
          <button type="button" class="btn btn-outline btn-xs" onclick="openReceiptModal('${apt.id}')">Receipt</button>
        `;
      }

      return `
        <tr>
          <td>
            <div class="table-primary-text">${apt.schedule}</div>
            <div class="table-sub-text">${apt.id}</div>
            ${recordBadgeHtml}
          </td>
          <td>
            <div class="table-primary-text">${formatFullPatientName(apt)}</div>
            <div class="table-sub-text">${apt.phone} &bull; ${apt.email}</div>
          </td>
          <td>
            <div class="table-primary-text">${apt.service}</div>
            <div class="table-sub-text">${apt.doctorName || DEFAULT_DOCTOR_NAME} &bull; Est. ${apt.duration || "45 mins"}</div>
            <div class="table-sub-text"><strong>${apt.rate}</strong> &bull; ${apt.paymentMethod || "Cash"} (${apt.paymentStatus || "Pending"})</div>
          </td>
          <td>
            <div>${apt.notes || "None"}</div>
            ${apt.diagnosis ? `<div class="table-sub-text"><strong>Diagnosis:</strong> ${apt.diagnosis}</div>` : ""}
          </td>
          <td>
            <span class="status-pill ${formatStatusClass(apt.status)}">${apt.status}</span>
          </td>
          <td>
            <div class="table-actions-cell">${actionButtons}</div>
          </td>
        </tr>
      `;
    })
    .join("");
}

function openPatientHistoryByEmailOrPhone(email, phone) {
  const patients = getPatientRecords();
  const match = patients.find(
    (p) =>
      (email && p.email && p.email.toLowerCase() === email.toLowerCase()) ||
      (phone && p.phone === phone)
  );
  if (match) openPatientHistoryModal(match.key);
}

function updateAppointmentStatus(id, newStatus) {
  const appointments = getAppointments();
  const target = appointments.find((a) => a.id === id);
  if (!target) return;

  target.status = newStatus;
  if (newStatus === "Checked In") {
    target.checkedInAt = new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  }
  saveAppointments(appointments);

  addPatientNotification(
    target.email,
    `Appointment ${newStatus} (${target.id})`,
    `Your appointment for ${target.service} on ${target.schedule} is now marked "${newStatus}".`,
    newStatus === "Rejected" ? "warning" : "info"
  );
  logActivity(
    `Status -> ${newStatus}`,
    `Updated ${target.id} (${target.service}) to ${newStatus}`,
    formatFullPatientName(target),
    target.paymentMethod || "Cash",
    target.rate
  );

  refreshAdminViews();
  populateAvailableTimeSlotsForDate(bookingDateInput.value);
  updateSummaryDisplay();
}

function notifyPatientAboutAppointment(appointmentId) {
  const apt = getAppointments().find((a) => a.id === appointmentId);
  if (!apt) return;

  addPatientNotification(
    apt.email,
    `Schedule Reminder (${apt.id})`,
    `Reminder from AAD Dental Clinic Staff: Your appointment for ${apt.service} with ${apt.doctorName || DEFAULT_DOCTOR_NAME} is scheduled on ${apt.schedule} (Status: ${apt.status}).`,
    "info"
  );
  logActivity(
    "Notified Patient",
    `Sent schedule status notification for ${apt.id} (${apt.status})`,
    formatFullPatientName(apt)
  );
  alert(`Notification sent to ${formatFullPatientName(apt)} (${apt.email}) in their Patient Dashboard inbox.`);
}

function doctorCancelAppointment(appointmentId) {
  const reason = prompt(
    `Cancel appointment ${appointmentId} as ${DEFAULT_DOCTOR_NAME}?\nBecause the Doctor is cancelling, NO cancellation fee (₱0) will apply.\n\nEnter reason (optional):`,
    "Doctor unavailable on scheduled date"
  );
  if (reason === null) return;

  const appointments = getAppointments();
  const target = appointments.find((a) => a.id === appointmentId);
  if (!target) return;

  target.status = "Cancelled";
  target.cancelledBy = "Doctor";
  target.cancellationFee = "₱0";
  target.cancellationFeeStatus = "Waived (Doctor Cancelled)";
  target.cancellationReason = reason.trim() || "Cancelled by Doctor";
  saveAppointments(appointments);

  addPatientNotification(
    target.email,
    `Appointment Cancelled by Doctor (${target.id})`,
    `Your appointment for ${target.service} on ${target.schedule} was cancelled by ${DEFAULT_DOCTOR_NAME} (${target.cancellationReason}). No cancellation fee applies (₱0).`,
    "info"
  );
  logActivity(
    "Doctor Cancelled Appointment",
    `${target.id} cancelled by ${DEFAULT_DOCTOR_NAME}. No cancellation fee (₱0).`,
    formatFullPatientName(target),
    target.paymentMethod,
    "₱0"
  );

  refreshAdminViews();
  populateAvailableTimeSlotsForDate(bookingDateInput.value);
}

function openCancelAppointmentModal(appointmentId) {
  const apt = getAppointments().find((a) => a.id === appointmentId);
  if (!apt) return;
  document.getElementById("cancelTargetAptId").value = apt.id;
  document.getElementById("cancelModalRefBadge").textContent = `CANCEL ${apt.id}`;
  document.getElementById("cancelInitiatedBy").value = "Patient";
  document.getElementById("cancelReasonInput").value = "";
  updateCancelFeePreviewText();
  cancelAppointmentModal.classList.add("active");
}

function closeCancelAppointmentModal() {
  cancelAppointmentModal.classList.remove("active");
}

function updateCancelFeePreviewText() {
  const actor = document.getElementById("cancelInitiatedBy").value;
  const box = document.getElementById("cancelFeeNoticeBox");
  const feeStr = getCancellationFeeFormatted();
  if (actor === "Doctor") {
    box.innerHTML = `<strong>No Cancellation Fee (₱0):</strong> Cancelled by Doctor / Clinic unavailability — no fee will be charged to the patient.`;
  } else {
    box.innerHTML = `<strong>Cancellation Fee Applies (${feeStr}):</strong> Cancelled by Client / Patient request — a ${feeStr} fee will be recorded.`;
  }
}

function handleConfirmStaffCancel(event) {
  event.preventDefault();
  const aptId = document.getElementById("cancelTargetAptId").value;
  const initiatedBy = document.getElementById("cancelInitiatedBy").value;
  const reason = document.getElementById("cancelReasonInput").value.trim();

  const appointments = getAppointments();
  const target = appointments.find((a) => a.id === aptId);
  if (!target) return;

  const isDoctorCancel = initiatedBy === "Doctor";
  const feeApplied = isDoctorCancel ? "₱0" : getCancellationFeeFormatted();

  target.status = "Cancelled";
  target.cancelledBy = initiatedBy;
  target.cancellationFee = feeApplied;
  target.cancellationFeeStatus = isDoctorCancel ? "Waived (Doctor Cancelled)" : "Unpaid";
  target.cancellationReason = reason;
  saveAppointments(appointments);

  addPatientNotification(
    target.email,
    `Appointment Cancelled (${target.id})`,
    isDoctorCancel
      ? `Your appointment (${target.schedule}) was cancelled by ${DEFAULT_DOCTOR_NAME} / clinic (${reason}). No cancellation fee applies (₱0).`
      : `Your appointment (${target.schedule}) was cancelled per client request (${reason}). A cancellation fee of ${feeApplied} applies.`,
    "warning"
  );

  logActivity(
    `Cancelled (${initiatedBy})`,
    `${target.id} cancelled (${reason}). Fee: ${feeApplied}`,
    formatFullPatientName(target),
    target.paymentMethod,
    feeApplied
  );

  closeCancelAppointmentModal();
  refreshAdminViews();
  populateAvailableTimeSlotsForDate(bookingDateInput.value);
}

// =========================================
// RESCHEDULE MODAL
// =========================================
function openRescheduleModal(appointmentId) {
  const apt = getAppointments().find((a) => a.id === appointmentId);
  if (!apt) return;
  document.getElementById("reschedAptId").value = apt.id;
  document.getElementById("reschedRefBadge").textContent = `RESCHEDULE ${apt.id}`;
  document.getElementById("reschedPatientInfo").textContent =
    `${formatFullPatientName(apt)} • Current: ${apt.schedule}`;

  configureAdvanceDateInput(document.getElementById("reschedDate"), apt.dateISO);
  populateRescheduleTimeSlots(apt.id);
  rescheduleModal.classList.add("active");
}

function closeRescheduleModal() {
  rescheduleModal.classList.remove("active");
}

function populateRescheduleTimeSlots(ignoreAptId = null) {
  const aptId = ignoreAptId || document.getElementById("reschedAptId").value;
  const dateEl = document.getElementById("reschedDate");
  const timeSelect = document.getElementById("reschedTime");
  const noteEl = document.getElementById("reschedSlotNote");
  const submitBtn = document.getElementById("reschedSubmitBtn");

  const docCheck = isDateUnavailableForDoctor(dateEl.value);
  if (docCheck.unavailable) {
    timeSelect.innerHTML = `<option value="" disabled selected>Unavailable</option>`;
    submitBtn.disabled = true;
    noteEl.textContent = docCheck.reason;
    return;
  }

  const { availableSlots } = getAvailableSlotsForDate(dateEl.value, aptId);
  if (availableSlots.length === 0) {
    timeSelect.innerHTML = `<option value="" disabled selected>No slots available</option>`;
    submitBtn.disabled = true;
    noteEl.textContent = "All slots on this date are taken.";
  } else {
    timeSelect.innerHTML = availableSlots
      .map((s, idx) => `<option value="${s}" ${idx === 0 ? "selected" : ""}>${s}</option>`)
      .join("");
    submitBtn.disabled = false;
    noteEl.textContent = `${availableSlots.length} available slot(s).`;
  }
}

function handleRescheduleSubmit(event) {
  event.preventDefault();
  const aptId = document.getElementById("reschedAptId").value;
  const newDate = document.getElementById("reschedDate").value;
  const newTime = document.getElementById("reschedTime").value;

  const appointments = getAppointments();
  const target = appointments.find((a) => a.id === aptId);
  if (!target) return;

  const oldSchedule = target.schedule;
  target.dateISO = newDate;
  target.timeSlot = newTime;
  target.schedule = `${formatReadableDate(newDate)}, ${newTime}`;
  saveAppointments(appointments);

  addPatientNotification(
    target.email,
    `Appointment Rescheduled (${target.id})`,
    `Your appointment for ${target.service} has been moved from ${oldSchedule} to ${target.schedule}.`,
    "info"
  );
  logActivity(
    "Rescheduled Appointment",
    `${target.id} moved from ${oldSchedule} to ${target.schedule}`,
    formatFullPatientName(target)
  );

  closeRescheduleModal();
  refreshAdminViews();
  populateAvailableTimeSlotsForDate(bookingDateInput.value);
}

// =========================================
// DOCTOR TREATMENT & DIAGNOSIS NOTES MODAL
// =========================================
function openTreatmentRecordModal(appointmentId) {
  const apt = getAppointments().find((a) => a.id === appointmentId);
  if (!apt) return;

  document.getElementById("treatAptId").value = apt.id;
  document.getElementById("treatModalRefBadge").textContent = `TREATMENT RECORD • ${apt.id}`;
  document.getElementById("treatPatientBanner").textContent =
    `${formatFullPatientName(apt)} • ${apt.service} • ${apt.schedule}`;
  document.getElementById("treatToothArea").value = apt.toothArea || "";
  document.getElementById("treatDiagnosis").value = apt.diagnosis || "";
  document.getElementById("treatNotes").value = apt.treatmentNotes || "";
  document.getElementById("treatUpdateStatus").value = "KEEP";
  treatmentRecordModal.classList.add("active");
}

function closeTreatmentRecordModal() {
  treatmentRecordModal.classList.remove("active");
}

function handleSaveTreatmentRecord(event) {
  event.preventDefault();
  const aptId = document.getElementById("treatAptId").value;
  const toothArea = document.getElementById("treatToothArea").value.trim();
  const diagnosis = document.getElementById("treatDiagnosis").value.trim();
  const treatmentNotes = document.getElementById("treatNotes").value.trim();
  const statusChoice = document.getElementById("treatUpdateStatus").value;

  const appointments = getAppointments();
  const target = appointments.find((a) => a.id === aptId);
  if (!target) return;

  target.toothArea = toothArea;
  target.diagnosis = diagnosis;
  target.treatmentNotes = treatmentNotes;
  if (statusChoice === "Completed") {
    target.status = "Completed";
  }
  saveAppointments(appointments);

  addPatientNotification(
    target.email,
    `Dental Record Updated (${target.id})`,
    `${DEFAULT_DOCTOR_NAME} updated your diagnosis and treatment notes for ${target.service}. View details under My Dental Records.`,
    "info"
  );
  logActivity(
    "Updated Treatment Record",
    `${target.id} diagnosis & notes updated${statusChoice === "Completed" ? " and marked Completed" : ""}`,
    formatFullPatientName(target)
  );

  closeTreatmentRecordModal();
  refreshAdminViews();
}

// =========================================
// BILLING MANAGEMENT & RECORD PAYMENT
// =========================================
function renderBillingManagementTable() {
  const tbody = document.getElementById("billingManagementTableBody");
  if (!tbody) return;

  const appointments = getAppointments();
  const q = (document.getElementById("billingSearchInput")?.value || "").toLowerCase();
  const filter = document.getElementById("billingFilterSelect")?.value || "ALL";

  let collected = 0;
  let pending = 0;
  let cancelFeeTotal = 0;

  appointments.forEach((a) => {
    if (a.status === "Cancelled") {
      if (a.cancelledBy === "Patient") {
        const feeVal = parsePesoAmount(a.cancellationFee);
        if (a.cancellationFeeStatus === "Paid") {
          collected += feeVal;
        } else if (a.cancellationFeeStatus === "Unpaid") {
          cancelFeeTotal += feeVal;
        }
      }
    } else if (a.status !== "Rejected") {
      if (a.paymentStatus === "Paid") {
        collected += parsePesoAmount(a.amountPaid || a.rate);
      } else {
        pending += parsePesoAmount(a.rate);
      }
    }
  });

  document.getElementById("billCollectedTotal").textContent = formatPeso(collected);
  document.getElementById("billPendingTotal").textContent = formatPeso(pending);
  document.getElementById("billCancelFeeTotal").textContent = formatPeso(cancelFeeTotal);

  const filtered = appointments.filter((a) => {
    const matchesFilter =
      filter === "ALL" ||
      (filter === "Paid" && (a.paymentStatus === "Paid" || a.cancellationFeeStatus === "Paid")) ||
      (filter === "Pending" && a.status !== "Cancelled" && a.status !== "Rejected" && a.paymentStatus !== "Paid") ||
      (filter === "CancelFeeUnpaid" && a.status === "Cancelled" && a.cancelledBy === "Patient" && a.cancellationFeeStatus === "Unpaid");

    const receiptNo = a.receiptNo || `RCP-${a.id.replace("APT-", "")}`;
    const hay = `${receiptNo} ${a.id} ${formatFullPatientName(a)} ${a.service} ${a.paymentMethod || ""}`.toLowerCase();
    return matchesFilter && hay.includes(q);
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:28px; color: var(--text-muted);">No matching transactions.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered
    .map((a) => {
      const receiptNo = a.receiptNo || `RCP-${a.id.replace("APT-", "")}`;
      const cancelCol =
        a.status === "Cancelled"
          ? a.cancelledBy === "Doctor"
            ? `<span class="table-sub-text">₱0 (Doctor Cancelled)</span>`
            : `<span class="badge-mauve">${a.cancellationFee} (${a.cancellationFeeStatus})</span>`
          : `<span class="table-sub-text">None</span>`;

      return `
        <tr>
          <td>
            <div class="table-primary-text">${receiptNo}</div>
            <div class="table-sub-text">${a.id}</div>
          </td>
          <td>
            <div class="table-primary-text">${formatFullPatientName(a)}</div>
            <div class="table-sub-text">${a.phone}</div>
          </td>
          <td>
            <div class="table-primary-text">${a.service}</div>
            <div class="table-sub-text">${a.schedule}</div>
          </td>
          <td>
            <div class="table-primary-text">${a.rate} &bull; ${a.paymentMethod || "Cash"}</div>
            <span class="status-pill ${a.paymentStatus === "Paid" ? "status-Completed" : "status-Pending"}">${a.paymentStatus || "Pending"}</span>
          </td>
          <td>${cancelCol}</td>
          <td>
            <div class="table-actions-cell">
              <button type="button" class="btn btn-primary btn-xs" onclick="openRecordPaymentModal('${a.id}')">Record Payment</button>
              <button type="button" class="btn btn-outline btn-xs" onclick="openReceiptModal('${a.id}')">Receipt</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");
}

function openRecordPaymentModal(appointmentId) {
  const apt = getAppointments().find((a) => a.id === appointmentId);
  if (!apt) return;

  document.getElementById("payAptId").value = apt.id;
  document.getElementById("payModalRefBadge").textContent = `BILLING • ${apt.id}`;
  document.getElementById("payModalPatientInfo").textContent =
    `${formatFullPatientName(apt)} • ${apt.service} (${apt.rate})`;
  document.getElementById("payMethodSelect").value = apt.paymentMethod || "Cash";
  document.getElementById("payAmountInput").value = parsePesoAmount(apt.amountPaid) || parsePesoAmount(apt.rate);
  document.getElementById("payStatusSelect").value = apt.paymentStatus || "Paid";

  const feeWrap = document.getElementById("payCancelFeeWrap");
  if (apt.status === "Cancelled" && apt.cancelledBy === "Patient") {
    feeWrap.classList.remove("hidden");
    document.getElementById("payCancelFeeStatusSelect").value = apt.cancellationFeeStatus || "Unpaid";
    document.getElementById("payAmountInput").value = parsePesoAmount(apt.cancellationFee);
  } else {
    feeWrap.classList.add("hidden");
  }

  recordPaymentModal.classList.add("active");
}

function closeRecordPaymentModal() {
  recordPaymentModal.classList.remove("active");
}

function handleRecordPaymentSubmit(event) {
  event.preventDefault();
  const aptId = document.getElementById("payAptId").value;
  const method = document.getElementById("payMethodSelect").value;
  const amount = Number(document.getElementById("payAmountInput").value) || 0;
  const payStatus = document.getElementById("payStatusSelect").value;
  const cancelFeeStatus = document.getElementById("payCancelFeeStatusSelect").value;

  const appointments = getAppointments();
  const target = appointments.find((a) => a.id === aptId);
  if (!target) return;

  target.paymentMethod = method;
  target.amountPaid = formatPeso(amount);
  target.paymentStatus = payStatus;
  if (target.status === "Cancelled" && target.cancelledBy === "Patient") {
    target.cancellationFeeStatus = cancelFeeStatus;
  }
  saveAppointments(appointments);

  addPatientNotification(
    target.email,
    `Payment Recorded (${target.receiptNo || target.id})`,
    `Payment of ${formatPeso(amount)} via ${method} has been recorded (${payStatus}).`,
    "info"
  );
  logActivity(
    "Recorded Payment",
    `${target.id} payment ${payStatus}: ${formatPeso(amount)} via ${method}`,
    formatFullPatientName(target),
    method,
    formatPeso(amount)
  );

  closeRecordPaymentModal();
  refreshAdminViews();
  openReceiptModal(target.id);
}

// =========================================
// PATIENT RECORDS, REGISTER NEW PATIENT & EDIT PATIENT INFO
// =========================================
function clearRecordMonthFilters() {
  document.getElementById("recordMonthFrom").value = "";
  document.getElementById("recordMonthTo").value = "";
  renderPatientRecordsTable();
}

function isDateWithinMonthRange(dateISO, monthFrom, monthTo) {
  if (!monthFrom && !monthTo) return true;
  if (!dateISO || dateISO.length < 7) return false;
  const ym = dateISO.slice(0, 7);
  if (monthFrom && ym < monthFrom) return false;
  if (monthTo && ym > monthTo) return false;
  return true;
}

function renderPatientRecordsTable() {
  const session = getStaffSession();
  const isDoctor = session && session.role === "Doctor";
  const patients = getPatientRecords();
  const query = (document.getElementById("patientRecordSearchInput")?.value || "").toLowerCase();
  const monthFrom = document.getElementById("recordMonthFrom")?.value || "";
  const monthTo = document.getElementById("recordMonthTo")?.value || "";

  const filtered = patients
    .map((p) => {
      const matchingVisits = p.visits.filter((v) => isDateWithinMonthRange(v.dateISO, monthFrom, monthTo));
      return { ...p, matchingVisits };
    })
    .filter((p) => {
      if ((monthFrom || monthTo) && p.matchingVisits.length === 0) return false;
      const visitsToSearch = monthFrom || monthTo ? p.matchingVisits : p.visits;
      const visitsText = visitsToSearch.map((v) => `${v.service} ${v.category} ${v.schedule} ${v.paymentMethod || ""}`).join(" ");
      const fullName = formatFullPatientName(p);
      const displayAge = p.age || calculateAgeFromBirthdate(p.birthdate) || "—";
      const haystack = `${p.patientId} ${fullName} ${p.birthdate || ""} ${displayAge} ${p.sex || ""} ${p.religion || ""} ${p.homeAddress || ""} ${p.occupation || ""} ${p.guardian || ""} ${p.phone || ""} ${p.email || ""} ${visitsText}`.toLowerCase();
      return haystack.includes(query);
    });

  const tbody = document.getElementById("patientRecordsTableBody");
  if (!tbody) return;

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align:center; padding: 32px; color: var(--text-muted);">
          No patient account records found for the selected search or month range.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered
    .map((p) => {
      const activeVisits = monthFrom || monthTo ? p.matchingVisits : p.visits;
      const displayAge = p.age || calculateAgeFromBirthdate(p.birthdate) || "—";

      return `
        <tr>
          <td>
            <span class="badge-mauve">${p.patientId}</span>
            <div class="table-sub-text">${p.emailVerified ? "Verified" : "Registered"}</div>
          </td>
          <td>
            <div class="table-primary-text">${formatFullPatientName(p)}</div>
            <div class="table-sub-text">Birthdate: ${p.birthdate || "—"} &bull; Age: ${displayAge} &bull; Sex: ${p.sex || "—"}</div>
          </td>
          <td>
            <div class="table-primary-text">${p.phone || "—"} &bull; ${p.email || "—"}</div>
            <div class="table-sub-text">Address: ${p.homeAddress || "—"}</div>
          </td>
          <td>
            <div class="table-sub-text"><strong>Religion:</strong> ${p.religion || "—"}</div>
            <div class="table-sub-text"><strong>Occupation:</strong> ${p.occupation || "—"}</div>
            <div class="table-sub-text"><strong>Guardian:</strong> ${p.guardian || "—"}</div>
          </td>
          <td><strong>${activeVisits.length}</strong> ${activeVisits.length === 1 ? "Visit" : "Visits"}</td>
          <td>
            <div class="table-actions-cell">
              <button type="button" class="btn btn-outline btn-xs" onclick="openPatientHistoryModal('${escapeQuotes(p.key)}')">
                Dental History (${p.visits.length})
              </button>
              ${
                !isDoctor
                  ? `<button type="button" class="btn btn-neutral btn-xs" onclick="openStaffEditPatientModal('${escapeQuotes(p.key)}')">Edit Info</button>`
                  : ""
              }
              <button type="button" class="btn btn-primary btn-xs" onclick="openPatientHistoryModal('${escapeQuotes(p.key)}', true)">
                Print
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");
}

function openStaffRegisterPatientModal() {
  document.getElementById("staffPatEditKey").value = "";
  document.getElementById("staffPatientForm").reset();
  document.getElementById("staffPatModalBadge").textContent = "NEW PATIENT";
  document.getElementById("staffPatModalTitle").textContent = "Register New Patient";
  document.getElementById("spFormErrorMsg").classList.add("hidden");
  staffPatientModal.classList.add("active");
}

function openStaffEditPatientModal(patientKey) {
  const p = getPatientRecords().find((rec) => rec.key === patientKey);
  if (!p) return;
  document.getElementById("staffPatEditKey").value = p.key;
  document.getElementById("staffPatModalBadge").textContent = `EDIT ${p.patientId}`;
  document.getElementById("staffPatModalTitle").textContent = "Edit Patient Information";
  document.getElementById("spLastName").value = p.lastName || "";
  document.getElementById("spFirstName").value = p.firstName || "";
  document.getElementById("spMiddleName").value = p.middleName || "";
  document.getElementById("spBirthdate").value = p.birthdate && p.birthdate !== "—" ? p.birthdate : "";
  document.getElementById("spAge").value = p.age && p.age !== "—" ? p.age : "";
  document.getElementById("spSex").value = p.sex === "Male" ? "Male" : "Female";
  document.getElementById("spReligion").value = p.religion || "";
  document.getElementById("spAddress").value = p.homeAddress || "";
  document.getElementById("spOccupation").value = p.occupation || "";
  document.getElementById("spGuardian").value = p.guardian || "";
  document.getElementById("spPhone").value = p.phone || "";
  document.getElementById("spEmail").value = p.email || "";
  document.getElementById("spFormErrorMsg").classList.add("hidden");
  staffPatientModal.classList.add("active");
}

function closeStaffPatientModal() {
  staffPatientModal.classList.remove("active");
}

function handleSaveStaffPatient(event) {
  event.preventDefault();
  const editKey = document.getElementById("staffPatEditKey").value;
  const phoneEl = document.getElementById("spPhone");
  sanitizePhoneInput(phoneEl);
  const phone = phoneEl.value.trim();
  const email = document.getElementById("spEmail").value.trim().toLowerCase();
  const errEl = document.getElementById("spFormErrorMsg");

  if (!isValidElevenDigitPhone(phone)) {
    errEl.textContent = "Cellphone number must be exactly 11 digits.";
    errEl.classList.remove("hidden");
    return;
  }

  if (!isValidGmailAddress(email)) {
    errEl.textContent = "Please enter a complete and valid Gmail address (e.g., name@gmail.com).";
    errEl.classList.remove("hidden");
    return;
  }

  const profileData = {
    lastName: document.getElementById("spLastName").value.trim(),
    firstName: document.getElementById("spFirstName").value.trim(),
    middleName: document.getElementById("spMiddleName").value.trim(),
    birthdate: document.getElementById("spBirthdate").value,
    age: document.getElementById("spAge").value.trim(),
    sex: document.getElementById("spSex").value,
    religion: document.getElementById("spReligion").value.trim(),
    homeAddress: document.getElementById("spAddress").value.trim(),
    occupation: document.getElementById("spOccupation").value.trim(),
    guardian: document.getElementById("spGuardian").value.trim(),
    phone,
    email,
    emailVerified: true,
    phoneVerified: true
  };

  const patients = getPatientRecords();
  if (editKey) {
    const idx = patients.findIndex((p) => p.key === editKey);
    if (idx >= 0) {
      patients[idx] = { ...patients[idx], ...profileData };
      localStorage.setItem(STORAGE_PATIENTS_KEY, JSON.stringify(patients));
      logActivity("Updated Patient Info", `Updated details for ${formatFullPatientName(profileData)}`, formatFullPatientName(profileData));
    }
  } else {
    ensurePatientAccountInRecords(profileData);
    const users = getPatientUsers();
    if (!users.some((u) => u.email.toLowerCase() === email)) {
      users.push({ ...profileData, password: "aad2026", role: "Patient", emailReminders: true, smsReminders: true });
      savePatientUsers(users);
    }
    logActivity("Registered New Patient", `Registered ${formatFullPatientName(profileData)} (${email})`, formatFullPatientName(profileData));
  }

  closeStaffPatientModal();
  refreshAdminViews();
}

// =========================================
// DOCTOR AVAILABILITY PANEL
// =========================================
function renderDoctorAvailabilityPanel() {
  const avail = getDoctorAvailability();
  const checkboxes = document.querySelectorAll('input[name="docDay"]');
  checkboxes.forEach((cb) => {
    cb.checked = avail.availableDays.includes(Number(cb.value));
  });

  const startSel = document.getElementById("docStartHour");
  const endSel = document.getElementById("docEndHour");
  const hourOpts = [];
  for (let m = 7 * 60; m <= 20 * 60; m += 30) {
    hourOpts.push(`<option value="${m}">${formatMinutesToSlotLabel(m)}</option>`);
  }
  startSel.innerHTML = hourOpts.join("");
  endSel.innerHTML = hourOpts.join("");
  startSel.value = String(avail.startTimeMinutes);
  endSel.value = String(avail.endTimeMinutes);

  const blockedListEl = document.getElementById("docBlockedDatesList");
  const blocked = avail.blockedDates || [];
  if (blocked.length === 0) {
    blockedListEl.innerHTML = `<p class="table-sub-text">No unavailable/blocked dates set.</p>`;
  } else {
    const session = getStaffSession();
    const canEdit = !session || session.role !== "Staff";
    blockedListEl.innerHTML = blocked
      .map(
        (b, idx) => `
        <div class="activity-feed-item">
          <div class="visit-record-top" style="margin-bottom: 0;">
            <div>
              <strong>${formatReadableDate(b.dateISO)}</strong>
              <div class="table-sub-text">${b.reason || "Doctor Unavailable"}</div>
            </div>
            ${
              canEdit
                ? `<button type="button" class="btn btn-neutral btn-xs" onclick="removeBlockedDate(${idx})">Remove</button>`
                : ""
            }
          </div>
        </div>
      `
      )
      .join("");
  }
}

function handleSaveDoctorAvailability(event) {
  event.preventDefault();
  const selectedDays = Array.from(document.querySelectorAll('input[name="docDay"]:checked')).map((cb) => Number(cb.value));
  const startMins = Number(document.getElementById("docStartHour").value);
  const endMins = Number(document.getElementById("docEndHour").value);
  const msgEl = document.getElementById("docAvailabilitySavedMsg");

  if (selectedDays.length === 0) {
    msgEl.textContent = "Please select at least one available consultation day.";
    return;
  }
  if (endMins <= startMins) {
    msgEl.textContent = "End time must be after start time.";
    return;
  }

  const avail = getDoctorAvailability();
  avail.availableDays = selectedDays;
  avail.startTimeMinutes = startMins;
  avail.endTimeMinutes = endMins;
  saveDoctorAvailability(avail);

  logActivity("Updated Doctor Availability", `${DEFAULT_DOCTOR_NAME} hours updated to ${formatMinutesToSlotLabel(startMins)} – ${formatMinutesToSlotLabel(endMins)}`, DEFAULT_DOCTOR_NAME);
  msgEl.textContent = "Consultation schedule saved and applied to booking slots.";
  populateAvailableTimeSlotsForDate(bookingDateInput.value);
}

function handleAddBlockedDate(event) {
  event.preventDefault();
  const dateISO = document.getElementById("docBlockedDateInput").value;
  const reason = document.getElementById("docBlockedReasonInput").value.trim() || "Doctor Unavailable";
  if (!dateISO) return;

  const avail = getDoctorAvailability();
  if (!avail.blockedDates.some((b) => b.dateISO === dateISO)) {
    avail.blockedDates.push({ dateISO, reason });
    avail.blockedDates.sort((a, b) => a.dateISO.localeCompare(b.dateISO));
    saveDoctorAvailability(avail);
    logActivity("Blocked Consultation Date", `${DEFAULT_DOCTOR_NAME} marked ${dateISO} unavailable (${reason})`, DEFAULT_DOCTOR_NAME);
  }
  event.target.reset();
  renderDoctorAvailabilityPanel();
  populateAvailableTimeSlotsForDate(bookingDateInput.value);
}

function removeBlockedDate(idx) {
  const avail = getDoctorAvailability();
  avail.blockedDates.splice(idx, 1);
  saveDoctorAvailability(avail);
  renderDoctorAvailabilityPanel();
  populateAvailableTimeSlotsForDate(bookingDateInput.value);
}

// =========================================
// ADMIN: SERVICES & TREATMENT PRICING MANAGEMENT
// =========================================
function renderAdminServicesPricingTable() {
  const tbody = document.getElementById("adminServicesPricingBody");
  if (!tbody) return;
  const catalog = getServicesCatalog();
  const rows = [];

  catalog.forEach((cat) => {
    if (cat.directBooking) {
      rows.push({
        catId: cat.id,
        catTitle: cat.title,
        itemIdx: -1,
        varIdx: -1,
        name: cat.title,
        duration: cat.duration,
        price: cat.priceLabel
      });
    } else if (cat.items) {
      cat.items.forEach((item, iIdx) => {
        if (item.variants && item.variants.length > 0) {
          item.variants.forEach((v, vIdx) => {
            rows.push({
              catId: cat.id,
              catTitle: cat.title,
              itemIdx: iIdx,
              varIdx: vIdx,
              name: `${item.name} — ${v.label}`,
              duration: v.duration || item.duration || cat.duration,
              price: v.price
            });
          });
        } else {
          rows.push({
            catId: cat.id,
            catTitle: cat.title,
            itemIdx: iIdx,
            varIdx: -1,
            name: item.name,
            duration: item.duration || cat.duration,
            price: item.price
          });
        }
      });
    }
  });

  tbody.innerHTML = rows
    .map(
      (r) => `
      <tr>
        <td><span class="badge-mauve">${r.catTitle}</span></td>
        <td><div class="table-primary-text">${r.name}</div></td>
        <td>${r.duration}</td>
        <td><strong>${r.price}</strong></td>
        <td>
          <button type="button" class="btn btn-outline btn-xs" onclick="openEditServiceModal('${r.catId}', ${r.itemIdx}, ${r.varIdx})">
            Edit Price
          </button>
        </td>
      </tr>
    `
    )
    .join("");
}

function openEditServiceModal(catId, itemIdx, varIdx) {
  const catalog = getServicesCatalog();
  const cat = catalog.find((c) => c.id === catId);
  if (!cat) return;

  let name = cat.title;
  let price = cat.priceLabel || "";
  let duration = cat.duration || "";

  if (itemIdx >= 0 && cat.items[itemIdx]) {
    const item = cat.items[itemIdx];
    if (varIdx >= 0 && item.variants[varIdx]) {
      name = `${item.name} — ${item.variants[varIdx].label}`;
      price = item.variants[varIdx].price;
      duration = item.variants[varIdx].duration || item.duration || cat.duration;
    } else {
      name = item.name;
      price = item.price;
      duration = item.duration || cat.duration;
    }
  }

  document.getElementById("editSvcCatId").value = catId;
  document.getElementById("editSvcItemIdx").value = itemIdx;
  document.getElementById("editSvcVarIdx").value = varIdx;
  document.getElementById("editSvcNameDisplay").value = name;
  document.getElementById("editSvcPriceInput").value = price;
  document.getElementById("editSvcDurationInput").value = duration;
  editServicePriceModal.classList.add("active");
}

function closeEditServiceModal() {
  editServicePriceModal.classList.remove("active");
}

function handleSaveServicePrice(event) {
  event.preventDefault();
  const catId = document.getElementById("editSvcCatId").value;
  const itemIdx = Number(document.getElementById("editSvcItemIdx").value);
  const varIdx = Number(document.getElementById("editSvcVarIdx").value);
  const newPrice = document.getElementById("editSvcPriceInput").value.trim();
  const newDuration = document.getElementById("editSvcDurationInput").value.trim();

  const catalog = getServicesCatalog();
  const cat = catalog.find((c) => c.id === catId);
  if (!cat) return;

  if (itemIdx < 0) {
    cat.priceLabel = newPrice;
    cat.meta = newPrice.replace("₱", "") + " PHP";
    cat.duration = newDuration;
  } else if (varIdx >= 0) {
    cat.items[itemIdx].variants[varIdx].price = newPrice;
    cat.items[itemIdx].variants[varIdx].duration = newDuration;
  } else {
    cat.items[itemIdx].price = newPrice;
    cat.items[itemIdx].duration = newDuration;
  }

  saveServicesCatalog(catalog);
  logActivity("Updated Service Price", `Updated ${document.getElementById("editSvcNameDisplay").value} to ${newPrice} (${newDuration})`, "Services Catalog");
  closeEditServiceModal();
  renderAdminServicesPricingTable();
  renderServices();
}

function resetServicesToDefault() {
  if (!confirm("Restore all dental service prices and durations to defaults?")) return;
  saveServicesCatalog(JSON.parse(JSON.stringify(DEFAULT_DENTAL_SERVICES)));
  renderAdminServicesPricingTable();
  renderServices();
}

// =========================================
// ADMIN: DAILY, WEEKLY, MONTHLY REPORTS
// =========================================
function getReportDateBounds(periodType, refDateISO) {
  const ref = refDateISO ? new Date(refDateISO + "T00:00:00") : new Date();
  let start = new Date(ref);
  let end = new Date(ref);
  let label = "";

  if (periodType === "daily") {
    label = `Daily Report — ${formatReadableDate(toLocalISODate(ref))}`;
  } else if (periodType === "weekly") {
    const day = ref.getDay();
    start.setDate(ref.getDate() - day);
    end = new Date(start);
    end.setDate(start.getDate() + 6);
    label = `Weekly Report — ${formatReadableDate(toLocalISODate(start))} to ${formatReadableDate(toLocalISODate(end))}`;
  } else {
    start = new Date(ref.getFullYear(), ref.getMonth(), 1);
    end = new Date(ref.getFullYear(), ref.getMonth() + 1, 0);
    label = `Monthly Report — ${ref.toLocaleDateString("en-US", { month: "long", year: "numeric" })}`;
  }

  return {
    startISO: toLocalISODate(start),
    endISO: toLocalISODate(end),
    label
  };
}

function renderClinicReport() {
  const container = document.getElementById("clinicReportOutput");
  if (!container) return;

  const periodType = document.getElementById("reportPeriodType").value;
  const refDateISO = document.getElementById("reportReferenceDate").value || toLocalISODate(new Date());
  const { startISO, endISO, label } = getReportDateBounds(periodType, refDateISO);

  const matching = getAppointments().filter((a) => a.dateISO && a.dateISO >= startISO && a.dateISO <= endISO);

  let collectedRevenue = 0;
  let cancelFeesCollected = 0;
  let cancelFeesUnpaid = 0;
  let doctorCancelledCount = 0;
  let clientCancelledCount = 0;

  matching.forEach((a) => {
    if (a.status === "Cancelled") {
      if (a.cancelledBy === "Doctor") {
        doctorCancelledCount += 1;
      } else {
        clientCancelledCount += 1;
        const feeVal = parsePesoAmount(a.cancellationFee);
        if (a.cancellationFeeStatus === "Paid") cancelFeesCollected += feeVal;
        else if (a.cancellationFeeStatus === "Unpaid") cancelFeesUnpaid += feeVal;
      }
    } else if (a.status !== "Rejected" && a.paymentStatus === "Paid") {
      collectedRevenue += parsePesoAmount(a.amountPaid || a.rate);
    }
  });

  const rowsHtml = matching.length
    ? matching
        .map(
          (a) => `
        <tr>
          <td>${a.schedule}</td>
          <td>${a.id}</td>
          <td>${formatFullPatientName(a)}</td>
          <td>${a.service}</td>
          <td>${a.status}</td>
          <td>${a.paymentMethod || "Cash"} (${a.paymentStatus || "Pending"})</td>
          <td>${a.status === "Cancelled" ? `${a.cancellationFee} (${a.cancelledBy || "Client"})` : a.rate}</td>
        </tr>
      `
        )
        .join("")
    : `<tr><td colspan="7" style="text-align:center; padding: 24px; color: var(--text-muted);">No appointments found for this reporting period.</td></tr>`;

  container.innerHTML = `
    <div class="info-card" style="margin-bottom: 18px;">
      <h3 class="history-section-title">${label}</h3>
      <div class="admin-stats-grid" style="margin-bottom: 0;">
        <div class="stat-card">
          <span class="stat-label">Total Appointments</span>
          <strong class="stat-value">${matching.length}</strong>
        </div>
        <div class="stat-card">
          <span class="stat-label">Completed</span>
          <strong class="stat-value stat-green">${matching.filter((a) => a.status === "Completed").length}</strong>
        </div>
        <div class="stat-card">
          <span class="stat-label">Client Cancels / Doctor Cancels</span>
          <strong class="stat-value stat-mauve">${clientCancelledCount} / ${doctorCancelledCount}</strong>
        </div>
        <div class="stat-card">
          <span class="stat-label">Treatment Payments Collected</span>
          <strong class="stat-value stat-blue">${formatPeso(collectedRevenue)}</strong>
        </div>
        <div class="stat-card">
          <span class="stat-label">Cancel Fees (Paid / Unpaid)</span>
          <strong class="stat-value">${formatPeso(cancelFeesCollected)} / ${formatPeso(cancelFeesUnpaid)}</strong>
        </div>
      </div>
    </div>
    <div class="table-wrapper">
      <table class="appointments-table">
        <thead>
          <tr>
            <th>Schedule</th>
            <th>Ref</th>
            <th>Patient</th>
            <th>Service</th>
            <th>Status</th>
            <th>Payment</th>
            <th>Amount / Cancel Fee</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
  `;
}

function printClinicReport() {
  const reportEl = document.getElementById("clinicReportOutput");
  if (!reportEl) return;
  const win = window.open("", "_blank", "width=950,height=700");
  win.document.write(`
    <html>
      <head>
        <title>AAD Dental Clinic — Report</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; color: #1E293B; }
          h1, h3 { color: #1B66B1; }
          table { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 12px; }
          th, td { border: 1px solid #CBD5E1; padding: 8px; text-align: left; }
          th { background: #F1F5F9; }
          .admin-stats-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 16px; }
          .stat-card { border: 1px solid #CBD5E1; padding: 10px; border-radius: 6px; }
          .stat-label { display: block; font-size: 11px; color: #64748B; }
        </style>
      </head>
      <body>
        <h1>AAD Dental Clinic — Management Report</h1>
        ${reportEl.innerHTML}
      </body>
    </html>
  `);
  win.document.close();
  win.focus();
  win.print();
}

// =========================================
// ADMIN: SYSTEM SETTINGS
// =========================================
function populateSystemSettingsForm() {
  const s = getSystemSettings();
  document.getElementById("sysClinicName").value = s.clinicName;
  document.getElementById("sysClinicPhone").value = s.clinicPhone;
  document.getElementById("sysClinicEmail").value = s.clinicEmail;
  document.getElementById("sysCancelFee").value = s.cancellationFeeAmount;
  document.getElementById("sysAdvanceDays").value = s.advanceBookingDays;
  document.getElementById("sysSessionTimeout").value = s.inactivityMinutes;
  document.getElementById("sysEmailJsServiceId").value = s.emailJsServiceId || "";
  document.getElementById("sysEmailJsTemplateId").value = s.emailJsTemplateId || "";
  document.getElementById("sysEmailJsPublicKey").value = s.emailJsPublicKey || "";
  document.getElementById("sysSmsWebhookUrl").value = s.smsWebhookUrl || "";
}

function handleSaveSystemSettings(event) {
  event.preventDefault();
  const updated = {
    clinicName: document.getElementById("sysClinicName").value.trim(),
    clinicPhone: document.getElementById("sysClinicPhone").value.trim(),
    clinicEmail: document.getElementById("sysClinicEmail").value.trim(),
    cancellationFeeAmount: Math.max(0, Number(document.getElementById("sysCancelFee").value) || 0),
    advanceBookingDays: Math.max(1, Number(document.getElementById("sysAdvanceDays").value) || 1),
    inactivityMinutes: Math.max(1, Number(document.getElementById("sysSessionTimeout").value) || 2),
    emailJsServiceId: document.getElementById("sysEmailJsServiceId").value.trim(),
    emailJsTemplateId: document.getElementById("sysEmailJsTemplateId").value.trim(),
    emailJsPublicKey: document.getElementById("sysEmailJsPublicKey").value.trim(),
    smsWebhookUrl: document.getElementById("sysSmsWebhookUrl").value.trim()
  };
  saveSystemSettings(updated);
  document.getElementById("adminPolicyCancelFee").textContent = getCancellationFeeFormatted();
  document.getElementById("sysSettingsSavedMsg").textContent = "System settings and OTP gateway configuration saved.";
  logActivity("Updated System Settings", `Cancellation fee set to ${getCancellationFeeFormatted()}, advance booking ${updated.advanceBookingDays} day(s)`, "System Settings");
}

// =========================================
// ACTIVITY HISTORY & PATIENT HISTORY MODAL
// =========================================
function renderActivityHistory() {
  const logs = getActivityHistory();
  const q = (document.getElementById("activitySearchInput")?.value || "").toLowerCase();
  const fromDate = document.getElementById("historyDateFrom")?.value || "";
  const toDate = document.getElementById("historyDateTo")?.value || "";
  const listEl = document.getElementById("activityHistoryList");
  if (!listEl) return;

  const filtered = logs.filter((item) => {
    const matchesFrom = !fromDate || (item.dateISO && item.dateISO >= fromDate);
    const matchesTo = !toDate || (item.dateISO && item.dateISO <= toDate);
    const hay = `${item.action} ${item.details} ${item.patientName} ${item.actor || ""} ${item.paymentMethod || ""} ${item.amount || ""}`.toLowerCase();
    return matchesFrom && matchesTo && hay.includes(q);
  });

  if (filtered.length === 0) {
    listEl.innerHTML = `<p class="table-sub-text" style="padding: 20px;">No activity history found for the selected filter.</p>`;
    return;
  }

  listEl.innerHTML = filtered
    .map(
      (item) => `
      <div class="activity-feed-item">
        <div class="visit-record-top">
          <div>
            <span class="badge-mauve">${item.action}</span>
            <strong style="margin-left: 8px;">${item.patientName}</strong>
            <div class="visit-record-notes" style="margin-top: 8px;">${item.details}</div>
          </div>
          <div class="table-sub-text" style="text-align: right;">
            <div>${item.timestamp}</div>
            ${item.actor ? `<div>By: ${item.actor}</div>` : ""}
            ${item.paymentMethod ? `<div><strong>${item.paymentMethod}</strong>${item.amount ? ` • ${item.amount}` : ""}</div>` : ""}
          </div>
        </div>
      </div>
    `
    )
    .join("");
}

function openPatientHistoryModal(patientKey, autoPrint = false) {
  const patients = getPatientRecords();
  const patient = patients.find((p) => p.key === patientKey);
  if (!patient) return;

  currentHistoryPatientKey = patientKey;
  const displayAge = patient.age || calculateAgeFromBirthdate(patient.birthdate) || "—";

  document.getElementById("historyPatientIdBadge").textContent = patient.patientId;
  document.getElementById("historyPatientName").textContent = formatFullPatientName(patient);
  document.getElementById("historyPatientContact").textContent = `${patient.phone || "—"} • ${patient.email || "—"}`;

  document.getElementById("patientFullProfileBox").innerHTML = `
    <div class="confirmation-detail-row"><span>Last Name</span><strong>${patient.lastName || "—"}</strong></div>
    <div class="confirmation-detail-row"><span>First Name</span><strong>${patient.firstName || "—"}</strong></div>
    <div class="confirmation-detail-row"><span>Middle Name</span><strong>${patient.middleName || "—"}</strong></div>
    <div class="confirmation-detail-row"><span>Birthdate</span><strong>${patient.birthdate || "—"}</strong></div>
    <div class="confirmation-detail-row"><span>Age</span><strong>${displayAge}</strong></div>
    <div class="confirmation-detail-row"><span>Religion</span><strong>${patient.religion || "—"}</strong></div>
    <div class="confirmation-detail-row"><span>Home Address</span><strong>${patient.homeAddress || "—"}</strong></div>
    <div class="confirmation-detail-row"><span>Occupation</span><strong>${patient.occupation || "—"}</strong></div>
    <div class="confirmation-detail-row"><span>Sex</span><strong>${patient.sex || "—"}</strong></div>
    <div class="confirmation-detail-row"><span>Cellphone Number</span><strong>${patient.phone || "—"}</strong></div>
    <div class="confirmation-detail-row"><span>Email</span><strong>${patient.email || "—"}</strong></div>
    <div class="confirmation-detail-row"><span>Parent/Guardian - Occupation</span><strong>${patient.guardian || "—"}</strong></div>
  `;

  const timeline = document.getElementById("patientVisitTimeline");
  if (patient.visits.length === 0) {
    timeline.innerHTML = `<p class="table-sub-text">No appointments recorded yet for this patient account.</p>`;
  } else {
    timeline.innerHTML = patient.visits
      .map((v) => {
        const isFollowUp = Boolean(v.followUpOf) || v.recordType === "Follow-Up" || v.status === "Followed Up";
        const typeLabel = isFollowUp
          ? `Follow-Up Record (Linked to ${v.followUpOf || "Previous Visit"})`
          : "Initial Appointment Record";

        return `
          <div class="visit-record-item">
            <div class="visit-record-top">
              <div>
                <div class="table-sub-text" style="margin-bottom: 4px;">
                  <span class="${isFollowUp ? "badge-mauve" : "status-pill status-Confirmed"}">${typeLabel}</span>
                </div>
                <div class="visit-record-service">${v.service} (${v.rate})</div>
                <div class="visit-record-meta">${v.category} &bull; Dentist: ${v.doctorName || DEFAULT_DOCTOR_NAME} &bull; ${v.schedule} &bull; Ref: ${v.appointmentId}</div>
              </div>
              <div style="display:flex; align-items:center; gap:8px; flex-wrap: wrap;">
                <span class="status-pill ${formatStatusClass(v.status)}">${v.status}</span>
                <button type="button" class="btn btn-outline btn-xs" onclick="closePatientHistoryModal(); openTreatmentRecordModal('${v.appointmentId}')">
                  Treatment Notes
                </button>
                <button type="button" class="btn btn-outline btn-xs" onclick="closePatientHistoryModal(); openReceiptModal('${v.appointmentId}')">
                  Receipt
                </button>
              </div>
            </div>
            <div class="visit-record-notes">
              ${v.toothArea ? `<div><strong>Tooth/Area:</strong> ${v.toothArea}</div>` : ""}
              ${v.diagnosis ? `<div><strong>Diagnosis:</strong> ${v.diagnosis}</div>` : ""}
              <div><strong>Treatment Notes:</strong> ${v.treatmentNotes || v.notes}</div>
            </div>
          </div>
        `;
      })
      .join("");
  }

  patientHistoryModal.classList.add("active");
  if (autoPrint) setTimeout(() => printPatientRecordHistory(), 200);
}

function closePatientHistoryModal() {
  patientHistoryModal.classList.remove("active");
}

function printPatientRecordHistory() {
  const patients = getPatientRecords();
  const patient = patients.find((p) => p.key === currentHistoryPatientKey);
  if (!patient) {
    window.print();
    return;
  }

  const displayAge = patient.age || calculateAgeFromBirthdate(patient.birthdate) || "—";
  const rowsHtml = patient.visits.length
    ? patient.visits
        .map(
          (v) => `
        <tr>
          <td>${v.schedule}</td>
          <td>${v.appointmentId}</td>
          <td>${v.service}</td>
          <td>${v.doctorName || DEFAULT_DOCTOR_NAME}</td>
          <td>${v.diagnosis || "—"}</td>
          <td>${v.treatmentNotes || v.notes}</td>
          <td>${v.status}</td>
        </tr>
      `
        )
        .join("")
    : `<tr><td colspan="7">No appointments recorded yet.</td></tr>`;

  const printWin = window.open("", "_blank", "width=950,height=700");
  printWin.document.write(`
    <html>
      <head>
        <title>Patient Dental Record — ${formatFullPatientName(patient)}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; color: #1E293B; }
          h1 { color: #1B66B1; margin-bottom: 10px; }
          .profile-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 20px; background: #F8FAFC; border: 1px solid #CBD5E1; padding: 14px; border-radius: 8px; font-size: 13px; margin-bottom: 18px; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12px; }
          th, td { border: 1px solid #CBD5E1; padding: 8px; text-align: left; }
          th { background: #F1F5F9; }
        </style>
      </head>
      <body>
        <h1>AAD Dental Clinic — Patient Account &amp; Dental Record</h1>
        <div class="profile-grid">
          <div><strong>Patient ID:</strong> ${patient.patientId}</div>
          <div><strong>Full Name:</strong> ${formatFullPatientName(patient)}</div>
          <div><strong>Birthdate:</strong> ${patient.birthdate || "—"}</div>
          <div><strong>Age:</strong> ${displayAge}</div>
          <div><strong>Sex:</strong> ${patient.sex || "—"}</div>
          <div><strong>Religion:</strong> ${patient.religion || "—"}</div>
          <div><strong>Occupation:</strong> ${patient.occupation || "—"}</div>
          <div><strong>Cellphone Number:</strong> ${patient.phone || "—"}</div>
          <div><strong>Email:</strong> ${patient.email || "—"}</div>
          <div><strong>Home Address:</strong> ${patient.homeAddress || "—"}</div>
          <div><strong>Parent/Guardian - Occupation:</strong> ${patient.guardian || "—"}</div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Schedule</th>
              <th>Ref ID</th>
              <th>Service</th>
              <th>Dentist</th>
              <th>Diagnosis</th>
              <th>Treatment / Notes</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </body>
    </html>
  `);
  printWin.document.close();
  printWin.focus();
  printWin.print();
}

// =========================================
// PAYMENT RECEIPT MODAL
// =========================================
function openReceiptModal(appointmentId) {
  const apt = getAppointments().find((a) => a.id === appointmentId);
  if (!apt) return;

  const receiptNo = apt.receiptNo || `RCP-${apt.id.replace("APT-", "")}`;
  const isCancelled = apt.status === "Cancelled";
  const amountText = isCancelled
    ? apt.cancelledBy === "Doctor"
      ? `Cancelled by Doctor — No Fee (₱0)`
      : `Client Cancellation Fee: ${apt.cancellationFee} (${apt.cancellationFeeStatus})`
    : `${apt.rate} (${apt.paymentStatus || "Pending"})`;

  document.getElementById("receiptContentBox").innerHTML = `
    <div class="confirmation-detail-row"><span>Receipt No.</span><strong>${receiptNo}</strong></div>
    <div class="confirmation-detail-row"><span>Appointment Ref</span><strong>${apt.id}</strong></div>
    <div class="confirmation-detail-row"><span>Patient Name</span><strong>${formatFullPatientName(apt)}</strong></div>
    <div class="confirmation-detail-row"><span>Attending Dentist</span><strong>${apt.doctorName || DEFAULT_DOCTOR_NAME}</strong></div>
    <div class="confirmation-detail-row"><span>Service</span><strong>${apt.service}</strong></div>
    <div class="confirmation-detail-row"><span>Estimated Duration</span><strong>${apt.duration || "45 mins"}</strong></div>
    <div class="confirmation-detail-row"><span>Schedule</span><strong>${apt.schedule}</strong></div>
    <div class="confirmation-detail-row"><span>Payment Method</span><strong>${apt.paymentMethod || "Cash"}</strong></div>
    <div class="confirmation-detail-row"><span>Status</span><strong>${apt.status}</strong></div>
    <div class="confirmation-detail-row"><span>Billing / Amount</span><strong>${amountText}</strong></div>
  `;

  receiptModal.classList.add("active");
}

function closeReceiptModal() {
  receiptModal.classList.remove("active");
}

function printReceiptModal() {
  const box = document.getElementById("receiptContentBox");
  const printWin = window.open("", "_blank", "width=600,height=650");
  printWin.document.write(`
    <html>
      <head>
        <title>Payment Receipt — AAD Dental Clinic</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; color: #1E293B; }
          h2 { color: #1B66B1; margin-bottom: 12px; }
          .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #E2E8F0; }
        </style>
      </head>
      <body>
        <h2>AAD Dental Clinic — Payment Receipt</h2>
        ${box.innerHTML.replace(/class="confirmation-detail-row"/g, 'class="row"')}
      </body>
    </html>
  `);
  printWin.document.close();
  printWin.focus();
  printWin.print();
}

// =========================================
// FOLLOW-UP APPOINTMENT & NOTIFICATION
// =========================================
function populateFollowUpTimeSlots(selectedDateISO) {
  const followUpTimeSelect = document.getElementById("followUpTime");
  const followUpSlotNote = document.getElementById("followUpSlotNote");
  const saveFollowUpBtn = document.getElementById("saveFollowUpBtn");
  const followUpDateEl = document.getElementById("followUpDate");

  const minISO = getMinimumAdvanceBookingDateISO();
  if (!selectedDateISO || selectedDateISO < minISO) {
    configureAdvanceDateInput(followUpDateEl, minISO);
    selectedDateISO = followUpDateEl.value;
  }

  const docCheck = isDateUnavailableForDoctor(selectedDateISO);
  if (docCheck.unavailable) {
    followUpTimeSelect.innerHTML = `<option value="" disabled selected>Unavailable</option>`;
    saveFollowUpBtn.disabled = true;
    followUpSlotNote.textContent = docCheck.reason;
    return;
  }

  const { allSlots, availableSlots } = getAvailableSlotsForDate(selectedDateISO);
  if (availableSlots.length === 0) {
    followUpTimeSelect.innerHTML = `<option value="" disabled selected>No available time slots</option>`;
    saveFollowUpBtn.disabled = true;
    followUpSlotNote.textContent = "All slots on this date are taken. Please select another date.";
  } else {
    followUpTimeSelect.innerHTML = availableSlots
      .map((slot, i) => `<option value="${slot}" ${i === 0 ? "selected" : ""}>${slot}</option>`)
      .join("");
    saveFollowUpBtn.disabled = false;
    const hiddenCount = allSlots.length - availableSlots.length;
    followUpSlotNote.textContent = `${availableSlots.length} slot(s) available${hiddenCount > 0 ? ` (${hiddenCount} booked hidden)` : ""}.`;
  }
}

function onFollowUpDateChange() {
  const dateEl = document.getElementById("followUpDate");
  const docCheck = isDateUnavailableForDoctor(dateEl.value);
  if (docCheck.unavailable) {
    alert(docCheck.reason);
    configureAdvanceDateInput(dateEl, getNextValidClinicDateISO(dateEl.value, 1));
  } else if (dateEl.value && dateEl.value < getMinimumAdvanceBookingDateISO()) {
    alert("Advance booking is required.");
    configureAdvanceDateInput(dateEl, getMinimumAdvanceBookingDateISO());
  }
  populateFollowUpTimeSlots(dateEl.value);
}

function openFollowUpModal(sourceAppointmentId) {
  const sourceApt = getAppointments().find((a) => a.id === sourceAppointmentId);
  if (!sourceApt) return;

  activeFollowUpPatient = {
    sourceId: sourceApt.id,
    lastName: sourceApt.lastName || "",
    firstName: sourceApt.firstName || "",
    middleName: sourceApt.middleName || "",
    phone: sourceApt.phone,
    email: sourceApt.email,
    duration: sourceApt.duration || "45 mins"
  };

  document.getElementById("followUpSourceRefBadge").textContent = `NEW FOLLOW-UP FROM ${sourceApt.id}`;
  document.getElementById("followUpPatientBanner").textContent =
    `${formatFullPatientName(sourceApt)} • ${sourceApt.phone} • ${sourceApt.email}`;

  document.getElementById("followUpCategory").value = sourceApt.category;
  document.getElementById("followUpService").value =
    sourceApt.category === "Orthodontics"
      ? "Monthly Orthodontic Adjustment"
      : `${sourceApt.service} (Follow-Up)`;
  document.getElementById("followUpRate").value =
    sourceApt.category === "Orthodontics" ? "₱1,000" : sourceApt.rate;
  document.getElementById("followUpPaymentMethod").value = sourceApt.paymentMethod || "Cash";

  const suggestedDate = getNextValidClinicDateISO(sourceApt.dateISO, 30);
  configureAdvanceDateInput(document.getElementById("followUpDate"), suggestedDate);
  document.getElementById("followUpNotes").value = `Follow-up record set up from ${sourceApt.id} (${sourceApt.service} on ${sourceApt.schedule}).`;

  document.getElementById("followUpForm").classList.remove("hidden");
  document.getElementById("followUpNotifyPanel").classList.add("hidden");

  populateFollowUpTimeSlots(document.getElementById("followUpDate").value);
  followUpModal.classList.add("active");
}

function closeFollowUpModal() {
  followUpModal.classList.remove("active");
  activeFollowUpPatient = null;
}

function handleFollowUpSubmit(event) {
  event.preventDefault();
  if (!activeFollowUpPatient) return;

  const catEl = document.getElementById("followUpCategory");
  sanitizeTextNoNumbers(catEl);

  const dateISO = document.getElementById("followUpDate").value;
  const timeSlot = sanitizeTimeValue(document.getElementById("followUpTime").value);
  if (!dateISO || !timeSlot || isDateUnavailableForDoctor(dateISO).unavailable || dateISO < getMinimumAdvanceBookingDateISO()) {
    alert("Please select a valid available date and time slot.");
    return;
  }

  const appointments = getAppointments();
  const isAlreadyTaken = appointments.some(
    (apt) => apt.dateISO === dateISO && apt.timeSlot === timeSlot && apt.status !== "Cancelled" && apt.status !== "Rejected"
  );
  if (isAlreadyTaken) {
    alert("That time slot was just booked. Please pick another slot.");
    populateFollowUpTimeSlots(dateISO);
    return;
  }

  const nextNum = 1001 + appointments.length;
  const readableSchedule = `${formatReadableDate(dateISO)}, ${timeSlot}`;
  const serviceName = document.getElementById("followUpService").value.trim();
  const categoryName = catEl.value.trim();
  const rateVal = document.getElementById("followUpRate").value.trim();
  const paymentMethod = document.getElementById("followUpPaymentMethod").value || "Cash";
  const notesVal = document.getElementById("followUpNotes").value.trim() || "Follow-up visit";

  const followUpAppointment = {
    id: `APT-${nextNum}`,
    receiptNo: `RCP-${nextNum}`,
    lastName: activeFollowUpPatient.lastName,
    firstName: activeFollowUpPatient.firstName,
    middleName: activeFollowUpPatient.middleName,
    phone: activeFollowUpPatient.phone,
    email: activeFollowUpPatient.email,
    category: categoryName,
    service: serviceName,
    duration: activeFollowUpPatient.duration || "45 mins",
    rate: rateVal,
    paymentMethod,
    paymentStatus: "Pending",
    amountPaid: "₱0",
    dateISO,
    timeSlot,
    schedule: readableSchedule,
    doctorName: DEFAULT_DOCTOR_NAME,
    toothArea: "",
    diagnosis: "",
    treatmentNotes: "",
    notes: notesVal,
    status: "Followed Up",
    cancelledBy: null,
    cancellationFee: "₱0",
    cancellationFeeStatus: "N/A",
    cancellationReason: "",
    recordType: "Follow-Up",
    followUpOf: activeFollowUpPatient.sourceId
  };

  appointments.unshift(followUpAppointment);
  saveAppointments(appointments);
  addPatientNotification(
    followUpAppointment.email,
    `Follow-Up Scheduled (${followUpAppointment.id})`,
    `A follow-up visit for ${serviceName} with ${DEFAULT_DOCTOR_NAME} is scheduled on ${readableSchedule}.`,
    "info"
  );
  logActivity(
    "Created Follow-Up",
    `${followUpAppointment.id} (${serviceName}) scheduled for ${readableSchedule} from ${activeFollowUpPatient.sourceId}`,
    formatFullPatientName(followUpAppointment),
    paymentMethod,
    rateVal
  );

  refreshAdminViews();
  populateAvailableTimeSlotsForDate(bookingDateInput.value);
  updateSummaryDisplay();

  const messageText =
    `Hi ${followUpAppointment.firstName},\n\n` +
    `A follow-up appointment has been scheduled at AAD Dental Clinic with ${DEFAULT_DOCTOR_NAME}:\n` +
    `• Follow-Up ID: ${followUpAppointment.id} (from ${followUpAppointment.followUpOf})\n` +
    `• Procedure: ${followUpAppointment.service}\n` +
    `• Schedule: ${followUpAppointment.schedule}\n\n` +
    `Call +63 918 578 2346 if you need to reschedule.`;

  document.getElementById("followUpMessagePreview").value = messageText;
  document.getElementById("sendEmailNoticeBtn").href =
    `mailto:${encodeURIComponent(followUpAppointment.email)}?subject=${encodeURIComponent(`AAD Dental Clinic — Follow-Up (${followUpAppointment.schedule})`)}&body=${encodeURIComponent(messageText)}`;
  const cleanPhone = followUpAppointment.phone.replace(/[^\d]/g, "");
  document.getElementById("sendSmsNoticeBtn").href =
    `sms:${cleanPhone}?body=${encodeURIComponent(messageText)}`;

  document.getElementById("followUpForm").classList.add("hidden");
  document.getElementById("followUpNotifyPanel").classList.remove("hidden");
}

function copyFollowUpMessage() {
  const textarea = document.getElementById("followUpMessagePreview");
  textarea.select();
  navigator.clipboard.writeText(textarea.value);
  alert("Follow-up schedule message copied.");
}

// =========================================
// BACKDROP CLOSING & INITIALIZATION
// =========================================
[
  { el: bookingModal, fn: closeBookingModal },
  { el: bookingSuccessModal, fn: closeConfirmationModal },
  { el: authModal, fn: closeAuthModal },
  { el: patientHistoryModal, fn: closePatientHistoryModal },
  { el: followUpModal, fn: closeFollowUpModal },
  { el: receiptModal, fn: closeReceiptModal },
  { el: cancelAppointmentModal, fn: closeCancelAppointmentModal },
  { el: rescheduleModal, fn: closeRescheduleModal },
  { el: treatmentRecordModal, fn: closeTreatmentRecordModal },
  { el: recordPaymentModal, fn: closeRecordPaymentModal },
  { el: staffPatientModal, fn: closeStaffPatientModal },
  { el: editServicePriceModal, fn: closeEditServiceModal }
].forEach(({ el, fn }) => {
  if (el) {
    el.addEventListener("click", (e) => {
      if (e.target === el) fn();
    });
  }
});

// Initialize App
applyClinicLogos();
getSystemSettings();
getDoctorAvailability();
getServicesCatalog();
getStaffAccounts();
getPatientUsers();
getAppointments();
configureAdvanceDateInput(bookingDateInput);
populateAvailableTimeSlotsForDate(bookingDateInput.value);
renderServices();
updateSummaryDisplay();
updateUserIconState();
resetInactivityTimer();
openHomeView();