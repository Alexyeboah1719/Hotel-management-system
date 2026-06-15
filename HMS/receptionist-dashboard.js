/**
 * AURUM GRAND — Receptionist Dashboard Logic
 * Front desk operations: check-in, check-out, room management, walk-in bookings
 */

let currentSession = null;
const defaultPrices = { Standard: 850, Deluxe: 1450, Family: 2100, 'Business Suite': 3200 };

// ============================================================
// UTILITY FUNCTIONS
// ============================================================
function generateId(prefix = 'ID') {
  return `${prefix}${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).substr(2, 4).toUpperCase()}`;
}

function formatCurrency(amount) {
  return '₵' + Number(amount).toLocaleString('en-GH');
}

function formatDateDisplay(dateStr) {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-GH', { day: 'numeric', month: 'short', year: 'numeric' });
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

function getRoomAmenities(type) {
  const extras = {
    Standard: ['WiFi', 'Smart TV', 'Breakfast', 'AC', 'Queen Bed'],
    Deluxe: ['WiFi', 'Smart TV', 'Minibar', 'Breakfast', 'AC', 'King Bed'],
    Family: ['WiFi', 'Smart TV', 'Breakfast', 'AC', 'Minibar', 'Family Dining', 'Kids Amenities', '2 Queen Beds'],
    'Business Suite': ['WiFi', 'Smart TV', 'Office', 'Breakfast', 'AC', 'King Bed'],
  };
  return extras[type] || [];
}

function getDefaultRoomImage(type) {
  const images = {
    Standard: 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80',
    Deluxe: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80',
    Family: 'https://images.unsplash.com/photo-1566665797739-1674de7a421a?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80',
    'Business Suite': 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80',
  };
  return images[type] || images['Standard'];
}

// ============================================================
// INIT
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  currentSession = requireAnyRole([ROLES.RECEPTIONIST, ROLES.MANAGER]);
  if (!currentSession) return;

  initSidebar();
  renderUserInSidebar(currentSession);
  NotifService.renderBell(currentSession.id);

  renderOverview();
  initWalkInDates();
  loadArrivals();
  loadDepartures();
  renderRoomsTable();
  renderAllBookings();

  document.querySelector('.sidebar-link.active').dataset.section = 'sec-overview';

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.notif-bell') && !e.target.closest('.notif-dropdown')) {
      document.querySelector('.notif-dropdown')?.classList.remove('show');
    }
  });

  // Walk-in date listeners
  document.getElementById('wiCheckIn').addEventListener('change', () => {
    document.getElementById('wiCheckOut').min = document.getElementById('wiCheckIn').value;
    loadWalkInRooms();
    updateWalkInPrice();
  });
  document.getElementById('wiCheckOut').addEventListener('change', () => { loadWalkInRooms(); updateWalkInPrice(); });
  document.getElementById('wiRoom').addEventListener('change', updateWalkInPrice);
});

