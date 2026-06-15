/**
 * Velmora Diamond Hotel and Suites — Manager/Admin Dashboard Logic
 * Reports, staff management, room control, housekeeping overview
 */

let currentSession = null;
const mgDefaultPrices = { Standard: 850, Deluxe: 1450, Family: 2100, 'Business Suite': 3200 };

// ============================================================
// INIT
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  currentSession = requireAuth(ROLES.MANAGER);
  if (!currentSession) return;

  initSidebar();
  renderUserInSidebar(currentSession);
  NotifService.renderBell(currentSession.id);

  renderOverview();
  renderReports();
  renderMgBookings();
  renderMgRooms();
  renderStaffTable();
  renderPricingForm();
  renderHousekeepingOverview();

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.notif-bell') && !e.target.closest('.notif-dropdown')) {
      document.querySelector('.notif-dropdown')?.classList.remove('show');
    }
  });
});

// ============================================================
// OVERVIEW
// ============================================================
function renderOverview() {
  const bookings = DataService.getBookings();
  const rooms = DataService.getRooms();
  const staff = DataService.getStaff().filter(s => s.role !== ROLES.GUEST);

  const totalRevenue = bookings
    .filter(b => !['Cancelled', 'No-show'].includes(b.status))
    .reduce((sum, b) => sum + (b.totalAmount || 0), 0);

  const occupied = rooms.filter(r => r.status === 'Occupied').length;
  const available = rooms.filter(r => r.status === 'Available').length;
  const maintenance = rooms.filter(r => r.status === 'Maintenance').length;
  const cancellations = bookings.filter(b => b.status === 'Cancelled').length;
  const occupancyRate = rooms.length > 0 ? Math.round((occupied / rooms.length) * 100) : 0;

  document.getElementById('mgRevenue').textContent = formatCurrency(totalRevenue);
  document.getElementById('mgTotalBookings').textContent = bookings.length;
  document.getElementById('mgOccupancyRate').textContent = `${occupancyRate}%`;
  document.getElementById('mgTotalStaff').textContent = staff.length;
  document.getElementById('mgAvailRooms').textContent = available;
  document.getElementById('mgOccupied').textContent = occupied;
  document.getElementById('mgMaintenance').textContent = maintenance;
  document.getElementById('mgCancellations').textContent = cancellations;

  // Revenue by room type
  const typeRevenue = {};
  bookings.filter(b => !['Cancelled', 'No-show'].includes(b.status)).forEach(b => {
    typeRevenue[b.roomType] = (typeRevenue[b.roomType] || 0) + (b.totalAmount || 0);
  });
  const maxRev = Math.max(...Object.values(typeRevenue), 1);
  const revenueByType = document.getElementById('revenueByType');
  if (Object.keys(typeRevenue).length === 0) {
    revenueByType.innerHTML = '<div class="text-center text-muted py-3">No revenue data yet</div>';
  } else {
    revenueByType.innerHTML = Object.entries(typeRevenue).map(([type, rev]) => `
      <div class="mb-3">
        <div class="d-flex justify-content-between mb-1">
          <span class="small fw-600">${type}</span>
          <span class="small text-gold fw-600">${formatCurrency(rev)}</span>
        </div>
        <div class="timeline-bar"><div class="timeline-fill" style="width:${Math.round((rev/maxRev)*100)}%"></div></div>
      </div>`).join('');
  }

  // Recent bookings
  const recent = [...bookings].sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 6);
  document.getElementById('recentBookingsBody').innerHTML = recent.map(b => `
    <tr>
      <td><span class="booking-id">${b.id}</span></td>
      <td class="small fw-600">${b.guestName}</td>
      <td class="small">${b.roomNumber}</td>
      <td class="small text-gold fw-600">${formatCurrency(b.totalAmount)}</td>
      <td>${getStatusBadge(b.status)}</td>
    </tr>`).join('');
}

