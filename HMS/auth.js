/**
 * AURUM GRAND HOTEL — Authentication System
 * Handles login, signup, session management, role-based routing
 * Replace localStorage calls with API calls for backend integration
 */

// ============================================================
// CONSTANTS & CONFIG
// ============================================================
const ROLES = {
  GUEST: 'guest',
  RECEPTIONIST: 'receptionist',
  MANAGER: 'manager',
  HOUSEKEEPER: 'housekeeper',
};

const DASHBOARD_ROUTES = {
  [ROLES.GUEST]: 'customer-dashboard.html',
  [ROLES.RECEPTIONIST]: 'receptionist-dashboard.html',
  [ROLES.MANAGER]: 'admin-dashboard.html',
  [ROLES.HOUSEKEEPER]: 'housekeeping-dashboard.html',
};

const STORAGE_KEYS = {
  USERS: 'aurum_users',
  SESSION: 'aurum_session',
  ROOMS: 'aurum_rooms',
  BOOKINGS: 'aurum_bookings',
  NOTIFICATIONS: 'aurum_notifications',
  HOUSEKEEPING_LOGS: 'aurum_hk_logs',
  STAFF: 'aurum_staff',
};

// ============================================================
// DATA LAYER — Replace these functions with API calls
// ============================================================

const DataService = {
  // --- Users ---
  getUsers() {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
  },
  saveUsers(users) {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  },
  getUserByEmail(email) {
    return this.getUsers().find(u => u.email.toLowerCase() === email.toLowerCase());
  },
  addUser(user) {
    const users = this.getUsers();
    users.push(user);
    this.saveUsers(users);
  },

  // --- Session ---
  getSession() {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.SESSION) || 'null');
  },
  setSession(user) {
    localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(user));
  },
  clearSession() {
    localStorage.removeItem(STORAGE_KEYS.SESSION);
  },

  // --- Rooms ---
  getRooms() {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.ROOMS) || '[]');
  },
  saveRooms(rooms) {
    localStorage.setItem(STORAGE_KEYS.ROOMS, JSON.stringify(rooms));
  },

  // --- Bookings ---
  getBookings() {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.BOOKINGS) || '[]');
  },
  saveBookings(bookings) {
    localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(bookings));
  },

  // --- Notifications ---
  getNotifications() {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS) || '[]');
  },
  saveNotifications(notifs) {
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notifs));
  },
  addNotification(notif) {
    const notifs = this.getNotifications();
    notifs.unshift({ ...notif, id: generateId('NTF'), timestamp: new Date().toISOString(), read: false });
    this.saveNotifications(notifs);
  },

  // --- Housekeeping Logs ---
  getHKLogs() {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.HOUSEKEEPING_LOGS) || '[]');
  },
  saveHKLogs(logs) {
    localStorage.setItem(STORAGE_KEYS.HOUSEKEEPING_LOGS, JSON.stringify(logs));
  },

  // --- Staff ---
  getStaff() {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.STAFF) || '[]');
  },
  saveStaff(staff) {
    localStorage.setItem(STORAGE_KEYS.STAFF, JSON.stringify(staff));
  },
};

// ============================================================
// SEED DATA — Default system data on first run
// ============================================================