// ============================================================
// OVERVIEW
// ============================================================
function renderOverview() {
  const rooms = DataService.getRooms();
  const bookings = DataService.getBookings();
  const today = new Date().toISOString().split('T')[0];

  const todayArrivals = bookings.filter(b => b.checkIn === today && b.status === 'Booked').length;
  const todayDepartures = bookings.filter(b => b.checkOut === today && b.status === 'Checked-in').length;
  const availRooms = rooms.filter(r => r.status === 'Available').length;
  const occupied = rooms.filter(r => r.status === 'Occupied').length;
  const dirtyRooms = rooms.filter(r => r.status === 'Dirty').length;

  document.getElementById('rdTodayArrivals').textContent = todayArrivals;
  document.getElementById('rdTodayDepartures').textContent = todayDepartures;
  document.getElementById('rdAvailRooms').textContent = availRooms;
  document.getElementById('rdOccupied').textContent = occupied;

  // Room grid
  const grid = document.getElementById('rdRoomGrid');
  if (rooms.length === 0) { grid.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i class="bi bi-building"></i></div><div class="empty-state-title">No rooms yet</div></div>'; return; }

  const statusGroups = {};
  rooms.forEach(r => { if (!statusGroups[r.status]) statusGroups[r.status] = 0; statusGroups[r.status]++; });

  grid.innerHTML = `
    <div class="d-flex flex-wrap gap-2 mb-3">
      ${Object.entries(statusGroups).map(([s, n]) => `<span class="status-badge ${getStatusClass(s)} me-1"><span class="dot"></span>${s}: ${n}</span>`).join('')}
    </div>
    <div class="row g-2">
      ${rooms.slice(0, 24).map(r => `
        <div class="col-4 col-md-3 col-lg-2">
          <div class="room-grid-card text-center" title="Room ${r.roomNumber} — ${r.type}" style="background: linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.7) 100%), url('${r.image || getDefaultRoomImage(r.type)}') center center / cover no-repeat; min-height: 120px; display: flex; flex-direction: column; justify-content: flex-end; color: white;">
            <div class="room-number" style="font-size:1rem; text-shadow: 0 1px 3px rgba(0,0,0,0.5);">${r.roomNumber}</div>
            <div class="text-xs" style="text-shadow: 0 1px 3px rgba(0,0,0,0.5);">${r.type.split(' ')[0]}</div>
            <span class="status-badge ${getStatusClass(r.status)} mt-1" style="font-size:0.6rem; align-self: center;"><span class="dot"></span>${r.status}</span>
          </div>
        </div>`).join('')}
      ${rooms.length > 24 ? `<div class="col-12 text-center text-muted small">+${rooms.length - 24} more rooms</div>` : ''}
    </div>`;

  // Attention section
  const attention = document.getElementById('rdAttention');
  const dirty = rooms.filter(r => r.status === 'Dirty');
  const maintenance = rooms.filter(r => r.status === 'Maintenance');
  const noShows = bookings.filter(b => b.status === 'Booked' && new Date(b.checkIn) < new Date() && b.checkIn < today);

  if (dirty.length === 0 && maintenance.length === 0 && noShows.length === 0) {
    attention.innerHTML = `<div class="text-center py-4"><i class="bi bi-check-circle text-success fs-3"></i><div class="text-muted small mt-2">All clear! No issues.</div></div>`;
  } else {
    attention.innerHTML = `
      ${dirty.length > 0 ? `<div class="d-flex gap-2 align-items-start p-2 mb-2 rounded" style="background:rgba(155,89,182,0.08)">
        <i class="bi bi-exclamation-triangle text-warning mt-1"></i>
        <div class="small">
          <strong>${dirty.length}</strong> room(s) need cleaning
          <div class="text-muted">${dirty.map(r => `Room ${r.roomNumber}`).join(', ')}</div>
          <a href="housekeeping-dashboard.html" class="text-gold">Go to Housekeeping →</a>
        </div>
      </div>` : ''}
      ${maintenance.length > 0 ? `<div class="d-flex gap-2 align-items-center p-2 mb-2 rounded" style="background:rgba(243,156,18,0.08)">
        <i class="bi bi-tools text-warning"></i>
        <div class="small"><strong>${maintenance.length}</strong> room(s) under maintenance</div>
      </div>` : ''}
      ${noShows.length > 0 ? `<div class="d-flex gap-2 align-items-center p-2 mb-2 rounded" style="background:rgba(231,76,60,0.08)">
        <i class="bi bi-person-x text-danger"></i>
        <div class="small"><strong>${noShows.length}</strong> possible no-show(s)</div>
        ${noShows.map(b => `<div class="small text-muted">${b.id} — ${b.guestName}</div>`).join('')}
      </div>` : ''}`;
  }
}

function getStatusClass(status) {
  const map = { Available: 'badge-available', Booked: 'badge-booked', Occupied: 'badge-occupied', Maintenance: 'badge-maintenance', Dirty: 'badge-dirty', Cleaning: 'badge-cleaning' };
  return map[status] || 'badge-pending';
}

// ============================================================
// ARRIVALS
// ============================================================
function loadArrivals() {
  const dateEl = document.getElementById('arrivalDate');
  if (!dateEl.value) dateEl.value = new Date().toISOString().split('T')[0];
  const date = dateEl.value;
  const arrivals = DataService.getBookings().filter(b => b.checkIn === date && ['Booked', 'Checked-in'].includes(b.status));
  document.getElementById('arrivalCount').textContent = `${arrivals.length} arrival(s)`;

  const container = document.getElementById('arrivalsList');
  if (arrivals.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-state-icon"><i class="bi bi-calendar-check"></i></div><div class="empty-state-title">No arrivals for ${formatDateDisplay(date)}</div></div>`;
    return;
  }
  container.innerHTML = arrivals.map(b => `
    <div class="booking-card mb-3">
      <div class="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-2">
        <div>
          <div class="booking-id">${b.id}</div>
          <div class="booking-guest fs-6">${b.guestName}</div>
          <div class="text-muted small"><i class="bi bi-telephone me-1"></i>${b.guestPhone || '—'} · <i class="bi bi-envelope me-1"></i>${b.guestEmail || '—'}</div>
        </div>
        ${getStatusBadge(b.status)}
      </div>
      <div class="row g-2 mb-3">
        <div class="col-6 col-md-2"><div class="text-xs text-muted fw-600">Room</div><div class="small fw-600">${b.roomNumber} (${b.roomType})</div></div>
        <div class="col-6 col-md-2"><div class="text-xs text-muted fw-600">Nights</div><div class="small fw-600">${b.nights}</div></div>
        <div class="col-6 col-md-2"><div class="text-xs text-muted fw-600">Check-Out</div><div class="small fw-600">${formatDateDisplay(b.checkOut)}</div></div>
        <div class="col-6 col-md-2"><div class="text-xs text-muted fw-600">Total</div><div class="small fw-600 text-gold">${formatCurrency(b.totalAmount)}</div></div>
        <div class="col-6 col-md-2"><div class="text-xs text-muted fw-600">Payment</div><div class="small fw-600">${b.paymentMethod}</div></div>
        <div class="col-6 col-md-2"><div class="text-xs text-muted fw-600">Type</div><div class="small fw-600">${b.bookingType}</div></div>
      </div>
      ${b.notes ? `<div class="text-muted small mb-2"><i class="bi bi-chat-left-text me-1"></i>${b.notes}</div>` : ''}
      <div class="d-flex gap-2 flex-wrap">
        ${b.status === 'Booked' ? `<button class="btn btn-sm btn-gold" onclick="doCheckIn('${b.id}')"><i class="bi bi-door-open me-1"></i>Check In</button>` : ''}
        ${b.status === 'Checked-in' ? `<span class="text-success small fw-600"><i class="bi bi-check-circle me-1"></i>Already Checked In</span>` : ''}
        <button class="btn btn-sm btn-outline-gold" onclick="markNoShow('${b.id}')"><i class="bi bi-person-x me-1"></i>No-Show</button>
      </div>
    </div>`).join('');
}

function doCheckIn(bookingId) {
  if (!confirm('Confirm check-in for this guest?')) return;
  const booking = BookingEngine.checkIn(bookingId);
  if (booking) {
    ToastService.show('Checked In!', `${booking.guestName} checked into Room ${booking.roomNumber}.`, 'success');
    loadArrivals();
    renderOverview();
    renderAllBookings();
    NotifService.renderBell(currentSession.id);
  }
}

function markNoShow(bookingId) {
  if (!confirm('Mark this booking as No-Show? The room will be released and a penalty applied.')) return;
  const b = BookingEngine.markNoShow(bookingId);
  if (b) {
    ToastService.show('No-Show Recorded', `Booking ${bookingId} marked as no-show. Penalty: ${formatCurrency(b.penalty)}`, 'warning');
    loadArrivals();
    renderOverview();
  }
}

// ============================================================
// DEPARTURES
// ============================================================
function loadDepartures() {
  const dateEl = document.getElementById('departureDate');
  if (!dateEl.value) dateEl.value = new Date().toISOString().split('T')[0];
  const date = dateEl.value;
  const departures = DataService.getBookings().filter(b => b.checkOut === date && b.status === 'Checked-in');
  document.getElementById('departureCount').textContent = `${departures.length} departure(s)`;

  const container = document.getElementById('departuresList');
  if (departures.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-state-icon"><i class="bi bi-calendar"></i></div><div class="empty-state-title">No departures for ${formatDateDisplay(date)}</div></div>`;
    return;
  }
  container.innerHTML = departures.map(b => `
    <div class="booking-card mb-3">
      <div class="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-2">
        <div>
          <div class="booking-id">${b.id}</div>
          <div class="booking-guest fs-6">${b.guestName}</div>
          <div class="text-muted small"><i class="bi bi-telephone me-1"></i>${b.guestPhone || '—'}</div>
        </div>
        ${getStatusBadge(b.status)}
      </div>
      <div class="row g-2 mb-3">
        <div class="col-6 col-md-3"><div class="text-xs text-muted fw-600">Room</div><div class="small fw-600">${b.roomNumber} (${b.roomType})</div></div>
        <div class="col-6 col-md-3"><div class="text-xs text-muted fw-600">Check-In</div><div class="small fw-600">${formatDateDisplay(b.checkIn)}</div></div>
        <div class="col-6 col-md-3"><div class="text-xs text-muted fw-600">Nights</div><div class="small fw-600">${b.nights}</div></div>
        <div class="col-6 col-md-3"><div class="text-xs text-muted fw-600">Total</div><div class="small fw-600 text-gold">${formatCurrency(b.totalAmount)}</div></div>
      </div>
      <button class="btn btn-sm btn-gold" onclick="openCheckOut('${b.id}')"><i class="bi bi-box-arrow-up me-1"></i>Process Check-Out</button>
    </div>`).join('');
}

function openCheckOut(bookingId) {
  const b = DataService.getBookings().find(bk => bk.id === bookingId);
  if (!b) return;

  document.getElementById('checkoutModalBody').innerHTML = `
    <div class="bill-receipt mb-4">
      <div class="bill-header">
        <div class="text-gold fs-4"><i class="bi bi-diamond-fill"></i></div>
        <div class="fw-bold font-display fs-5 text-navy">Velmora Diamond Hotel and Suites</div>
        <div class="text-muted small">Final Bill — ${b.id}</div>
      </div>
      <div class="bill-line"><span>Guest</span><span class="fw-600">${b.guestName}</span></div>
      <div class="bill-line"><span>Room ${b.roomNumber}</span><span>${b.roomType}</span></div>
      <div class="bill-line"><span>Check-In</span><span>${formatDateDisplay(b.checkIn)}</span></div>
      <div class="bill-line"><span>Check-Out</span><span>${formatDateDisplay(b.checkOut)} (Today)</span></div>
      <div class="bill-line"><span>${b.nights} nights × ${formatCurrency(b.pricePerNight)}</span><span>${formatCurrency(b.totalAmount)}</span></div>
      <div class="mb-3 mt-3">
        <label class="form-label">Extra Charges (Damages / Room Service)</label>
        <div class="input-group">
          <span class="input-group-text">₵</span>
          <input type="number" class="form-control" id="extraCharges" value="0" min="0" placeholder="0.00" oninput="updateBillTotal(${b.totalAmount})" />
        </div>
      </div>
      <div class="bill-line total" id="billTotal">
        <span>TOTAL DUE</span><span>${formatCurrency(b.totalAmount)}</span>
      </div>
      <div class="mt-2 small text-muted"><i class="bi bi-info-circle me-1"></i>Room will be marked Dirty and sent to housekeeping automatically.</div>
    </div>`;

  document.getElementById('confirmCheckoutBtn').onclick = () => confirmCheckOut(bookingId);
  new bootstrap.Modal(document.getElementById('checkoutModal')).show();
}

function updateBillTotal(base) {
  const extra = parseFloat(document.getElementById('extraCharges').value) || 0;
  document.getElementById('billTotal').innerHTML = `<span>TOTAL DUE</span><span class="fw-700">${formatCurrency(base + extra)}</span>`;
}

function confirmCheckOut(bookingId) {
  const extra = parseFloat(document.getElementById('extraCharges').value) || 0;
  const booking = BookingEngine.checkOut(bookingId, extra);
  bootstrap.Modal.getInstance(document.getElementById('checkoutModal'))?.hide();
  if (booking) {
    ToastService.show('Checked Out!', `${booking.guestName} checked out. Total: ${formatCurrency(booking.finalTotal)}`, 'success');
    loadDepartures();
    renderOverview();
    renderAllBookings();
    NotifService.renderBell(currentSession.id);
  }
}

// ============================================================
// ROOM MANAGEMENT
// ============================================================
function renderRoomsTable() {
  try {
    const search = document.getElementById('roomSearch')?.value?.toLowerCase() || '';
    const typeF = document.getElementById('roomTypeFilter')?.value || '';
    const statusF = document.getElementById('roomStatusFilter')?.value || '';

    let rooms = DataService.getRooms() || [];
    rooms = rooms.filter(r => {
      if (!r) return false;
      const matchSearch = r.roomNumber?.includes(search) || r.type?.toLowerCase()?.includes(search) || false;
      const matchType = !typeF || r.type === typeF;
      const matchStatus = !statusF || r.status === statusF;
      return matchSearch && matchType && matchStatus;
    });

    const tbody = document.getElementById('roomsTableBody');
    if (!tbody) return;
    
    if (rooms.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-muted">No rooms found</td></tr>`;
      return;
    }
    tbody.innerHTML = rooms.map(r => {
      if (!r) return '';
      return `
    <tr>
      <td class="fw-600">${r.roomNumber || '—'}</td>
      <td>${r.type || '—'}</td>
      <td>Floor ${r.floor || '—'}</td>
      <td class="text-gold fw-600">${formatCurrency(r.price || 0)}</td>
      <td>${getStatusBadge(r.status || 'Pending')}</td>
      <td>
        <div class="d-flex gap-1 flex-wrap">
          <button class="btn btn-sm btn-outline-gold" onclick="openEditRoom('${r.id}')"><i class="bi bi-pencil"></i></button>
          <select class="form-select form-select-sm" style="width:110px" onchange="quickStatusChange('${r.id}',this.value)">
            <option value="">Status...</option>
            <option ${r.status === 'Available' ? 'selected' : ''}>Available</option>
            <option ${r.status === 'Maintenance' ? 'selected' : ''}>Maintenance</option>
            <option ${r.status === 'Dirty' ? 'selected' : ''}>Dirty</option>
          </select>
          <button class="btn btn-sm btn-outline-danger" onclick="deleteRoom('${r.id}')"><i class="bi bi-trash"></i></button>
        </div>
      </td>
    </tr>`;
    }).join('');
  } catch (err) {
    console.error('Error in renderRoomsTable:', err);
    const tbody = document.getElementById('roomsTableBody');
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-danger">Error loading rooms: ${err.message}</td></tr>`;
    }
  }
}