// ============================================================
// REPORTS
// ============================================================
function renderReports() {
  const bookings = DataService.getBookings();
  const rooms = DataService.getRooms();

  const totalRevenue = bookings
    .filter(b => !['Cancelled', 'No-show'].includes(b.status))
    .reduce((s, b) => s + (b.totalAmount || 0), 0);
  const occupied = rooms.filter(r => r.status === 'Occupied').length;
  const occupancyRate = rooms.length > 0 ? Math.round((occupied / rooms.length) * 100) : 0;

  document.getElementById('rptRevenue').textContent = formatCurrency(totalRevenue);
  document.getElementById('rptBookings').textContent = bookings.length;
  document.getElementById('rptOccupancy').textContent = `${occupancyRate}%`;

  // Bookings by Status
  const byStatus = {};
  bookings.forEach(b => { byStatus[b.status] = (byStatus[b.status] || 0) + 1; });
  const totalB = bookings.length || 1;
  document.getElementById('rptByStatus').innerHTML = Object.entries(byStatus).map(([status, count]) => `
    <div class="mb-3">
      <div class="d-flex justify-content-between mb-1">
        <span class="small">${getStatusBadge(status)}</span>
        <span class="small fw-600">${count} (${Math.round((count/totalB)*100)}%)</span>
      </div>
      <div class="timeline-bar"><div class="timeline-fill" style="width:${Math.round((count/totalB)*100)}%;background:${getStatusColor(status)}"></div></div>
    </div>`).join('') || '<div class="text-muted small text-center py-3">No data</div>';

  // Bookings by Room Type
  const byType = {};
  bookings.forEach(b => { byType[b.roomType] = (byType[b.roomType] || 0) + 1; });
  const maxT = Math.max(...Object.values(byType), 1);
  document.getElementById('rptByRoomType').innerHTML = Object.entries(byType).map(([type, count]) => `
    <div class="mb-3">
      <div class="d-flex justify-content-between mb-1">
        <span class="small fw-600">${type}</span>
        <span class="small text-gold fw-600">${count} bookings</span>
      </div>
      <div class="timeline-bar"><div class="timeline-fill" style="width:${Math.round((count/maxT)*100)}%"></div></div>
    </div>`).join('') || '<div class="text-muted small text-center py-3">No data</div>';

  // Revenue by Payment
  const byPayment = {};
  bookings.filter(b => b.paymentStatus === 'Paid').forEach(b => {
    byPayment[b.paymentMethod] = (byPayment[b.paymentMethod] || 0) + (b.totalAmount || 0);
  });
  const maxP = Math.max(...Object.values(byPayment), 1);
  document.getElementById('rptByPayment').innerHTML = Object.entries(byPayment).map(([method, rev]) => `
    <div class="mb-3">
      <div class="d-flex justify-content-between mb-1">
        <span class="small fw-600">${method}</span>
        <span class="small text-gold fw-600">${formatCurrency(rev)}</span>
      </div>
      <div class="timeline-bar"><div class="timeline-fill" style="width:${Math.round((rev/maxP)*100)}%"></div></div>
    </div>`).join('') || '<div class="text-muted small text-center py-3">No data</div>';
}

function getStatusColor(status) {
  const map = {
    'Available': '#2ecc71',
    'Booked': '#3498db',
    'Occupied': '#e74c3c',
    'Maintenance': '#f39c12',
    'Checked-in': '#2ecc71',
    'Checked-out': '#95a5a6',
    'Cancelled': '#e74c3c',
    'No-show': '#e74c3c',
  };
  return map[status] || 'var(--gold)';
}

