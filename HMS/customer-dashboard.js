/**
 * AURUM GRAND — Guest Dashboard Logic
 * Handles room search, booking, cancellation, reschedule, extension
 */

let currentSession = null;
let selectedRoom = null;
let pendingBookingData = null;
let currentBookingFilter = 'all';

// ============================================================
// UTILITY FUNCTIONS
// ============================================================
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
  currentSession = requireAuth(ROLES.GUEST);
  if (!currentSession) return;

  initSidebar();
  renderUserInSidebar(currentSession);
  loadProfile();
  renderOverview();
  renderMyBookings();
  NotifService.renderBell(currentSession.id);

  // Set hero name
  document.getElementById('heroName').textContent = `Welcome, ${currentSession.firstName}!`;
  document.getElementById('heroAvatar').textContent = (currentSession.firstName[0] + currentSession.lastName[0]).toUpperCase();

  // Set default dates
  const today = new Date().toISOString().split('T')[0];
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  const nextWeek = new Date(); nextWeek.setDate(nextWeek.getDate() + 7);
  document.getElementById('srchCheckIn').min = today;
  document.getElementById('srchCheckIn').value = tomorrow.toISOString().split('T')[0];
  document.getElementById('srchCheckOut').min = today;
  document.getElementById('srchCheckOut').value = nextWeek.toISOString().split('T')[0];

  document.getElementById('srchCheckIn').addEventListener('change', function () {
    document.getElementById('srchCheckOut').min = this.value;
  });

  // Close notif dropdown on outside click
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
  const myBookings = DataService.getBookings().filter(b => b.guestId === currentSession.id);
  const upcoming = myBookings.filter(b => ['Booked', 'Checked-in'].includes(b.status));
  const completed = myBookings.filter(b => b.status === 'Checked-out');
  const totalSpent = myBookings.filter(b => b.status !== 'Cancelled').reduce((s, b) => s + (b.totalAmount || 0), 0);

  document.getElementById('ovTotalBookings').textContent = myBookings.length;
  document.getElementById('ovUpcoming').textContent = upcoming.length;
  document.getElementById('ovCompleted').textContent = completed.length;
  document.getElementById('ovSpent').textContent = formatCurrency(totalSpent);

  // Render upcoming list
  const container = document.getElementById('upcomingList');
  const upcomingBookings = myBookings.filter(b => ['Booked', 'Checked-in'].includes(b.status)).slice(0, 3);
  if (upcomingBookings.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon"><i class="bi bi-calendar-x"></i></div>
        <div class="empty-state-title">No Upcoming Stays</div>
        <p class="text-muted small">Book a room to see it here.</p>
        <button class="btn btn-gold btn-sm mt-2" onclick="setActiveNav('sec-search')">Search Rooms</button>
      </div>`;
    return;
  }
  container.innerHTML = upcomingBookings.map(b => buildBookingCard(b, true)).join('');
}

// ============================================================
// ROOM SEARCH
// ============================================================
function searchRooms() {
  const checkIn = document.getElementById('srchCheckIn').value;
  const checkOut = document.getElementById('srchCheckOut').value;
  const type = document.getElementById('srchType').value;
  const container = document.getElementById('searchResults');

  if (!checkIn || !checkOut) {
    ToastService.show('Missing Dates', 'Please select check-in and check-out dates.', 'warning');
    return;
  }
  if (new Date(checkOut) <= new Date(checkIn)) {
    ToastService.show('Invalid Dates', 'Check-out must be after check-in.', 'error');
    return;
  }

  const nights = BookingEngine.calcNights(checkIn, checkOut);
  const available = BookingEngine.getAvailableRooms(checkIn, checkOut, type);
  const allRooms = DataService.getRooms().filter(r => !type || r.type === type);

  // Debug logging
  console.log('Search Params:', { checkIn, checkOut, type });
  console.log('All Rooms:', DataService.getRooms());
  console.log('Filtered Rooms:', allRooms);
  console.log('Available Rooms:', available);

  if (allRooms.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-state-icon"><i class="bi bi-building-x"></i></div><div class="empty-state-title">No Rooms Found</div><p class="text-muted small">No rooms match your search criteria. Try clearing the room type filter.</p></div>`;
    return;
  }

  container.innerHTML = `
    <div class="mb-3 text-muted small">
      <i class="bi bi-info-circle text-gold me-1"></i>
      Showing ${allRooms.length} room(s) (${available.length} available) for <strong>${formatDateDisplay(checkIn)}</strong> → <strong>${formatDateDisplay(checkOut)}</strong> (${nights} night${nights > 1 ? 's' : ''})
    </div>
    <div class="row g-3">
      ${allRooms.map(room => {
        const isAvail = available.some(r => r.id === room.id);
        const total = room.price * nights;
        return `
          <div class="col-md-6 col-lg-4">
            <div class="availability-card ${isAvail ? '' : 'unavailable'}" onclick="${isAvail ? `openBookingModal('${room.id}', '${checkIn}', '${checkOut}', ${nights})` : ''}">
              <div class="room-img mb-3" style="height: 180px; border-radius: 8px; overflow: hidden;">
                <img src="${room.image || getDefaultRoomImage(room.type)}" 
                     style="width: 100%; height: 100%; object-fit: cover;" 
                     alt="${room.type}">
              </div>
              <div class="d-flex justify-content-between align-items-start mb-2">
                <div>
                  <div class="room-number">Room ${room.roomNumber}</div>
                  <div class="room-type-tag">${room.type} · Floor ${room.floor}</div>
                </div>
                ${getStatusBadge(isAvail ? 'Available' : room.status)}
              </div>
              <p class="small text-muted mb-2">${room.description}</p>
              <div class="d-flex flex-wrap gap-2 mb-3">
                <span class="badge bg-light text-dark border small"><i class="bi bi-people me-1"></i>${room.maxGuests} Guests</span>
              </div>
              <div class="d-flex align-items-center justify-content-between">
                <div>
                  <div class="room-price">${formatCurrency(room.price)}<span class="text-muted fw-normal">/night</span></div>
                  <div class="text-xs text-muted">Total: ${formatCurrency(total)}</div>
                </div>
                ${isAvail ? `<button class="btn btn-gold btn-sm">Book Now</button>` : `<span class="text-muted small">${['Maintenance', 'Dirty', 'Cleaning'].includes(room.status) ? room.status : 'Booked'}</span>`}
              </div>
            </div>
          </div>`;
      }).join('')}
    </div>`;
}