function quickStatusChange(roomId, status) {
  if (!status) return;
  const rooms = DataService.getRooms().map(r => { if (r.id === roomId) r.status = status; return r; });
  DataService.saveRooms(rooms);
  ToastService.show('Status Updated', `Room status changed to ${status}.`, 'success');
  renderRoomsTable();
  renderOverview();
}

function openAddRoom() {
  document.getElementById('roomModalTitle').textContent = 'Add New Room';
  document.getElementById('editRoomId').value = '';
  document.getElementById('roomForm').reset();
  document.getElementById('rmImageBase64').value = '';
  document.getElementById('roomImagePreview').style.display = 'none';
  document.getElementById('roomImagePreviewImg').src = '';
  // Clear all amenities checkboxes
  document.querySelectorAll('[id^="amenity"]').forEach(cb => cb.checked = false);
  new bootstrap.Modal(document.getElementById('roomModal')).show();
}

function previewRoomImage(input) {
  if (input.files && input.files[0]) {
    const reader = new FileReader();
    reader.onload = function(e) {
      document.getElementById('rmImageBase64').value = e.target.result;
      document.getElementById('roomImagePreviewImg').src = e.target.result;
      document.getElementById('roomImagePreview').style.display = 'block';
    };
    reader.readAsDataURL(input.files[0]);
  }
}