function seedDefaultData() {
  // Seed default users - force overwrite to ensure they exist
  const defaultUsers = [
    {
      id: 'USR001',
      firstName: 'John',
      lastName: 'Guest',
      email: 'guest@velmoradiamond.com',
      password: 'guest123',
      phone: '+233 20 000 0001',
      role: ROLES.GUEST,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'USR002',
      firstName: 'Abena',
      lastName: 'Mensah',
      email: 'receptionist@velmoradiamond.com',
      password: 'recept123',
      phone: '+233 20 000 0002',
      role: ROLES.RECEPTIONIST,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'USR003',
      firstName: 'Kwame',
      lastName: 'Asante',
      email: 'manager@velmoradiamond.com',
      password: 'manager123',
      phone: '+233 20 000 0003',
      role: ROLES.MANAGER,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'USR004',
      firstName: 'Ama',
      lastName: 'Boateng',
      email: 'housekeeper@velmoradiamond.com',
      password: 'house123',
      phone: '+233 20 000 0004',
      role: ROLES.HOUSEKEEPER,
      createdAt: new Date().toISOString(),
    },
  ];
  DataService.saveUsers(defaultUsers);

  // Seed default rooms only if no rooms exist
  if (!localStorage.getItem(STORAGE_KEYS.ROOMS)) {
    const roomTypes = [
      { type: 'Standard', basePrice: 850, size: '32 m²', maxGuests: 2, image: 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80' },
      { type: 'Deluxe', basePrice: 1450, size: '48 m²', maxGuests: 2, image: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80' },
      { type: 'Family', basePrice: 2100, size: '65 m²', maxGuests: 4, image: 'https://images.unsplash.com/photo-1566665797739-1674de7a421a?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80' },
      { type: 'Business Suite', basePrice: 3200, size: '85 m²', maxGuests: 2, image: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80' },
    ];

    const statuses = ['Available', 'Available', 'Available', 'Booked', 'Occupied', 'Maintenance'];
    const floors = [1, 2, 3, 4, 5];
    const rooms = [];
    let roomNum = 101;

    roomTypes.forEach((rt, rtIdx) => {
      for (let i = 0; i < 6; i++) {
        const floor = floors[Math.floor(i / 2)];
        rooms.push({
          id: `RM${roomNum}`,
          roomNumber: `${roomNum}`,
          type: rt.type,
          price: rt.basePrice,
          size: rt.size,
          maxGuests: rt.maxGuests,
          floor: floor,
          status: statuses[i % statuses.length],
          amenities: getRoomAmenities(rt.type),
          description: getRoomDescription(rt.type),
          image: rt.image,
          createdAt: new Date().toISOString(),
        });
        roomNum++;
      }
    });

    DataService.saveRooms(rooms);
  }

  // Seed sample bookings
  if (!localStorage.getItem(STORAGE_KEYS.BOOKINGS)) {
    const today = new Date();
    const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
    const nextWeek = new Date(today); nextWeek.setDate(today.getDate() + 7);
    const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
    const lastWeek = new Date(today); lastWeek.setDate(today.getDate() - 7);

    const sampleBookings = [
      {
        id: 'BK001',
        guestId: 'USR001',
        guestName: 'John Guest',
        guestEmail: 'guest@velmoradiamond.com',
        guestPhone: '+233 20 000 0001',
        roomId: 'RM101',
        roomNumber: '101',
        roomType: 'Standard',
        checkIn: formatDate(tomorrow),
        checkOut: formatDate(nextWeek),
        nights: 6,
        pricePerNight: 850,
        totalAmount: 5100,
        amountPaid: 5100,
        paymentMethod: 'Mobile Money',
        paymentStatus: 'Paid',
        status: 'Booked',
        bookingType: 'Online',
        notes: '',
        createdAt: new Date().toISOString(),
        cancelPolicy: 'free',
      },
      {
        id: 'BK002',
        guestId: null,
        guestName: 'Kofi Otieno',
        guestEmail: 'kofi@email.com',
        guestPhone: '+233 24 555 6789',
        roomId: 'RM106',
        roomNumber: '106',
        roomType: 'Deluxe',
        checkIn: formatDate(yesterday),
        checkOut: formatDate(tomorrow),
        nights: 2,
        pricePerNight: 1450,
        totalAmount: 2900,
        amountPaid: 2900,
        paymentMethod: 'Credit Card',
        paymentStatus: 'Paid',
        status: 'Checked-in',
        bookingType: 'Walk-in',
        notes: 'VIP Guest',
        createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        cancelPolicy: 'no-refund',
      },
      {
        id: 'BK003',
        guestId: null,
        guestName: 'Esi Quartey',
        guestEmail: 'esi@email.com',
        guestPhone: '+233 27 111 2233',
        roomId: 'RM113',
        roomNumber: '113',
        roomType: 'Family',
        checkIn: formatDate(lastWeek),
        checkOut: formatDate(yesterday),
        nights: 6,
        pricePerNight: 2100,
        totalAmount: 12600,
        amountPaid: 12600,
        paymentMethod: 'Cash',
        paymentStatus: 'Paid',
        status: 'Checked-out',
        bookingType: 'Walk-in',
        notes: '',
        createdAt: new Date(Date.now() - 86400000 * 7).toISOString(),
        cancelPolicy: 'no-refund',
      },
    ];
    DataService.saveBookings(sampleBookings);
  }

  // Seed staff list from existing non-guest users
  if (!localStorage.getItem(STORAGE_KEYS.STAFF)) {
    const staffUsers = DataService.getUsers().filter(u => u.role !== ROLES.GUEST);
    DataService.saveStaff(staffUsers);
  }
}

function getRoomAmenities(type) {
  const extras = {
    Standard: ['WiFi', 'Smart TV', 'Breakfast', 'AC', 'Queen Bed'],
    Deluxe: ['WiFi', 'Smart TV', 'Minibar', 'Breakfast', 'AC', 'King Bed'],
    Family: ['WiFi', 'Smart TV', 'Breakfast', 'AC', 'Minibar', 'Family Dining', 'Kids Amenities', '2 Queen Beds'],
    'Business Suite': ['WiFi', 'Smart TV', 'Office', 'Breakfast', 'AC', 'King Bed'],
  };
  return extras[type] || [];
}

function getRoomDescription(type) {
  const desc = {
    Standard: 'Elegantly appointed with premium bedding, modern furnishings, and all essential amenities for a comfortable stay.',
    Deluxe: 'Spacious luxury room with panoramic city views, premium minibar, and personal butler service upon request.',
    Family: 'Expansive family suite with connecting rooms, dedicated kids zone, and all amenities for the perfect family holiday.',
    'Business Suite': 'Executive suite with dedicated workspace, high-speed internet, meeting facilities, and exclusive lounge access.',
  };
  return desc[type] || '';
}

// ============================================================
// UTILITY FUNCTIONS
// ============================================================

function generateId(prefix = 'ID') {
  return `${prefix}${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).substr(2, 4).toUpperCase()}`;
}

function formatDate(date) {
  const d = new Date(date);
  return d.toISOString().split('T')[0];
}

function hashPassword(password) {
  // In production: use bcrypt or similar via API
  return btoa(password + 'aurum_salt_2025');
}

function verifyPassword(password, hash) {
  return btoa(password + 'aurum_salt_2025') === hash;
}

// ============================================================
// AUTH UI FUNCTIONS
// ============================================================

function showLogin() {
  document.getElementById('loginForm').classList.remove('d-none');
  document.getElementById('signupForm').classList.add('d-none');
  document.getElementById('loginTab').classList.add('active');
  document.getElementById('signupTab').classList.remove('active');
  clearAuthToast();
}

function showSignup() {
  document.getElementById('loginForm').classList.add('d-none');
  document.getElementById('signupForm').classList.remove('d-none');
  document.getElementById('loginTab').classList.remove('active');
  document.getElementById('signupTab').classList.add('active');
  clearAuthToast();
}

function togglePw(inputId, btn) {
  const input = document.getElementById(inputId);
  const icon = btn.querySelector('i');
  if (input.type === 'password') {
    input.type = 'text';
    icon.className = 'bi bi-eye-slash';
  } else {
    input.type = 'password';
    icon.className = 'bi bi-eye';
  }
}

function fillDemo(email, password) {
  document.getElementById('loginEmail').value = email;
  document.getElementById('loginPassword').value = password;
  showAuthToast('Demo credentials filled. Click Sign In.', 'info');
}

function showAuthToast(message, type = 'info') {
  const toast = document.getElementById('authToast');
  toast.className = `auth-toast ${type}`;
  toast.textContent = message;
  toast.classList.remove('d-none');
  setTimeout(() => clearAuthToast(), 4000);
}

function clearAuthToast() {
  const toast = document.getElementById('authToast');
  if (toast) toast.classList.add('d-none');
}

function setLoading(btnId, spinnerId, loading) {
  const btn = document.getElementById(btnId);
  const spinner = document.getElementById(spinnerId);
  if (!btn || !spinner) return;
  if (loading) {
    btn.disabled = true;
    spinner.classList.remove('d-none');
    btn.querySelector('.btn-text').textContent = 'Please wait...';
  } else {
    btn.disabled = false;
    spinner.classList.add('d-none');
    btn.querySelector('.btn-text').textContent = 'Sign In';
  }
}

// ============================================================
// LOGIN HANDLER
// ============================================================

async function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;

  setLoading('loginBtn', 'loginSpinner', true);
  clearAuthToast();

  // Simulate async API call delay
  await new Promise(r => setTimeout(r, 800));

  try {
    // API INTEGRATION POINT: Replace with POST /api/auth/login
    const user = DataService.getUserByEmail(email);

    if (!user) {
      showAuthToast('No account found with this email address.', 'error');
      setLoading('loginBtn', 'loginSpinner', false);
      return;
    }

    // Simple password check (in production use hashed comparison via API)
    if (user.password !== password) {
      showAuthToast('Incorrect password. Please try again.', 'error');
      setLoading('loginBtn', 'loginSpinner', false);
      return;
    }

    // Create session
    const session = {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone || '',
      role: user.role,
      loginTime: new Date().toISOString(),
    };
    DataService.setSession(session);

    showAuthToast(`Welcome back, ${user.firstName}! Redirecting...`, 'success');

    setTimeout(() => {
      const route = DASHBOARD_ROUTES[user.role];
      if (route) {
        window.location.href = route;
      } else {
        showAuthToast('Unknown role. Please contact support.', 'error');
      }
    }, 1000);

  } catch (err) {
    showAuthToast('An error occurred. Please try again.', 'error');
    setLoading('loginBtn', 'loginSpinner', false);
  }
}

// ============================================================
// SIGNUP HANDLER
// ============================================================

async function handleSignup(e) {
  e.preventDefault();
  clearAuthToast();

  const firstName = document.getElementById('signupFirst').value.trim();
  const lastName = document.getElementById('signupLast').value.trim();
  const email = document.getElementById('signupEmail').value.trim();
  const phone = document.getElementById('signupPhone').value.trim();
  const password = document.getElementById('signupPassword').value;
  const confirm = document.getElementById('signupConfirm').value;

  // Validation
  if (password !== confirm) {
    showAuthToast('Passwords do not match.', 'error');
    return;
  }
  if (password.length < 6) {
    showAuthToast('Password must be at least 6 characters.', 'error');
    return;
  }

  const spinner = document.getElementById('signupSpinner');
  const btn = document.querySelector('#signupFormEl button[type="submit"]');
  spinner.classList.remove('d-none');
  btn.disabled = true;

  await new Promise(r => setTimeout(r, 800));

  try {
    // API INTEGRATION POINT: Replace with POST /api/auth/register
    const existing = DataService.getUserByEmail(email);
    if (existing) {
      showAuthToast('An account with this email already exists.', 'error');
      spinner.classList.add('d-none');
      btn.disabled = false;
      return;
    }

    const newUser = {
      id: generateId('USR'),
      firstName,
      lastName,
      email,
      phone,
      password, // In production: hash before sending to API
      role: ROLES.GUEST,
      createdAt: new Date().toISOString(),
    };

    DataService.addUser(newUser);

    // Auto-login
    DataService.setSession({
      id: newUser.id,
      firstName: newUser.firstName,
      lastName: newUser.lastName,
      email: newUser.email,
      phone: newUser.phone,
      role: newUser.role,
      loginTime: new Date().toISOString(),
    });

    DataService.addNotification({
      userId: newUser.id,
      type: 'welcome',
      title: 'Welcome to Velmora Diamond Hotel and Suites!',
      message: `Hello ${firstName}, your guest account has been created successfully.`,
      icon: 'bi-stars',
      color: 'icon-gold',
    });

    showAuthToast('Account created successfully! Redirecting...', 'success');
    setTimeout(() => { window.location.href = DASHBOARD_ROUTES[ROLES.GUEST]; }, 1200);

  } catch (err) {
    showAuthToast('Registration failed. Please try again.', 'error');
    spinner.classList.add('d-none');
    btn.disabled = false;
  }
}

// ============================================================
// SESSION GUARD — Call on every dashboard page
// ============================================================

function requireAuth(expectedRole = null) {
  const session = DataService.getSession();
  if (!session) {
    window.location.href = 'auth.html';
    return null;
  }
  if (expectedRole && session.role !== expectedRole) {
    // Wrong role — redirect to correct dashboard
    const route = DASHBOARD_ROUTES[session.role];
    if (route) window.location.href = route;
    return null;
  }
  return session;
}

function requireAnyRole(roles = []) {
  const session = DataService.getSession();
  if (!session) { window.location.href = 'auth.html'; return null; }
  if (!roles.includes(session.role)) {
    const route = DASHBOARD_ROUTES[session.role];
    if (route) window.location.href = route;
    return null;
  }
  return session;
}

function logout() {
  DataService.clearSession();
  window.location.href = 'auth.html';
}

// ============================================================
// SHARED UI HELPERS (used across dashboards)
// ============================================================

const ToastService = {
  container: null,
  init() {
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.className = 'toast-container';
      document.body.appendChild(this.container);
    }
  },
  show(title, message, type = 'info', duration = 4000) {
    this.init();
    const icons = { success: 'bi-check-circle-fill', error: 'bi-x-circle-fill', warning: 'bi-exclamation-triangle-fill', info: 'bi-info-circle-fill' };
    const toast = document.createElement('div');
    toast.className = `hotel-toast ${type}`;
    toast.innerHTML = `
      <i class="bi ${icons[type]} hotel-toast-icon"></i>
      <div>
        <div class="hotel-toast-title">${title}</div>
        <div class="hotel-toast-msg">${message}</div>
      </div>
      <button class="hotel-toast-close" onclick="this.closest('.hotel-toast').remove()"><i class="bi bi-x"></i></button>
    `;
    this.container.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('removing');
      setTimeout(() => toast.remove(), 300);
    }, duration);
  },
};