// ============================================================
// BOOKINGS TABLE
// ============================================================
function renderMgBookings() {
  const search = (document.getElementById('mgBkSearch')?.value || '').toLowerCase();
  const statusF = document.getElementById('mgBkStatus')?.value || '';
  const typeF = document.getElementById('mgBkType')?.value || '';

  let bookings = DataService.getBookings().filter(b => {
    const matchSearch = b.guestName.toLowerCase().includes(search) || b.id.toLowerCase().includes(search) || (b.roomNumber || '').includes(search);
    const matchStatus = !statusF || b.status === statusF;
    const matchType = !typeF || b.bookingType === typeF;
    return matchSearch && matchStatus && matchType;
  }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const tbody = document.getElementById('mgBookingsBody');
  if (bookings.length === 0) {
    tbody.innerHTML = `<tr><td colspan="11" class="text-center py-4 text-muted">No bookings found</td></tr>`;
    return;
  }
  tbody.innerHTML = bookings.map(b => `
    <tr>
      <td><span class="booking-id">${b.id}</span></td>
      <td>
        <div class="fw-600 small">${b.guestName}</div>
        <div style="font-size:0.7rem" class="text-muted">${b.guestEmail || ''}</div>
      </td>
      <td><div class="fw-600 small">${b.roomNumber || '—'}</div><div style="font-size:0.7rem" class="text-muted">${b.roomType || ''}</div></td>
      <td><span class="badge bg-light text-dark border small">${b.bookingType || 'Online'}</span></td>
      <td class="small">${formatDateDisplay(b.checkIn)}</td>
      <td class="small">${formatDateDisplay(b.checkOut)}</td>
      <td class="small">${b.nights}</td>
      <td class="fw-600 small text-gold">${formatCurrency(b.totalAmount)}</td>
      <td class="small">${b.paymentMethod || '—'}</td>
      <td>${getStatusBadge(b.status)}</td>
      <td>
        ${['Booked','Checked-in'].includes(b.status) ? `
          <button class="btn btn-sm btn-outline-danger" onclick="mgCancelBooking('${b.id}')">
            <i class="bi bi-x-circle"></i>
          </button>` : '—'}
      </td>
    </tr>`).join('');
}

function mgCancelBooking(bookingId) {
  if (!confirm('Cancel this booking? Refund will be calculated per policy.')) return;
  const result = BookingEngine.cancelBooking(bookingId, currentSession.id);
  if (result) {
    ToastService.show('Booking Cancelled', `Refund: ${formatCurrency(result.refundAmount)}`, 'info');
    renderMgBookings();
    renderOverview();
    renderReports();
  }
}

function exportBookingsCSV() {
  const bookings = DataService.getBookings();
  const headers = ['Booking ID', 'Guest Name', 'Email', 'Phone', 'Room', 'Type', 'Check-In', 'Check-Out', 'Nights', 'Total (GHS)', 'Payment', 'Status', 'Created'];
  const rows = bookings.map(b => [
    b.id, b.guestName, b.guestEmail || '', b.guestPhone || '',
    b.roomNumber, b.roomType, b.checkIn, b.checkOut, b.nights,
    b.totalAmount, b.paymentMethod, b.status, b.createdAt
  ]);
  const csv = [headers, ...rows].map(row => row.map(v => `"${v || ''}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `aurum-bookings-${new Date().toISOString().split('T')[0]}.csv`;
  link.click();
  ToastService.show('Exported!', 'Bookings exported as CSV.', 'success');
}

// ============================================================
// ROOMS (Manager)
// ============================================================
function renderMgRooms() {
  const search = (document.getElementById('mgRoomSearch')?.value || '').toLowerCase();
  const typeF = document.getElementById('mgRoomType')?.value || '';
  const statusF = document.getElementById('mgRoomStatus')?.value || '';

  const rooms = DataService.getRooms().filter(r => {
    const matchSearch = r.roomNumber.toLowerCase().includes(search) || r.type.toLowerCase().includes(search);
    const matchType = !typeF || r.type === typeF;
    const matchStatus = !statusF || r.status === statusF;
    return matchSearch && matchType && matchStatus;
  });

  const tbody = document.getElementById('mgRoomsBody');
  if (rooms.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center py-4 text-muted">No rooms found</td></tr>`;
    return;
  }
  tbody.innerHTML = rooms.map(r => `
    <tr>
      <td class="fw-600">${r.roomNumber}</td>
      <td>${r.type}</td>
      <td>Floor ${r.floor}</td>
      <td class="text-gold fw-600">${formatCurrency(r.price)}</td>
      <td>${r.maxGuests} guests</td>
      <td>${getStatusBadge(r.status)}</td>
      <td>
        <div class="d-flex gap-1">
          <button class="btn btn-sm btn-outline-gold" onclick="openMgEditRoom('${r.id}')"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-sm btn-outline-danger" onclick="mgDeleteRoom('${r.id}')"><i class="bi bi-trash"></i></button>
        </div>
      </td>
    </tr>`).join('');
}

function openMgAddRoom() {
  document.getElementById('mgRoomModalTitle').textContent = 'Add New Room';
  document.getElementById('mgEditRoomId').value = '';
  document.getElementById('mgRoomForm').reset();
  new bootstrap.Modal(document.getElementById('mgRoomModal')).show();
}

function openMgEditRoom(roomId) {
  const room = DataService.getRooms().find(r => r.id === roomId);
  if (!room) return;
  document.getElementById('mgRoomModalTitle').textContent = `Edit Room ${room.roomNumber}`;
  document.getElementById('mgEditRoomId').value = room.id;
  document.getElementById('mgRmNumber').value = room.roomNumber;
  document.getElementById('mgRmFloor').value = room.floor;
  document.getElementById('mgRmType').value = room.type;
  document.getElementById('mgRmPrice').value = room.price;
  document.getElementById('mgRmSize').value = room.size || '';
  document.getElementById('mgRmGuests').value = room.maxGuests;
  document.getElementById('mgRmStatus').value = room.status;
  new bootstrap.Modal(document.getElementById('mgRoomModal')).show();
}

function mgAutoPrice() {
  const type = document.getElementById('mgRmType').value;
  if (mgDefaultPrices[type] && !document.getElementById('mgEditRoomId').value) {
    document.getElementById('mgRmPrice').value = mgDefaultPrices[type];
  }
}

function saveMgRoom(e) {
  e.preventDefault();
  const id = document.getElementById('mgEditRoomId').value;
  const data = {
    roomNumber: document.getElementById('mgRmNumber').value.trim(),
    floor: parseInt(document.getElementById('mgRmFloor').value),
    type: document.getElementById('mgRmType').value,
    price: parseFloat(document.getElementById('mgRmPrice').value),
    size: document.getElementById('mgRmSize').value.trim(),
    maxGuests: parseInt(document.getElementById('mgRmGuests').value),
    status: document.getElementById('mgRmStatus').value,
    amenities: getRoomAmenities(document.getElementById('mgRmType').value),
    description: getRoomDescription(document.getElementById('mgRmType').value),
  };
  let rooms = DataService.getRooms();
  if (id) {
    rooms = rooms.map(r => r.id === id ? { ...r, ...data } : r);
    ToastService.show('Room Updated', `Room ${data.roomNumber} updated.`, 'success');
  } else {
    if (rooms.find(r => r.roomNumber === data.roomNumber)) { ToastService.show('Duplicate', 'Room number exists.', 'error'); return; }
    rooms.push({ id: generateId('RM'), ...data, createdAt: new Date().toISOString() });
    ToastService.show('Room Added', `Room ${data.roomNumber} created.`, 'success');
  }
  DataService.saveRooms(rooms);
  bootstrap.Modal.getInstance(document.getElementById('mgRoomModal'))?.hide();
  renderMgRooms();
  renderOverview();
  renderInventorySummary();
}

function mgDeleteRoom(roomId) {
  const room = DataService.getRooms().find(r => r.id === roomId);
  if (!room) return;
  const hasActive = DataService.getBookings().some(b => b.roomId === roomId && ['Booked', 'Checked-in'].includes(b.status));
  if (hasActive) { ToastService.show('Cannot Delete', 'Room has active bookings.', 'error'); return; }
  if (!confirm(`Delete Room ${room.roomNumber}?`)) return;
  DataService.saveRooms(DataService.getRooms().filter(r => r.id !== roomId));
  ToastService.show('Deleted', `Room ${room.roomNumber} removed.`, 'info');
  renderMgRooms();
  renderOverview();
  renderInventorySummary();
}

// ============================================================
// HOUSEKEEPING OVERVIEW
// ============================================================
function renderHousekeepingOverview() {
  const rooms = DataService.getRooms();
  const hkLogs = DataService.getHKLogs();

  document.getElementById('hkDirty').textContent = rooms.filter(r => r.status === 'Dirty').length;
  document.getElementById('hkCleaning').textContent = rooms.filter(r => r.status === 'Cleaning').length;
  document.getElementById('hkMaint').textContent = rooms.filter(r => r.status === 'Maintenance').length;
  document.getElementById('hkAvail').textContent = rooms.filter(r => r.status === 'Available').length;

  const tbody = document.getElementById('mgHkBody');
  if (hkLogs.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center py-4 text-muted">No housekeeping logs yet</td></tr>`;
    return;
  }
  const sorted = [...hkLogs].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  tbody.innerHTML = sorted.map(log => `
    <tr>
      <td class="fw-600">Room ${log.roomNumber}</td>
      <td>${getStatusBadge(log.status)}</td>
      <td><span class="badge ${log.priority === 'High' ? 'bg-danger' : log.priority === 'Normal' ? 'bg-secondary' : 'bg-success'} small">${log.priority || 'Normal'}</span></td>
      <td class="small">${log.assignedTo || '—'}</td>
      <td class="small text-muted" style="max-width:180px">${log.notes || '—'}</td>
      <td class="small">${formatDateTime(log.createdAt)}</td>
      <td class="small">${log.completedAt ? formatDateTime(log.completedAt) : '<span class="text-warning">Pending</span>'}</td>
    </tr>`).join('');
}

// ============================================================
// STAFF MANAGEMENT
// ============================================================
function renderStaffTable() {
  const users = DataService.getUsers().filter(u => u.role !== ROLES.GUEST);
  const tbody = document.getElementById('staffTableBody');
  if (users.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-muted">No staff members found</td></tr>`;
    return;
  }
  tbody.innerHTML = users.map(u => `
    <tr>
      <td>
        <div class="d-flex align-items-center gap-2">
          <div class="sidebar-avatar" style="width:32px;height:32px;font-size:0.75rem">${u.firstName[0]}${u.lastName[0]}</div>
          <div class="fw-600 small">${u.firstName} ${u.lastName}</div>
        </div>
      </td>
      <td class="small">${u.email}</td>
      <td class="small">${u.phone || '—'}</td>
      <td><span class="badge text-capitalize" style="background:var(--gold-dim);color:var(--navy);border:1px solid var(--gold)">${u.role}</span></td>
      <td class="small text-muted">${formatDateDisplay(u.createdAt)}</td>
      <td>
        <div class="d-flex gap-1">
          <button class="btn btn-sm btn-outline-gold" onclick="openEditStaff('${u.id}')"><i class="bi bi-pencil"></i></button>
          ${u.id !== currentSession.id ? `<button class="btn btn-sm btn-outline-danger" onclick="removeStaff('${u.id}')"><i class="bi bi-trash"></i></button>` : ''}
        </div>
      </td>
    </tr>`).join('');
}

function openAddStaff() {
  document.getElementById('staffModalTitle').textContent = 'Add Staff Member';
  document.getElementById('editStaffId').value = '';
  document.getElementById('staffForm').reset();
  document.getElementById('stPassword').required = true;
  new bootstrap.Modal(document.getElementById('staffModal')).show();
}

function openEditStaff(userId) {
  const user = DataService.getUsers().find(u => u.id === userId);
  if (!user) return;
  document.getElementById('staffModalTitle').textContent = `Edit — ${user.firstName} ${user.lastName}`;
  document.getElementById('editStaffId').value = user.id;
  document.getElementById('stFirst').value = user.firstName;
  document.getElementById('stLast').value = user.lastName;
  document.getElementById('stEmail').value = user.email;
  document.getElementById('stPhone').value = user.phone || '';
  document.getElementById('stRole').value = user.role;
  document.getElementById('stPassword').value = '';
  document.getElementById('stPassword').required = false;
  new bootstrap.Modal(document.getElementById('staffModal')).show();
}

function saveStaff(e) {
  e.preventDefault();
  const id = document.getElementById('editStaffId').value;
  const first = document.getElementById('stFirst').value.trim();
  const last = document.getElementById('stLast').value.trim();
  const email = document.getElementById('stEmail').value.trim();
  const phone = document.getElementById('stPhone').value.trim();
  const role = document.getElementById('stRole').value;
  const password = document.getElementById('stPassword').value;

  let users = DataService.getUsers();

  if (id) {
    // Edit existing
    users = users.map(u => {
      if (u.id === id) {
        u.firstName = first; u.lastName = last; u.phone = phone; u.role = role;
        if (password) u.password = password;
      }
      return u;
    });
    ToastService.show('Staff Updated', `${first} ${last} has been updated.`, 'success');
  } else {
    // Add new
    if (users.find(u => u.email.toLowerCase() === email.toLowerCase())) {
      ToastService.show('Duplicate Email', 'A user with this email already exists.', 'error');
      return;
    }
    if (!password || password.length < 6) {
      ToastService.show('Password Required', 'Please set a password (min 6 chars).', 'error');
      return;
    }
    const newUser = {
      id: generateId('USR'),
      firstName: first, lastName: last,
      email, phone, role, password,
      createdAt: new Date().toISOString(),
    };
    users.push(newUser);

    // Also sync to staff list
    const staff = DataService.getStaff();
    staff.push(newUser);
    DataService.saveStaff(staff);

    ToastService.show('Staff Added', `${first} ${last} (${role}) added.`, 'success');
  }

  DataService.saveUsers(users);
  bootstrap.Modal.getInstance(document.getElementById('staffModal'))?.hide();
  renderStaffTable();
  renderOverview();
}

function removeStaff(userId) {
  const user = DataService.getUsers().find(u => u.id === userId);
  if (!user) return;
  if (!confirm(`Remove ${user.firstName} ${user.lastName} from staff?`)) return;
  DataService.saveUsers(DataService.getUsers().filter(u => u.id !== userId));
  DataService.saveStaff(DataService.getStaff().filter(s => s.id !== userId));
  ToastService.show('Staff Removed', `${user.firstName} ${user.lastName} removed.`, 'info');
  renderStaffTable();
  renderOverview();
}

// ============================================================
// PRICING
// ============================================================
function renderPricingForm() {
  const types = ['Standard', 'Deluxe', 'Family', 'Business Suite'];
  const rooms = DataService.getRooms();
  const avgPrices = {};
  types.forEach(t => {
    const typeRooms = rooms.filter(r => r.type === t);
    avgPrices[t] = typeRooms.length > 0 ? Math.round(typeRooms[0].price) : mgDefaultPrices[t];
  });

  document.getElementById('pricingForm').innerHTML = types.map(type => `
    <div class="mb-4">
      <label class="form-label">${type} <span class="text-muted small">(₵ per night)</span></label>
      <div class="input-group">
        <span class="input-group-text text-gold fw-600">₵</span>
        <input type="number" class="form-control" id="price_${type.replace(' ', '_')}" value="${avgPrices[type]}" min="1" required />
      </div>
      <div class="form-text">${rooms.filter(r => r.type === type).length} room(s) of this type</div>
    </div>`).join('');

  renderInventorySummary();
}

function savePricing(e) {
  e.preventDefault();
  const types = ['Standard', 'Deluxe', 'Family', 'Business Suite'];
  let rooms = DataService.getRooms();
  let updated = 0;
  types.forEach(type => {
    const newPrice = parseFloat(document.getElementById(`price_${type.replace(' ', '_')}`).value);
    if (!isNaN(newPrice) && newPrice > 0) {
      rooms = rooms.map(r => {
        if (r.type === type) { r.price = newPrice; updated++; }
        return r;
      });
    }
  });
  DataService.saveRooms(rooms);
  ToastService.show('Prices Updated', `${updated} room(s) updated with new pricing.`, 'success');
  renderOverview();
  renderMgRooms();
  renderInventorySummary();
}

function renderInventorySummary() {
  const rooms = DataService.getRooms();
  const types = ['Standard', 'Deluxe', 'Family', 'Business Suite'];
  document.getElementById('inventorySummary').innerHTML = types.map(type => {
    const typeRooms = rooms.filter(r => r.type === type);
    const available = typeRooms.filter(r => r.status === 'Available').length;
    const occupied = typeRooms.filter(r => r.status === 'Occupied').length;
    return `
      <div class="mb-3 p-3 rounded" style="background:var(--ivory-dark);border:1px solid var(--gray-200)">
        <div class="d-flex justify-content-between align-items-center mb-1">
          <span class="fw-600 small">${type}</span>
          <span class="text-gold fw-600 small">${formatCurrency(typeRooms[0]?.price || 0)}/night</span>
        </div>
        <div class="d-flex gap-3 text-xs text-muted">
          <span><i class="bi bi-building me-1"></i>${typeRooms.length} rooms</span>
          <span class="text-success"><i class="bi bi-check-circle me-1"></i>${available} available</span>
          <span class="text-danger"><i class="bi bi-people me-1"></i>${occupied} occupied</span>
        </div>
      </div>`;
  }).join('');
}