function openEditRoom(roomId) {
  const room = DataService.getRooms().find(r => r.id === roomId);
  if (!room) return;
  document.getElementById('roomModalTitle').textContent = `Edit Room ${room.roomNumber}`;
  document.getElementById('editRoomId').value = room.id;
  document.getElementById('rmNumber').value = room.roomNumber;
  document.getElementById('rmFloor').value = room.floor;
  document.getElementById('rmType').value = room.type;
  document.getElementById('rmPrice').value = room.price;
  document.getElementById('rmGuests').value = room.maxGuests;
  document.getElementById('rmStatus').value = room.status;
  document.getElementById('rmImageBase64').value = room.image || '';
  document.getElementById('rmDesc').value = room.description || '';
  // Set amenities checkboxes
  const amenities = room.amenities || [];
  document.querySelectorAll('[id^="amenity"]').forEach(cb => {
    cb.checked = amenities.includes(cb.value);
  });
  if (room.image) {
    document.getElementById('roomImagePreviewImg').src = room.image;
    document.getElementById('roomImagePreview').style.display = 'block';
  } else {
    document.getElementById('roomImagePreview').style.display = 'none';
  }
  new bootstrap.Modal(document.getElementById('roomModal')).show();
}

function autoFillRoomPrice() {
  const type = document.getElementById('rmType').value;
  if (defaultPrices[type] && !document.getElementById('editRoomId').value) {
    document.getElementById('rmPrice').value = defaultPrices[type];
  }
}