// ============================================================
// BOOKING MODAL
// ============================================================
function openBookingModal(roomId, checkIn, checkOut, nights) {
  const room = DataService.getRooms().find(r => r.id === roomId);
  if (!room) return;
  selectedRoom = room;

  const total = room.price * nights;
  const policy = BookingEngine.getCancelPolicy(checkIn);

  document.getElementById('bookingModalBody').innerHTML = `
    <div class="row g-4"> 
      <div class="col-md-6">
        <div class="room-img mb-3" style="height: 200px; border-radius: 12px; overflow: hidden;">
          <img src="${room.image || getDefaultRoomImage(room.type)}" 
               style="width: 100%; height: 100%; object-fit: cover;" 
               alt="${room.type}">
        </div>
        <div class="panel-card p-3" style="background:linear-gradient(135deg,var(--navy),var(--navy-mid))">
          <div class="text-gold small fw-600 text-uppercase mb-1">${room.type}</div>
          <div class="text-white fw-bold fs-5 font-display">Room ${room.roomNumber}</div>
          <div class="text-muted small mb-2">Floor ${room.floor} · Up to ${room.maxGuests} guests</div>
          <p class="text-white-50 small">${room.description}</p>
          <div class="d-flex flex-wrap gap-1 mt-2">
            ${(room.amenities || []).slice(0, 5).map(a => `<span class="badge" style="background:rgba(201,168,76,0.2);color:var(--gold);font-size:0.68rem">${a}</span>`).join('')}
          </div>
        </div>
        <div class="mt-3">
          <div class="bill-receipt">
            <div class="bill-line"><span>Check-In</span><span class="fw-600">${formatDateDisplay(checkIn)} (2:00 PM)</span></div>
            <div class="bill-line"><span>Check-Out</span><span class="fw-600">${formatDateDisplay(checkOut)} (12:00 PM)</span></div>
            <div class="bill-line"><span>Duration</span><span class="fw-600">${nights} night${nights > 1 ? 's' : ''}</span></div>
            <div class="bill-line"><span>Rate</span><span>${formatCurrency(room.price)}/night</span></div>
            <div class="bill-line total"><span>Total</span><span>${formatCurrency(total)}</span></div>
          </div>
          <div class="time-note mt-2">
            <i class="bi bi-shield-check me-1 text-${policy.type === 'free' ? 'success' : policy.type === 'partial' ? 'warning' : 'danger'}"></i>
            <strong>Cancel Policy:</strong> ${policy.label}
          </div>
        </div>
      </div>
      <div class="col-md-6">
        <h6 class="fw-600 mb-3 text-navy">Guest Details</h6>
        <div class="mb-3">
          <label class="form-label">Full Name</label>
          <input type="text" class="form-control" id="bkGuestName" value="${currentSession.firstName} ${currentSession.lastName}" required />
        </div>
        <div class="mb-3">
          <label class="form-label">Email</label>
          <input type="email" class="form-control" id="bkEmail" value="${currentSession.email}" required />
        </div>
        <div class="mb-3">
          <label class="form-label">Phone</label>
          <input type="tel" class="form-control" id="bkPhone" value="${currentSession.phone || ''}" required />
        </div>
        <div class="mb-3">
          <label class="form-label">Special Requests (Optional)</label>
          <textarea class="form-control" id="bkNotes" rows="3" placeholder="Early check-in, extra pillows, dietary needs..."></textarea>
        </div>
        <hr class="divider-gold"/>
        <h6 class="fw-600 mb-3 text-navy">Payment Method</h6>
        <div class="row g-2">
          <div class="col-12">
            <div class="payment-method-card selected" id="pm-momo" onclick="selectPayment('momo')">
              <i class="bi bi-phone payment-method-icon"></i>
              <div><div class="payment-method-name">Mobile Money</div><div class="payment-method-sub">MTN MoMo, Telecel Cash, AirtelTigo Money</div></div>
            </div>
          </div>
          <div class="col-12">
            <div class="payment-method-card" id="pm-card" onclick="selectPayment('card')">
              <i class="bi bi-credit-card payment-method-icon"></i>
              <div><div class="payment-method-name">Credit / Debit Card</div><div class="payment-method-sub">Visa, Mastercard, Verve</div></div>
            </div>
          </div>
          <div class="col-12">
            <div class="payment-method-card" id="pm-cash" onclick="selectPayment('cash')">
              <i class="bi bi-cash-stack payment-method-icon"></i>
              <div><div class="payment-method-name">Cash at Front Desk</div><div class="payment-method-sub">Pay upon arrival</div></div>
            </div>
          </div>
        </div>
        <button class="btn btn-gold w-100 mt-3 py-2" onclick="proceedToPayment('${roomId}','${checkIn}','${checkOut}',${nights},${total})">
          <i class="bi bi-lock me-2"></i>Proceed to Pay ${formatCurrency(total)}
        </button>
      </div>
    </div>`;

  pendingBookingData = { roomId, checkIn, checkOut, nights, total, room };
  new bootstrap.Modal(document.getElementById('bookingModal')).show();
}