function showSidebar() {
  document.querySelector('.sidebar')?.classList.add('open');
  document.querySelector('.sidebar-overlay')?.classList.add('show');
}
function hideSidebar() {
  document.querySelector('.sidebar')?.classList.remove('open');
  document.querySelector('.sidebar-overlay')?.classList.remove('show');
}

function initSidebar() {
  document.querySelector('.sidebar-overlay')?.addEventListener('click', hideSidebar);
  // Close sidebar on nav link click (mobile)
  document.querySelectorAll('.sidebar-link').forEach(link => {
    link.addEventListener('click', () => {
      if (window.innerWidth < 992) hideSidebar();
    });
  });
}

function setActiveNav(sectionId) {
  document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'));
  document.querySelectorAll('.page-section').forEach(s => s.classList.remove('active'));
  const link = document.querySelector(`[data-section="${sectionId}"]`);
  const section = document.getElementById(sectionId);
  if (link) link.classList.add('active');
  if (section) section.classList.add('active');
  // Update topbar title
  const title = link?.dataset.title || sectionId;
  const topbarTitle = document.querySelector('.topbar-title');
  if (topbarTitle) topbarTitle.textContent = title;
}

function renderUserInSidebar(session) {
  const avatar = document.querySelector('.sidebar-avatar');
  const name = document.querySelector('.sidebar-user-name');
  const role = document.querySelector('.sidebar-user-role');
  if (avatar) avatar.textContent = (session.firstName[0] + session.lastName[0]).toUpperCase();
  if (name) name.textContent = `${session.firstName} ${session.lastName}`;
  if (role) role.textContent = session.role;
}