function saveRoom(e) {
  e.preventDefault();
  const id = document.getElementById('editRoomId').value;
  // Collect checked amenities
  const amenities = [];
  document.querySelectorAll('[id^="amenity"]:checked').forEach(cb => {
    amenities.push(cb.value);
  });
  
  const roomData = {
    roomNumber: document.getElementById('rmNumber').value.trim(),
    floor: parseInt(document.getElementById('rmFloor').value),
    type: document.getElementById('rmType').value,
    price: parseFloat(document.getElementById('rmPrice').value),
    maxGuests: parseInt(document.getElementById('rmGuests').value),
    status: document.getElementById('rmStatus').value,
    image: document.getElementById('rmImageBase64').value || getDefaultRoomImage(document.getElementById('rmType').value),
    description: document.getElementById('rmDesc').value.trim(),
    amenities: amenities,
  };

  console.log('Saving room data:', roomData);
  
  let rooms = DataService.getRooms();
  console.log('Current rooms count:', rooms.length);
  
  if (id) {
    rooms = rooms.map(r => r.id === id ? { ...r, ...roomData } : r);
    ToastService.show('Room Updated', `Room ${roomData.roomNumber} has been updated.`, 'success');
  } else {
    const existing = rooms.find(r => r.roomNumber === roomData.roomNumber);
    if (existing) { ToastService.show('Duplicate', 'Room number already exists.', 'error'); return; }
    const newRoom = { id: generateId('RM'), ...roomData, createdAt: new Date().toISOString() };
    console.log('New room:', newRoom);
    rooms.push(newRoom);
    ToastService.show('Room Added', `Room ${roomData.roomNumber} added successfully.`, 'success');
  }

  console.log('Total rooms after save:', rooms.length);
  DataService.saveRooms(rooms);
  
  // Verify save
  const savedRooms = DataService.getRooms();
  console.log('Rooms in storage after save:', savedRooms.length);
  
  bootstrap.Modal.getInstance(document.getElementById('roomModal'))?.hide();
  renderRoomsTable();
  renderOverview();
}