let selectedPaymentMethod = 'momo';
function selectPayment(method) {
  selectedPaymentMethod = method;
  document.querySelectorAll('.payment-method-card').forEach(c => c.classList.remove('selected'));
  document.getElementById(`pm-${method}`)?.classList.add('selected');
}

// ============================================================
// PAYMENT
// ============================================================
function proceedToPayment(roomId, checkIn, checkOut, nights, total) {
  const guestName = document.getElementById('bkGuestName')?.value?.trim();
  const email = document.getElementById('bkEmail')?.value?.trim();
  const phone = document.getElementById('bkPhone')?.value?.trim();
  const notes = document.getElementById('bkNotes')?.value?.trim();

  if (!guestName || !email || !phone) {
    ToastService.show('Missing Info', 'Please fill all guest details.', 'warning');
    return;
  }

  // Verify still available (prevent race condition)
  if (!BookingEngine.isRoomAvailable(roomId, checkIn, checkOut)) {
    ToastService.show('Room Taken', 'This room was just booked. Please choose another.', 'error');
    bootstrap.Modal.getInstance(document.getElementById('bookingModal'))?.hide();
    searchRooms();
    return;
  }

  pendingBookingData = { ...pendingBookingData, guestName, email, phone, notes };

  const methodLabels = { momo: 'Mobile Money', card: 'Credit Card', cash: 'Cash at Front Desk' };
  const methodIcons = { momo: 'bi-phone', card: 'bi-credit-card', cash: 'bi-cash-stack' };

  let paymentFields = '';
  if (selectedPaymentMethod === 'momo') {
    paymentFields = `
      <div class="mb-3"><label class="form-label">MoMo Number</label>
      <input type="tel" class="form-control" id="payField1" placeholder="024 XXX XXXX" required /></div>
      <div class="mb-3"><label class="form-label">Network</label>
      <select class="form-select" id="payField2"><option>MTN MoMo</option><option>Telecel Cash</option><option>AirtelTigo Money</option></select></div>`;
  } else if (selectedPaymentMethod === 'card') {
    paymentFields = `
      <div class="mb-3"><label class="form-label">Card Number</label>
      <input type="text" class="form-control" id="payField1" placeholder="XXXX XXXX XXXX XXXX" maxlength="19" required /></div>
      <div class="row g-2 mb-3">
        <div class="col-6"><label class="form-label">Expiry</label><input type="text" class="form-control" placeholder="MM/YY" maxlength="5" /></div>
        <div class="col-6"><label class="form-label">CVV</label><input type="text" class="form-control" placeholder="XXX" maxlength="3" /></div>
      </div>
      <div class="mb-3"><label class="form-label">Cardholder Name</label><input type="text" class="form-control" id="payField2" placeholder="Name on card" required /></div>`;
  } else {
    paymentFields = `<div class="time-note"><i class="bi bi-info-circle me-2"></i>You have selected <strong>Cash</strong>. Please pay at the front desk upon arrival. Your booking will be held for 24 hours.</div>`;
  }

  document.getElementById('paymentModalBody').innerHTML = `
    <div class="bill-receipt mb-4">
      <div class="bill-header">
        <div class="brand-icon text-gold fs-4"><i class="bi bi-diamond-fill"></i></div>
        <div class="fw-bold font-display fs-5 text-navy">Velmora Diamond Hotel and Suites</div>
        <div class="text-muted small">Payment Summary</div>
      </div>
      <div class="bill-line"><span>Room ${selectedRoom.roomNumber} (${selectedRoom.type})</span><span></span></div>
      <div class="bill-line"><span>Check-In</span><span>${formatDateDisplay(checkIn)}</span></div>
      <div class="bill-line"><span>Check-Out</span><span>${formatDateDisplay(checkOut)}</span></div>
      <div class="bill-line"><span>${nights} nights × ${formatCurrency(selectedRoom.price)}</span><span>${formatCurrency(total)}</span></div>
      <div class="bill-line total"><span>TOTAL DUE</span><span>${formatCurrency(total)}</span></div>
    </div>
    <div class="mb-3">
      <div class="d-flex align-items-center gap-2 mb-3">
        <i class="bi ${methodIcons[selectedPaymentMethod]} text-gold fs-5"></i>
        <span class="fw-600">${methodLabels[selectedPaymentMethod]}</span>
      </div>
      ${paymentFields}
    </div>
    <button class="btn btn-gold w-100 py-2" onclick="confirmPayment()">
      <i class="bi bi-lock-fill me-2"></i>Confirm & Pay ${formatCurrency(total)}
    </button>`;

  bootstrap.Modal.getInstance(document.getElementById('bookingModal'))?.hide();
  setTimeout(() => new bootstrap.Modal(document.getElementById('paymentModal')).show(), 300);
}