// ============================================================
// NOTIFICATION UI
// ============================================================

const NotifService = {
  getForUser(userId) {
    return DataService.getNotifications().filter(n => !n.userId || n.userId === userId);
  },
  getUnreadCount(userId) {
    return this.getForUser(userId).filter(n => !n.read).length;
  },
  markAllRead(userId) {
    const notifs = DataService.getNotifications().map(n => {
      if (!n.userId || n.userId === userId) n.read = true;
      return n;
    });
    DataService.saveNotifications(notifs);
  },
  renderBell(userId) {
    const count = this.getUnreadCount(userId);
    const badge = document.querySelector('.notif-badge');
    if (badge) badge.textContent = count > 0 ? count : '';
    if (badge) badge.style.display = count > 0 ? 'flex' : 'none';
  },
  renderDropdown(userId) {
    const container = document.querySelector('.notif-dropdown');
    if (!container) return;
    const notifs = this.getForUser(userId).slice(0, 10);
    if (notifs.length === 0) {
      container.querySelector('.notif-list').innerHTML = `<div class="empty-state py-4"><div class="empty-state-icon"><i class="bi bi-bell-slash"></i></div><div class="text-muted small">No notifications yet</div></div>`;
      return;
    }
    const list = container.querySelector('.notif-list');
    if (!list) return;
    list.innerHTML = notifs.map(n => `
      <div class="notif-item ${n.read ? '' : 'unread'}">
        <div class="notif-item-icon ${n.color || 'icon-gold'}"><i class="bi ${n.icon || 'bi-bell'}"></i></div>
        <div class="notif-item-text">
          <div class="notif-item-title">${n.title}</div>
          <div class="notif-item-sub">${n.message}</div>
          <div class="notif-item-time">${formatRelativeTime(n.timestamp)}</div>
        </div>
      </div>
    `).join('');
  },
};