function deleteRoom(roomId) {
  const room = DataService.getRooms().find(r => r.id === roomId);
  if (!room) return;
  const hasActive = DataService.getBookings().some(b => b.roomId === roomId && ['Booked', 'Checked-in'].includes(b.status));
  if (hasActive) { ToastService.show('Cannot Delete', 'This room has active bookings.', 'error'); return; }
  if (!confirm(`Delete Room ${room.roomNumber}? This action cannot be undone.`)) return;
  DataService.saveRooms(DataService.getRooms().filter(r => r.id !== roomId));
  ToastService.show('Room Deleted', `Room ${room.roomNumber} removed.`, 'info');
  renderRoomsTable();
  renderOverview();
}

// ============================================================
// ALL BOOKINGS
// ============================================================
function renderAllBookings() {
  const search = document.getElementById('bkSearch')?.value?.toLowerCase() || '';
  const statusF = document.getElementById('bkStatusFilter')?.value || '';

  let bookings = DataService.getBookings().filter(b => {
    const matchSearch = b.guestName.toLowerCase().includes(search) || b.id.toLowerCase().includes(search) || b.roomNumber.includes(search);
    const matchStatus = !statusF || b.status === statusF;
    return matchSearch && matchStatus;
  }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const tbody = document.getElementById('allBookingsBody');
  if (bookings.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-muted">No bookings found</td></tr>`;
    return;
  }
  tbody.innerHTML = bookings.map(b => `
    <tr>
      <td><span class="booking-id">${b.id}</span></td>
      <td>
        <div class="fw-600 small">${b.guestName}</div>
        <div class="text-muted" style="font-size:0.72rem">${b.guestEmail || ''}</div>
      </td>
      <td><div class="fw-600 small">${b.roomNumber}</div><div class="text-muted" style="font-size:0.72rem">${b.roomType}</div></td>
      <td class="small">${formatDateDisplay(b.checkIn)}</td>
      <td class="small">${formatDateDisplay(b.checkOut)}</td>
      <td class="fw-600 small text-gold">${formatCurrency(b.totalAmount)}</td>
      <td>${getStatusBadge(b.status)}</td>
      <td>
        <div class="d-flex gap-1 flex-wrap">
          ${b.status === 'Booked' ? `<button class="btn btn-sm btn-gold" onclick="doCheckIn('${b.id}');renderAllBookings()">Check-In</button>` : ''}
          ${b.status === 'Checked-in' ? `<button class="btn btn-sm btn-outline-gold" onclick="openCheckOut('${b.id}')">Check-Out</button>` : ''}
          ${['Booked', 'Checked-in'].includes(b.status) ? `<button class="btn btn-sm btn-outline-danger" onclick="receptionCancelBooking('${b.id}')"><i class="bi bi-x"></i></button>` : ''}
        </div>
      </td>
    </tr>`).join('');
}

function receptionCancelBooking(bookingId) {
  if (!confirm('Cancel this booking? A refund will be processed per policy.')) return;
  const result = BookingEngine.cancelBooking(bookingId, currentSession.id);
  if (result) {
    ToastService.show('Booking Cancelled', `Refund: ${formatCurrency(result.refundAmount)}`, 'info');
    renderAllBookings();
    renderOverview();
  }
}

// ============================================================
// WALK-IN BOOKING
// ============================================================
function initWalkInDates() {
  const today = new Date().toISOString().split('T')[0];
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  document.getElementById('wiCheckIn').min = today;
  document.getElementById('wiCheckIn').value = today;
  document.getElementById('wiCheckOut').min = today;
  document.getElementById('wiCheckOut').value = tomorrow.toISOString().split('T')[0];
}

function loadWalkInRooms() {
  const checkIn = document.getElementById('wiCheckIn').value;
  const checkOut = document.getElementById('wiCheckOut').value;
  const type = document.getElementById('wiType').value;

  const roomSelect = document.getElementById('wiRoom');
  const preview = document.getElementById('wiAvailableRooms');

  if (!checkIn || !checkOut || !type) {
    roomSelect.innerHTML = '<option value="">Select dates & type first</option>';
    preview.innerHTML = `<div class="empty-state"><div class="empty-state-icon"><i class="bi bi-door-open"></i></div><div class="empty-state-title">Select dates and type</div></div>`;
    return;
  }

  if (new Date(checkOut) <= new Date(checkIn)) {
    roomSelect.innerHTML = '<option value="">Invalid dates</option>';
    return;
  }

  const available = BookingEngine.getAvailableRooms(checkIn, checkOut, type);
  roomSelect.innerHTML = available.length === 0
    ? '<option value="">No available rooms for these dates</option>'
    : `<option value="">Choose a room...</option>` + available.map(r => `<option value="${r.id}">${r.roomNumber} — ${r.type} — ${formatCurrency(r.price)}/night</option>`).join('');

  preview.innerHTML = available.length === 0
    ? `<div class="empty-state"><div class="empty-state-icon"><i class="bi bi-building-x"></i></div><div class="empty-state-title">No rooms available</div><p class="text-muted small">No ${type} rooms available for selected dates.</p></div>`
    : `<div class="small text-muted mb-2"><i class="bi bi-check-circle text-success me-1"></i>${available.length} room(s) available</div>` +
      available.map(r => `
        <div class="availability-card mb-2">
          <div class="d-flex gap-3">
            <div style="width: 80px; height: 60px; border-radius: 6px; overflow: hidden; flex-shrink: 0;">
              <img src="${r.image || getDefaultRoomImage(r.type)}" style="width: 100%; height: 100%; object-fit: cover;" alt="${r.type}">
            </div>
            <div class="flex-grow-1">
              <div class="d-flex justify-content-between align-items-center">
                <div><div class="room-number">Room ${r.roomNumber}</div><div class="room-type-tag">${r.type} · Floor ${r.floor}</div></div>
                <div class="text-end"><div class="room-price">${formatCurrency(r.price)}/night</div></div>
              </div>
            </div>
          </div>
        </div>`).join('');
}

function updateWalkInPrice() {
  const checkIn = document.getElementById('wiCheckIn').value;
  const checkOut = document.getElementById('wiCheckOut').value;
  const roomId = document.getElementById('wiRoom').value;
  const summary = document.getElementById('wiPriceSummary');

  if (!checkIn || !checkOut || !roomId) { summary.classList.add('d-none'); return; }

  const room = DataService.getRooms().find(r => r.id === roomId);
  if (!room) { summary.classList.add('d-none'); return; }

  const nights = BookingEngine.calcNights(checkIn, checkOut);
  const total = nights * room.price;

  summary.classList.remove('d-none');
  summary.innerHTML = `
    <div class="bill-line"><span>Room ${room.roomNumber} (${room.type})</span><span></span></div>
    <div class="bill-line"><span>${nights} nights × ${formatCurrency(room.price)}</span><span>${formatCurrency(total)}</span></div>
    <div class="bill-line total"><span>Total</span><span>${formatCurrency(total)}</span></div>`;
}

async function handleWalkIn(e) {
  e.preventDefault();
  const first = document.getElementById('wiFirst').value.trim();
  const last = document.getElementById('wiLast').value.trim();
  const email = document.getElementById('wiEmail').value.trim();
  const phone = document.getElementById('wiPhone').value.trim();
  const checkIn = document.getElementById('wiCheckIn').value;
  const checkOut = document.getElementById('wiCheckOut').value;
  const roomId = document.getElementById('wiRoom').value;
  const payment = document.getElementById('wiPayment').value;
  const notes = document.getElementById('wiNotes').value.trim();

  if (!roomId) { ToastService.show('Select Room', 'Please select an available room.', 'warning'); return; }
  if (!BookingEngine.isRoomAvailable(roomId, checkIn, checkOut)) {
    ToastService.show('Room Taken', 'This room is no longer available.', 'error');
    return;
  }

  const btn = e.target.querySelector('button[type="submit"]');
  btn.disabled = true; btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Processing...';
  await new Promise(r => setTimeout(r, 1000));

  const room = DataService.getRooms().find(r => r.id === roomId);
  const nights = BookingEngine.calcNights(checkIn, checkOut);
  const total = nights * room.price;

  const booking = BookingEngine.createBooking({
    guestId: null,
    guestName: `${first} ${last}`,
    guestEmail: email,
    guestPhone: phone,
    roomId: room.id,
    roomNumber: room.roomNumber,
    roomType: room.type,
    checkIn,
    checkOut,
    nights,
    pricePerNight: room.price,
    totalAmount: total,
    amountPaid: payment === 'Cash' ? 0 : total,
    paymentMethod: payment,
    paymentStatus: payment === 'Cash' ? 'Pending' : 'Paid',
    bookingType: 'Walk-in',
    status: 'Checked-in',
    notes,
    cancelPolicy: 'no-refund',
  });

  // Immediately mark occupied for walk-in
  BookingEngine.updateRoomStatus(room.id, 'Occupied');

  btn.disabled = false; btn.innerHTML = '<i class="bi bi-check-circle me-2"></i>Create Walk-In Booking';
  ToastService.show('Walk-In Created!', `${first} ${last} checked in to Room ${room.roomNumber}. ID: ${booking.id}`, 'success', 6000);

  e.target.reset();
  document.getElementById('wiPriceSummary').classList.add('d-none');
  initWalkInDates();
  renderOverview();
  renderAllBookings();
  setActiveNav('sec-allbookings');
}