async function confirmPayment() {
  const btn = document.querySelector('#paymentModal .btn-gold');
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Processing...'; }

  await new Promise(r => setTimeout(r, 1500));

  // Create booking
  const { roomId, checkIn, checkOut, nights, total, guestName, email, phone, notes } = pendingBookingData;
  const room = selectedRoom;
  const methodLabels = { momo: 'Mobile Money', card: 'Credit Card', cash: 'Cash' };

  const booking = BookingEngine.createBooking({
    guestId: currentSession.id,
    guestName,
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
    amountPaid: selectedPaymentMethod === 'cash' ? 0 : total,
    paymentMethod: methodLabels[selectedPaymentMethod],
    paymentStatus: selectedPaymentMethod === 'cash' ? 'Pending' : 'Paid',
    bookingType: 'Online',
    notes,
    cancelPolicy: BookingEngine.getCancelPolicy(checkIn).type,
  });

  bootstrap.Modal.getInstance(document.getElementById('paymentModal'))?.hide();

  ToastService.show('Booking Confirmed!', `Room ${room.roomNumber} booked. ID: ${booking.id}`, 'success', 6000);
  NotifService.renderBell(currentSession.id);

  setTimeout(() => {
    renderOverview();
    renderMyBookings();
    setActiveNav('sec-mybookings');
  }, 500);
}