function toggleNotifDropdown(userId) {
  const dropdown = document.querySelector('.notif-dropdown');
  if (!dropdown) return;
  const isOpen = dropdown.classList.contains('show');
  if (isOpen) {
    dropdown.classList.remove('show');
  } else {
    NotifService.renderDropdown(userId);
    NotifService.markAllRead(userId);
    NotifService.renderBell(userId);
    dropdown.classList.add('show');
  }
}

function formatRelativeTime(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  const hrs = Math.floor(mins / 60);
  const days = Math.floor(hrs / 24);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  if (hrs < 24) return `${hrs}h ago`;
  return `${days}d ago`;
}

// ============================================================
// SHARED BOOKING HELPERS
// ============================================================

const BookingEngine = {
  CHECK_IN_HOUR: 14, // 2:00 PM
  CHECK_OUT_HOUR: 12, // 12:00 PM
  BUFFER_HOURS: 2,

  /**
   * Check if a room is available for given dates
   * Core no-conflict engine
   */
  isRoomAvailable(roomId, checkIn, checkOut, excludeBookingId = null) {
    const bookings = DataService.getBookings().filter(b =>
      b.roomId === roomId &&
      b.status !== 'Cancelled' &&
      b.status !== 'Checked-out' &&
      b.id !== excludeBookingId
    );

    const newIn = new Date(checkIn);
    const newOut = new Date(checkOut);
    // Add buffer to checkout
    const newOutWithBuffer = new Date(newOut);
    newOutWithBuffer.setHours(newOutWithBuffer.getHours() + this.BUFFER_HOURS);

    for (const booking of bookings) {
      const existIn = new Date(booking.checkIn);
      const existOut = new Date(booking.checkOut);
      const existOutWithBuffer = new Date(existOut);
      existOutWithBuffer.setHours(existOutWithBuffer.getHours() + this.BUFFER_HOURS);

      // Overlap check: new period overlaps existing period (including buffer)
      if (newIn < existOutWithBuffer && newOutWithBuffer > existIn) {
        return false;
      }
    }

    // Also check room status for immediate walk-ins
    const room = DataService.getRooms().find(r => r.id === roomId);
    if (room && ['Maintenance', 'Dirty'].includes(room.status)) return false;

    return true;
  },

  /**
   * Get available rooms for a date range and optional type
   */
  getAvailableRooms(checkIn, checkOut, type = '') {
    const rooms = DataService.getRooms().filter(r => {
      if (type && r.type !== type) return false;
      // Exclude rooms that are not available for booking
      if (['Maintenance', 'Dirty', 'Cleaning'].includes(r.status)) return false;
      return this.isRoomAvailable(r.id, checkIn, checkOut);
    });
    return rooms;
  },

  /**
   * Calculate cancellation policy based on check-in time
   */
  getCancelPolicy(checkIn) {
    const now = new Date();
    const checkInDate = new Date(checkIn);
    checkInDate.setHours(this.CHECK_IN_HOUR, 0, 0, 0);
    const hoursUntilCheckin = (checkInDate - now) / 3600000;

    if (hoursUntilCheckin >= 12) return { type: 'free', label: 'Free Cancellation', refundPct: 100 };
    if (hoursUntilCheckin >= 2) return { type: 'partial', label: '50% Refund', refundPct: 50 };
    return { type: 'no-refund', label: 'No Refund', refundPct: 0 };
  },

  /**
   * Calculate number of nights between dates
   */
  calcNights(checkIn, checkOut) {
    const msPerDay = 86400000;
    return Math.max(1, Math.round((new Date(checkOut) - new Date(checkIn)) / msPerDay));
  },

  /**
   * Create a new booking
   */
  createBooking(data) {
    const bookings = DataService.getBookings();
    // Generate VD-prefixed 4-digit booking ID
    const existingNumbers = bookings
      .filter(b => b.id && b.id.startsWith('VD'))
      .map(b => parseInt(b.id.replace('VD', ''), 10))
      .filter(n => !isNaN(n));
    const nextNum = existingNumbers.length > 0 ? Math.max(...existingNumbers) + 1 : 1;
    const bookingId = `VD${String(nextNum).padStart(4, '0')}`;

    const booking = {
      id: bookingId,
      ...data,
      status: data.status || 'Booked',
      createdAt: new Date().toISOString(),
    };
    bookings.push(booking);
    DataService.saveBookings(bookings);

    // Update room status
    this.updateRoomStatus(data.roomId, 'Booked');

    // Notify
    DataService.addNotification({
      userId: data.guestId,
      type: 'booking_confirmed',
      title: 'Booking Confirmed!',
      message: `Room ${data.roomNumber} (${data.roomType}) confirmed from ${data.checkIn} to ${data.checkOut}.`,
      icon: 'bi-check-circle',
      color: 'icon-green',
    });

    return booking;
  },

  updateRoomStatus(roomId, status) {
    const rooms = DataService.getRooms().map(r => {
      if (r.id === roomId) r.status = status;
      return r;
    });
    DataService.saveRooms(rooms);
  },

  /**
   * Cancel a booking
   */
  cancelBooking(bookingId, requestedBy = null) {
    const bookings = DataService.getBookings();
    const idx = bookings.findIndex(b => b.id === bookingId);
    if (idx === -1) return null;

    const booking = bookings[idx];
    const policy = this.getCancelPolicy(booking.checkIn);
    const refundAmount = (booking.totalAmount * policy.refundPct) / 100;

    bookings[idx] = {
      ...booking,
      status: 'Cancelled',
      cancelledAt: new Date().toISOString(),
      cancelledBy: requestedBy,
      refundAmount,
      refundPolicy: policy.type,
    };
    DataService.saveBookings(bookings);

    // Free the room
    this.updateRoomStatus(booking.roomId, 'Available');

    // Notify
    DataService.addNotification({
      userId: booking.guestId,
      type: 'booking_cancelled',
      title: 'Booking Cancelled',
      message: `Booking ${bookingId} cancelled. Refund: ₵${refundAmount.toLocaleString()} (${policy.label}).`,
      icon: 'bi-x-circle',
      color: 'icon-red',
    });

    return bookings[idx];
  },

  /**
   * Check-in a guest
   */
  checkIn(bookingId) {
    const bookings = DataService.getBookings();
    const idx = bookings.findIndex(b => b.id === bookingId);
    if (idx === -1) return null;
    bookings[idx].status = 'Checked-in';
    bookings[idx].actualCheckIn = new Date().toISOString();
    DataService.saveBookings(bookings);
    this.updateRoomStatus(bookings[idx].roomId, 'Occupied');

    DataService.addNotification({
      userId: bookings[idx].guestId,
      type: 'checkin',
      title: 'Check-In Successful',
      message: `Welcome! You are now checked in to Room ${bookings[idx].roomNumber}.`,
      icon: 'bi-door-open',
      color: 'icon-green',
    });

    return bookings[idx];
  },

  /**
   * Check-out a guest
   */
  checkOut(bookingId, extraCharges = 0) {
    const bookings = DataService.getBookings();
    const idx = bookings.findIndex(b => b.id === bookingId);
    if (idx === -1) return null;

    bookings[idx].status = 'Checked-out';
    bookings[idx].actualCheckOut = new Date().toISOString();
    bookings[idx].extraCharges = extraCharges;
    bookings[idx].finalTotal = bookings[idx].totalAmount + extraCharges;
    DataService.saveBookings(bookings);

    // Mark room as Dirty (triggers housekeeping)
    this.updateRoomStatus(bookings[idx].roomId, 'Dirty');

    // Create housekeeping task
    const hkLogs = DataService.getHKLogs();
    hkLogs.push({
      id: generateId('HK'),
      roomId: bookings[idx].roomId,
      roomNumber: bookings[idx].roomNumber,
      status: 'Dirty',
      priority: 'Normal',
      notes: `Post checkout cleaning required. Guest: ${bookings[idx].guestName}`,
      assignedTo: null,
      createdAt: new Date().toISOString(),
      completedAt: null,
    });
    DataService.saveHKLogs(hkLogs);

    DataService.addNotification({
      userId: bookings[idx].guestId,
      type: 'checkout',
      title: 'Check-Out Complete',
      message: `Thank you for staying at Velmora Diamond Hotel and Suites! Total: ₵${bookings[idx].finalTotal?.toLocaleString()}.`,
      icon: 'bi-house-check',
      color: 'icon-blue',
    });

    return bookings[idx];
  },

  /**
   * Extend stay
   */
  extendStay(bookingId, newCheckOut) {
    const bookings = DataService.getBookings();
    const idx = bookings.findIndex(b => b.id === bookingId);
    if (idx === -1) return { success: false, message: 'Booking not found' };

    const booking = bookings[idx];
    const isAvail = this.isRoomAvailable(booking.roomId, booking.checkOut, newCheckOut, bookingId);
    if (!isAvail) return { success: false, message: 'Room is already booked for those dates.' };

    const addNights = this.calcNights(booking.checkOut, newCheckOut);
    const addCost = addNights * booking.pricePerNight;

    bookings[idx].checkOut = newCheckOut;
    bookings[idx].nights = this.calcNights(booking.checkIn, newCheckOut);
    bookings[idx].totalAmount = booking.totalAmount + addCost;
    bookings[idx].extendedAt = new Date().toISOString();
    DataService.saveBookings(bookings);

    return { success: true, booking: bookings[idx], addCost };
  },

  /**
   * Reschedule booking
   */
  reschedule(bookingId, newCheckIn, newCheckOut) {
    const bookings = DataService.getBookings();
    const idx = bookings.findIndex(b => b.id === bookingId);
    if (idx === -1) return { success: false, message: 'Booking not found' };

    const booking = bookings[idx];
    const isAvail = this.isRoomAvailable(booking.roomId, newCheckIn, newCheckOut, bookingId);
    if (!isAvail) return { success: false, message: 'Room not available for new dates.' };

    const nights = this.calcNights(newCheckIn, newCheckOut);
    const newTotal = nights * booking.pricePerNight;
    const diff = newTotal - booking.totalAmount;

    bookings[idx].checkIn = newCheckIn;
    bookings[idx].checkOut = newCheckOut;
    bookings[idx].nights = nights;
    bookings[idx].totalAmount = newTotal;
    bookings[idx].rescheduledAt = new Date().toISOString();
    DataService.saveBookings(bookings);

    return { success: true, booking: bookings[idx], priceDiff: diff };
  },

  /**
   * Handle no-show
   */
  markNoShow(bookingId) {
    const bookings = DataService.getBookings();
    const idx = bookings.findIndex(b => b.id === bookingId);
    if (idx === -1) return null;
    bookings[idx].status = 'No-show';
    bookings[idx].noShowAt = new Date().toISOString();
    bookings[idx].penalty = bookings[idx].pricePerNight; // 1 night penalty
    DataService.saveBookings(bookings);
    this.updateRoomStatus(bookings[idx].roomId, 'Available');
    return bookings[idx];
  },
};

// ============================================================
// FORMAT HELPERS
// ============================================================

function formatCurrency(amount) {
  return `₵${Number(amount).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDateDisplay(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-GH', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatDateTime(isoStr) {
  if (!isoStr) return '—';
  return new Date(isoStr).toLocaleString('en-GH', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function getStatusBadge(status) {
  const map = {
    'Available': 'badge-available',
    'Booked': 'badge-booked',
    'Occupied': 'badge-occupied',
    'Maintenance': 'badge-maintenance',
    'Dirty': 'badge-dirty',
    'Cleaning': 'badge-cleaning',
    'Checked-in': 'badge-checkedin',
    'Checked-out': 'badge-checkedout',
    'Cancelled': 'badge-cancelled',
    'No-show': 'badge-cancelled',
    'Pending': 'badge-pending',
    'Paid': 'badge-available',
  };
  return `<span class="status-badge ${map[status] || 'badge-pending'}"><span class="dot"></span>${status}</span>`;
}

// ============================================================
// INIT
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  seedDefaultData();
});