// ============================================================
// MY BOOKINGS
// ============================================================
function filterMyBookings(status) {
  currentBookingFilter = status;
  document.querySelectorAll('.filter-bar .btn').forEach(b => {
    b.className = b.className.replace('btn-gold', 'btn-outline-gold');
  });
  event?.target?.classList?.replace('btn-outline-gold', 'btn-gold');
  renderMyBookings();
}

function renderMyBookings() {
  let bookings = DataService.getBookings().filter(b => b.guestId === currentSession.id);
  if (currentBookingFilter !== 'all') {
    bookings = bookings.filter(b => b.status === currentBookingFilter);
  }
  bookings.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const container = document.getElementById('myBookingsList');
  if (bookings.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon"><i class="bi bi-calendar-x"></i></div>
        <div class="empty-state-title">No Bookings Found</div>
        <p class="text-muted small">You don't have any ${currentBookingFilter === 'all' ? '' : currentBookingFilter.toLowerCase()} bookings yet.</p>
        <button class="btn btn-gold btn-sm mt-2" onclick="setActiveNav('sec-search')">Book a Room</button>
      </div>`;
    return;
  }
  container.innerHTML = bookings.map(b => buildBookingCard(b, false)).join('');
}

function buildBookingCard(b, compact = false) {
  const actionBtns = [];
  if (b.status === 'Booked') {
    const policy = BookingEngine.getCancelPolicy(b.checkIn);
    actionBtns.push(`<button class="btn btn-sm btn-outline-gold" onclick="openReschedule('${b.id}')"><i class="bi bi-calendar-range me-1"></i>Reschedule</button>`);
    actionBtns.push(`<button class="btn btn-sm btn-outline-gold" onclick="openExtend('${b.id}')"><i class="bi bi-calendar-plus me-1"></i>Extend</button>`);
    actionBtns.push(`<button class="btn btn-sm btn-outline-${policy.type === 'no-refund' ? 'danger' : 'warning'}" onclick="openCancelBooking('${b.id}')"><i class="bi bi-x-circle me-1"></i>Cancel (${policy.label})</button>`);
  }
  if (b.status === 'Checked-in') {
    actionBtns.push(`<button class="btn btn-sm btn-outline-gold" onclick="openExtend('${b.id}')"><i class="bi bi-calendar-plus me-1"></i>Extend Stay</button>`);
  }

  return `
    <div class="booking-card mb-3">
      <div class="d-flex align-items-start justify-content-between flex-wrap gap-2 mb-2">
        <div>
          <div class="booking-id">${b.id}</div>
          <div class="booking-guest">${b.guestName}</div>
        </div>
        ${getStatusBadge(b.status)}
      </div>
      <div class="row g-2 mb-2">
        <div class="col-6 col-md-3">
          <div class="text-xs text-muted text-uppercase fw-600">Room</div>
          <div class="small fw-600">${b.roomNumber} — ${b.roomType}</div>
        </div>
        <div class="col-6 col-md-3">
          <div class="text-xs text-muted text-uppercase fw-600">Check-In</div>
          <div class="small fw-600">${formatDateDisplay(b.checkIn)}</div>
        </div>
        <div class="col-6 col-md-3">
          <div class="text-xs text-muted text-uppercase fw-600">Check-Out</div>
          <div class="small fw-600">${formatDateDisplay(b.checkOut)}</div>
        </div>
        <div class="col-6 col-md-3">
          <div class="text-xs text-muted text-uppercase fw-600">Total</div>
          <div class="small fw-600 text-gold">${formatCurrency(b.totalAmount)}</div>
        </div>
      </div>
      ${b.refundAmount != null && b.status === 'Cancelled' ? `
        <div class="bill-line refund small mb-2"><i class="bi bi-arrow-return-left me-1"></i>Refund: ${formatCurrency(b.refundAmount)} (${b.refundPolicy})</div>` : ''}
      ${!compact && actionBtns.length > 0 ? `<div class="d-flex flex-wrap gap-2 mt-2">${actionBtns.join('')}</div>` : ''}
    </div>`;
}

// ============================================================
// RESCHEDULE
// ============================================================
function openReschedule(bookingId) {
  const booking = DataService.getBookings().find(b => b.id === bookingId);
  if (!booking) return;

  const modal = new bootstrap.Modal(document.getElementById('bookingActionModal'));
  document.getElementById('actionModalTitle').innerHTML = '<i class="bi bi-calendar-range me-2"></i>Reschedule Booking';
  document.getElementById('actionModalBody').innerHTML = `
    <p class="text-muted small mb-3">Booking <strong>${bookingId}</strong> — Room ${booking.roomNumber} (${booking.roomType})</p>
    <div class="row g-3">
      <div class="col-6">
        <label class="form-label">New Check-In</label>
        <input type="date" class="form-control" id="reschedIn" value="${booking.checkIn}" min="${new Date().toISOString().split('T')[0]}" />
      </div>
      <div class="col-6">
        <label class="form-label">New Check-Out</label>
        <input type="date" class="form-control" id="reschedOut" value="${booking.checkOut}" min="${booking.checkIn}" />
      </div>
    </div>
    <div class="time-note mt-3"><i class="bi bi-info-circle me-1"></i>Price will be recalculated based on new dates.</div>`;
  document.getElementById('actionModalFooter').innerHTML = `
    <button class="btn btn-outline-gold" data-bs-dismiss="modal">Cancel</button>
    <button class="btn btn-gold" onclick="submitReschedule('${bookingId}')">Confirm Reschedule</button>`;
  modal.show();
}

function submitReschedule(bookingId) {
  const newIn = document.getElementById('reschedIn').value;
  const newOut = document.getElementById('reschedOut').value;
  if (!newIn || !newOut || new Date(newOut) <= new Date(newIn)) {
    ToastService.show('Invalid Dates', 'Please select valid dates.', 'error');
    return;
  }
  const result = BookingEngine.reschedule(bookingId, newIn, newOut);
  bootstrap.Modal.getInstance(document.getElementById('bookingActionModal'))?.hide();
  if (result.success) {
    const diff = result.priceDiff;
    ToastService.show('Rescheduled!', `Booking updated. ${diff > 0 ? `Additional ₵${diff.toLocaleString()} due.` : diff < 0 ? `₵${Math.abs(diff).toLocaleString()} refund issued.` : 'No price change.'}`, 'success');
    renderMyBookings();
    renderOverview();
  } else {
    ToastService.show('Unavailable', result.message, 'error');
  }
}

// ============================================================
// EXTEND STAY
// ============================================================
function openExtend(bookingId) {
  const booking = DataService.getBookings().find(b => b.id === bookingId);
  if (!booking) return;

  const modal = new bootstrap.Modal(document.getElementById('bookingActionModal'));
  document.getElementById('actionModalTitle').innerHTML = '<i class="bi bi-calendar-plus me-2"></i>Extend Stay';
  document.getElementById('actionModalBody').innerHTML = `
    <p class="text-muted small mb-3">Booking <strong>${bookingId}</strong> — Room ${booking.roomNumber} (${booking.roomType})</p>
    <div class="mb-3">
      <div class="bill-line"><span>Current Check-Out:</span><span class="fw-600">${formatDateDisplay(booking.checkOut)}</span></div>
      <div class="bill-line"><span>Rate:</span><span>${formatCurrency(booking.pricePerNight)}/night</span></div>
    </div>
    <div class="mb-3">
      <label class="form-label">New Check-Out Date</label>
      <input type="date" class="form-control" id="extendOut" min="${booking.checkOut}" />
    </div>
    <div id="extendPreview" class="time-note d-none"></div>`;
  document.getElementById('extendOut').addEventListener('change', function () {
    const preview = document.getElementById('extendPreview');
    if (!this.value) { preview.classList.add('d-none'); return; }
    const addNights = BookingEngine.calcNights(booking.checkOut, this.value);
    const addCost = addNights * booking.pricePerNight;
    preview.classList.remove('d-none');
    preview.innerHTML = `<i class="bi bi-info-circle me-1"></i>${addNights} additional night(s) — <strong>${formatCurrency(addCost)}</strong> extra charge.`;
  });
  document.getElementById('actionModalFooter').innerHTML = `
    <button class="btn btn-outline-gold" data-bs-dismiss="modal">Cancel</button>
    <button class="btn btn-gold" onclick="submitExtend('${bookingId}')">Confirm Extension</button>`;
  modal.show();
}

function submitExtend(bookingId) {
  const newOut = document.getElementById('extendOut').value;
  if (!newOut) { ToastService.show('Select Date', 'Please pick a new check-out date.', 'warning'); return; }
  const result = BookingEngine.extendStay(bookingId, newOut);
  bootstrap.Modal.getInstance(document.getElementById('bookingActionModal'))?.hide();
  if (result.success) {
    ToastService.show('Stay Extended!', `Check-out updated to ${formatDateDisplay(newOut)}. Additional: ${formatCurrency(result.addCost)}`, 'success');
    renderMyBookings();
    renderOverview();
  } else {
    ToastService.show('Cannot Extend', result.message, 'error');
  }
}

// ============================================================
// CANCEL BOOKING
// ============================================================
function openCancelBooking(bookingId) {
  const booking = DataService.getBookings().find(b => b.id === bookingId);
  if (!booking) return;
  const policy = BookingEngine.getCancelPolicy(booking.checkIn);
  const refund = (booking.totalAmount * policy.refundPct) / 100;

  const modal = new bootstrap.Modal(document.getElementById('bookingActionModal'));
  document.getElementById('actionModalTitle').innerHTML = '<i class="bi bi-x-circle me-2"></i>Cancel Booking';
  document.getElementById('actionModalBody').innerHTML = `
    <p class="text-muted small mb-3">You are about to cancel booking <strong>${bookingId}</strong> for Room ${booking.roomNumber}.</p>
    <div class="bill-receipt mb-3">
      <div class="bill-line"><span>Total Paid</span><span>${formatCurrency(booking.totalAmount)}</span></div>
      <div class="bill-line"><span>Cancellation Policy</span><span class="fw-600">${policy.label}</span></div>
      <div class="bill-line refund"><span>Refund Amount</span><span class="fw-700">${formatCurrency(refund)}</span></div>
    </div>
    ${policy.type === 'no-refund' ? `<div class="time-note"><i class="bi bi-exclamation-triangle text-danger me-1"></i><strong>Warning:</strong> No refund applies. This cancellation is final.</div>` : ''}`;
  document.getElementById('actionModalFooter').innerHTML = `
    <button class="btn btn-outline-gold" data-bs-dismiss="modal">Keep Booking</button>
    <button class="btn btn-danger" onclick="submitCancel('${bookingId}')"><i class="bi bi-x-circle me-1"></i>Cancel Booking</button>`;
  modal.show();
}

function submitCancel(bookingId) {
  const result = BookingEngine.cancelBooking(bookingId, currentSession.id);
  bootstrap.Modal.getInstance(document.getElementById('bookingActionModal'))?.hide();
  if (result) {
    ToastService.show('Booking Cancelled', `Refund: ${formatCurrency(result.refundAmount)} (${result.refundPolicy})`, 'info');
    renderMyBookings();
    renderOverview();
    NotifService.renderBell(currentSession.id);
  }
}

// ============================================================
// PROFILE
// ============================================================
function loadProfile() {
  document.getElementById('profFirst').value = currentSession.firstName;
  document.getElementById('profLast').value = currentSession.lastName;
  document.getElementById('profEmail').value = currentSession.email;
  document.getElementById('profPhone').value = currentSession.phone || '';
}

function saveProfile(e) {
  e.preventDefault();
  const firstName = document.getElementById('profFirst').value.trim();
  const lastName = document.getElementById('profLast').value.trim();
  const phone = document.getElementById('profPhone').value.trim();

  const users = DataService.getUsers().map(u => {
    if (u.id === currentSession.id) { u.firstName = firstName; u.lastName = lastName; u.phone = phone; }
    return u;
  });
  DataService.saveUsers(users);

  const session = DataService.getSession();
  session.firstName = firstName; session.lastName = lastName; session.phone = phone;
  DataService.setSession(session);
  currentSession = session;

  renderUserInSidebar(currentSession);
  document.getElementById('heroName').textContent = `Welcome, ${firstName}!`;
  ToastService.show('Profile Updated', 'Your information has been saved.', 'success');
}

function changePassword(e) {
  e.preventDefault();
  const cur = document.getElementById('curPw').value;
  const newPw = document.getElementById('newPw').value;
  const conf = document.getElementById('confPw').value;

  const user = DataService.getUserByEmail(currentSession.email);
  if (user.password !== cur) { ToastService.show('Wrong Password', 'Current password is incorrect.', 'error'); return; }
  if (newPw !== conf) { ToastService.show('Mismatch', 'New passwords do not match.', 'error'); return; }

  const users = DataService.getUsers().map(u => {
    if (u.id === currentSession.id) u.password = newPw;
    return u;
  });
  DataService.saveUsers(users);
  ToastService.show('Password Changed', 'Your password has been updated.', 'success');
  e.target.reset();
}