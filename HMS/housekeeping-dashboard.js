/**
 * Velmora Diamond Hotel and Suites — Housekeeping Dashboard Logic
 * Room cleaning lifecycle, task management, issue reporting
 */

let currentSession = null;
let currentTaskFilter = 'all';

// ============================================================
// INIT
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  currentSession = requireAnyRole([ROLES.HOUSEKEEPER, ROLES.MANAGER]);
  if (!currentSession) return;

  initSidebar();
  renderUserInSidebar(currentSession);
  NotifService.renderBell(currentSession.id);

  renderOverview();
  renderTasks();
  renderHkRooms();
  renderLogs();
  renderRecentReports();
  populateRoomSelects();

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
  const rooms = DataService.getRooms() || [];
  const dirtyEl = document.getElementById('hkDirtyCount');
  const cleaningEl = document.getElementById('hkCleaningCount');
  const availEl = document.getElementById('hkAvailableCount');
  const cleanedEl = document.getElementById('hkCleanedToday');

  if (dirtyEl) dirtyEl.textContent = rooms.filter(r => r.status === 'Dirty').length;
  if (cleaningEl) cleaningEl.textContent = rooms.filter(r => r.status === 'Cleaning').length;
  if (availEl) availEl.textContent = rooms.filter(r => r.status === 'Available').length;
  if (cleanedEl) cleanedEl.textContent = rooms.filter(r => r.status === 'Available').length;

  // Priority rooms (dirty + upcoming check-ins)
  const priorityContainer = document.getElementById('hkDirtyRoomsList');
  const dirtyRooms = rooms.filter(r => r.status === 'Dirty' || r.status === 'Cleaning');

  if (dirtyRooms.length === 0) {
    priorityContainer.innerHTML = `
      <div class="text-center py-4">
        <i class="bi bi-check-circle text-success fs-3"></i>
        <div class="text-muted small mt-2">All rooms are clean and ready!</div>
      </div>`;
    return;
  }

  // Get upcoming check-ins to determine priority
  const today = new Date().toISOString().split('T')[0];
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];
  const bookings = DataService.getBookings();

  priorityContainer.innerHTML = dirtyRooms.map(room => {
    const nextBooking = bookings.find(b =>
      b.roomId === room.id &&
      b.status === 'Booked' &&
      (b.checkIn === today || b.checkIn === tomorrowStr)
    );
    const isHighPriority = !!nextBooking;

    return `
      <div class="d-flex align-items-center gap-3 p-3 mb-2 rounded" style="background:${isHighPriority ? 'rgba(231,76,60,0.06)' : 'rgba(243,156,18,0.05)'};border:1px solid ${isHighPriority ? 'rgba(231,76,60,0.2)' : 'rgba(243,156,18,0.15)'}">
        <div class="stat-card-icon ${isHighPriority ? 'icon-red' : 'icon-orange'}" style="width:40px;height:40px;font-size:1rem">
          <i class="bi bi-door-${room.status === 'Cleaning' ? 'open' : 'closed'}"></i>
        </div>
        <div class="flex-grow-1">
          <div class="fw-600 small">Room ${room.roomNumber} — ${room.type}</div>
          <div class="d-flex gap-2 align-items-center mt-1">
            ${getStatusBadge(room.status)}
            ${isHighPriority ? `<span class="badge bg-danger small">Next check-in: ${formatDateDisplay(nextBooking.checkIn)}</span>` : ''}
          </div>
        </div>
        <div class="d-flex gap-1">
          ${room.status === 'Dirty' ? `<button class="btn btn-sm btn-gold" onclick="startCleaning('${room.id}')"><i class="bi bi-brush me-1"></i>Start</button>` : ''}
          ${room.status === 'Cleaning' ? `<button class="btn btn-sm btn-gold" onclick="markClean('${room.id}')"><i class="bi bi-check-circle me-1"></i>Done</button>` : ''}
        </div>
      </div>`;
  }).join('');
}

// ============================================================
// TASKS
// ============================================================
function filterTasks(filter) {
  currentTaskFilter = filter;
  document.querySelectorAll('.filter-bar .btn').forEach(b => b.className = b.className.replace('btn-gold', 'btn-outline-gold'));
  event?.target?.classList?.replace('btn-outline-gold', 'btn-gold');
  renderTasks();
}

function renderTasks() {
  const rooms = DataService.getRooms() || [];
  const hkLogs = DataService.getHKLogs() || [];
  const myName = `${currentSession.firstName} ${currentSession.lastName}`;

  let tasks = [];

  // Build tasks from dirty/cleaning rooms + logs
  rooms.forEach(room => {
    if (['Dirty', 'Cleaning'].includes(room.status)) {
      const log = hkLogs.find(l => l.roomId === room.id && !l.completedAt);
      tasks.push({
        roomId: room.id,
        roomNumber: room.roomNumber,
        roomType: room.type,
        roomFloor: room.floor,
        status: room.status,
        logId: log?.id,
        notes: log?.notes || '',
        priority: log?.priority || 'Normal',
        assignedTo: log?.assignedTo,
        createdAt: log?.createdAt || room.createdAt,
      });
    }
  });

  // Filter
  const statusFilter = document.getElementById('hkStatusFilter')?.value || '';
  if (statusFilter && statusFilter !== 'all') tasks = tasks.filter(t => t.status === statusFilter);

  const tbody = document.getElementById('hkTasksBody');
  if (!tbody) return;

  if (tasks.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-muted">No cleaning tasks pending</td></tr>`;
    return;
  }

  // Sort: High priority first, then Dirty before Cleaning
  tasks.sort((a, b) => {
    if (a.priority === 'High' && b.priority !== 'High') return -1;
    if (b.priority === 'High' && a.priority !== 'High') return 1;
    return 0;
  });

  tbody.innerHTML = tasks.map(task => `
    <tr>
      <td><div class="room-img-thumb"><i class="bi bi-door-open"></i></div></td>
      <td class="fw-600">Room ${task.roomNumber}</td>
      <td>${task.roomType}</td>
      <td>Floor ${task.roomFloor}</td>
      <td>${getStatusBadge(task.status)}</td>
      <td><span class="badge ${task.priority === 'High' ? 'bg-danger' : 'bg-secondary'} small">${task.priority}</span></td>
      <td class="small" style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${task.notes || ''}">${task.notes || '—'}</td>
      <td>
        <div class="d-flex gap-1 flex-wrap">
          ${task.status === 'Dirty' ? `<button class="btn btn-gold btn-sm" onclick="startCleaning('${task.roomId}')"><i class="bi bi-brush"></i></button>` : ''}
          ${task.status === 'Cleaning' ? `<button class="btn btn-gold btn-sm" onclick="markClean('${task.roomId}')"><i class="bi bi-check-circle"></i></button>` : ''}
          <button class="btn btn-outline-gold btn-sm" onclick="openAddNoteModal('${task.roomId}','${task.roomNumber}')"><i class="bi bi-pencil"></i></button>
        </div>
      </td>
    </tr>`).join('');
}

// ============================================================
// ROOM STATUS ACTIONS
// ============================================================
function startCleaning(roomId) {
  const room = DataService.getRooms().find(r => r.id === roomId);
  if (!room) return;

  // Update room status
  BookingEngine.updateRoomStatus(roomId, 'Cleaning');

  // Update/create HK log
  const hkLogs = DataService.getHKLogs();
  const existingIdx = hkLogs.findIndex(l => l.roomId === roomId && !l.completedAt);
  const myName = `${currentSession.firstName} ${currentSession.lastName}`;

  if (existingIdx >= 0) {
    hkLogs[existingIdx].status = 'Cleaning';
    hkLogs[existingIdx].assignedTo = myName;
    hkLogs[existingIdx].startedAt = new Date().toISOString();
  } else {
    hkLogs.push({
      id: generateId('HK'),
      roomId,
      roomNumber: room.roomNumber,
      status: 'Cleaning',
      priority: 'Normal',
      assignedTo: myName,
      notes: 'Cleaning started',
      startedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      completedAt: null,
    });
  }
  DataService.saveHKLogs(hkLogs);

  ToastService.show('Cleaning Started', `Room ${room.roomNumber} cleaning in progress.`, 'info');
  renderOverview();
  renderTasks();
  renderHkRooms();
}

function markClean(roomId) {
  const room = DataService.getRooms().find(r => r.id === roomId);
  if (!room) return;

  BookingEngine.updateRoomStatus(roomId, 'Available');

  const myName = `${currentSession.firstName} ${currentSession.lastName}`;
  const hkLogs = DataService.getHKLogs();
  const existingIdx = hkLogs.findIndex(l => l.roomId === roomId && !l.completedAt);
  if (existingIdx >= 0) {
    hkLogs[existingIdx].status = 'Available';
    hkLogs[existingIdx].completedAt = new Date().toISOString();
    hkLogs[existingIdx].assignedTo = myName;
  }
  DataService.saveHKLogs(hkLogs);

  DataService.addNotification({
    userId: null,
    type: 'room_ready',
    title: 'Room Ready',
    message: `Room ${room.roomNumber} has been cleaned and is now available for check-in.`,
    icon: 'bi-check-circle',
    color: 'icon-green',
  });

  ToastService.show('Room Clean!', `Room ${room.roomNumber} is now available.`, 'success');
  renderOverview();
  renderTasks();
  renderHkRooms();
  renderLogs();
  NotifService.renderBell(currentSession.id);
}

function markMaintenance(roomId) {
  const room = DataService.getRooms().find(r => r.id === roomId);
  if (!room) return;
  if (!confirm(`Flag Room ${room.roomNumber} for Maintenance? It will be blocked from new bookings.`)) return;

  BookingEngine.updateRoomStatus(roomId, 'Maintenance');

  const hkLogs = DataService.getHKLogs();
  const myName = `${currentSession.firstName} ${currentSession.lastName}`;
  hkLogs.push({
    id: generateId('HK'),
    roomId,
    roomNumber: room.roomNumber,
    status: 'Maintenance',
    priority: 'High',
    assignedTo: myName,
    notes: 'Room flagged for maintenance during cleaning',
    createdAt: new Date().toISOString(),
    completedAt: null,
  });
  DataService.saveHKLogs(hkLogs);

  ToastService.show('Maintenance Flagged', `Room ${room.roomNumber} sent to maintenance.`, 'warning');
  renderOverview();
  renderTasks();
  renderHkRooms();
}

function resolveMaintenanceRoom(roomId) {
  const room = DataService.getRooms().find(r => r.id === roomId);
  if (!room) return;
  if (!confirm(`Mark Room ${room.roomNumber} maintenance as resolved? It will become Available.`)) return;

  BookingEngine.updateRoomStatus(roomId, 'Available');

  const hkLogs = DataService.getHKLogs();
  const idx = hkLogs.findIndex(l => l.roomId === roomId && l.status === 'Maintenance' && !l.completedAt);
  if (idx >= 0) {
    hkLogs[idx].completedAt = new Date().toISOString();
    hkLogs[idx].notes += ' — Resolved';
  }
  DataService.saveHKLogs(hkLogs);

  ToastService.show('Resolved!', `Room ${room.roomNumber} is now available again.`, 'success');
  renderOverview();
  renderTasks();
  renderHkRooms();
}

// ============================================================
// ADD NOTE MODAL
// ============================================================
function openAddNoteModal(roomId, roomNumber) {
  const modal = document.createElement('div');
  modal.className = 'modal fade';
  modal.id = 'noteModal';
  modal.innerHTML = `
    <div class="modal-dialog">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Add Note — Room ${roomNumber}</h5>
          <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body">
          <div class="mb-3">
            <label class="form-label">Priority</label>
            <select class="form-select" id="notePriority">
              <option>Normal</option><option>High</option><option>Low</option>
            </select>
          </div>
          <div class="mb-3">
            <label class="form-label">Note</label>
            <textarea class="form-control" id="noteText" rows="3" placeholder="Add cleaning notes or observations..."></textarea>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-outline-gold" data-bs-dismiss="modal">Cancel</button>
          <button class="btn btn-gold" onclick="saveNote('${roomId}','${roomNumber}')">Save Note</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(modal);
  const m = new bootstrap.Modal(modal);
  m.show();
  modal.addEventListener('hidden.bs.modal', () => modal.remove());
}

function saveNote(roomId, roomNumber) {
  const note = document.getElementById('noteText').value.trim();
  const priority = document.getElementById('notePriority').value;
  const myName = `${currentSession.firstName} ${currentSession.lastName}`;

  if (!note) { ToastService.show('Empty Note', 'Please enter a note.', 'warning'); return; }

  const hkLogs = DataService.getHKLogs();
  const existing = hkLogs.findIndex(l => l.roomId === roomId && !l.completedAt);
  if (existing >= 0) {
    hkLogs[existing].notes = note;
    hkLogs[existing].priority = priority;
  } else {
    hkLogs.push({
      id: generateId('HK'),
      roomId,
      roomNumber,
      status: DataService.getRooms().find(r => r.id === roomId)?.status || 'Unknown',
      priority,
      assignedTo: myName,
      notes: note,
      createdAt: new Date().toISOString(),
      completedAt: null,
    });
  }
  DataService.saveHKLogs(hkLogs);

  bootstrap.Modal.getInstance(document.getElementById('noteModal'))?.hide();
  ToastService.show('Note Saved', 'Cleaning note has been recorded.', 'success');
  renderTasks();
  renderLogs();
}

// ============================================================
// HK ROOMS GRID
// ============================================================
function renderHkRooms() {
  // Room grid section doesn't exist in current HTML - skip silently
  return;
}

function hkQuickStatus(roomId, status) {
  if (!status) return;
  if (status === 'Dirty') {
    BookingEngine.updateRoomStatus(roomId, 'Dirty');
    ToastService.show('Updated', `Room marked as Dirty.`, 'warning');
  } else if (status === 'Maintenance') {
    markMaintenance(roomId);
    return;
  }
  renderHkRooms();
  renderOverview();
  renderTasks();
}

// ============================================================
// LOGS
// ============================================================
function renderLogs() {
  const hkLogs = DataService.getHKLogs() || [];
  const logs = [...hkLogs].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const container = document.getElementById('hkHistoryList');
  if (!container) return;

  if (logs.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon"><i class="bi bi-clock"></i></div>
        <div class="empty-state-title">No history yet</div>
      </div>`;
    return;
  }

  container.innerHTML = logs.map(log => `
    <div class="d-flex align-items-center gap-3 p-3 mb-2 rounded" style="background:#f8f9fa;border:1px solid #e9ecef">
      <div class="stat-card-icon ${log.status === 'Available' ? 'icon-green' : log.status === 'Maintenance' ? 'icon-orange' : 'icon-red'}" style="width:36px;height:36px;font-size:0.9rem">
        <i class="bi bi-${log.status === 'Available' ? 'check-circle' : log.status === 'Maintenance' ? 'tools' : 'brush'}"></i>
      </div>
      <div class="flex-grow-1">
        <div class="d-flex justify-content-between align-items-center">
          <div class="fw-600 small">Room ${log.roomNumber} — ${getStatusBadge(log.status)}</div>
          <span class="text-xs text-muted">${formatDateTime(log.createdAt)}</span>
        </div>
        <div class="text-muted small">${log.notes || 'Standard cleaning'}</div>
        <div class="text-xs text-muted">By: ${log.assignedTo || '—'} ${log.completedAt ? '· Completed: ' + formatDateTime(log.completedAt) : ''}</div>
      </div>
    </div>`).join('');
}

function openAddLog() {
  populateRoomSelects();
  new bootstrap.Modal(document.getElementById('addLogModal')).show();
}

function saveLogEntry(e) {
  e.preventDefault();
  const roomId = document.getElementById('logRoom').value;
  const status = document.getElementById('logStatus').value;
  const priority = document.getElementById('logPriority').value;
  const notes = document.getElementById('logNotes').value.trim();
  const myName = `${currentSession.firstName} ${currentSession.lastName}`;

  if (!roomId || !status) { ToastService.show('Missing Fields', 'Please fill all required fields.', 'warning'); return; }

  const room = DataService.getRooms().find(r => r.id === roomId);
  const hkLogs = DataService.getHKLogs();
  hkLogs.push({
    id: generateId('HK'),
    roomId,
    roomNumber: room?.roomNumber || '?',
    status,
    priority,
    assignedTo: myName,
    notes,
    createdAt: new Date().toISOString(),
    completedAt: status === 'Available' ? new Date().toISOString() : null,
  });
  DataService.saveHKLogs(hkLogs);

  // Update room status if needed
  if (status === 'Available') {
    BookingEngine.updateRoomStatus(roomId, 'Available');
  }

  bootstrap.Modal.getInstance(document.getElementById('addLogModal'))?.hide();
  ToastService.show('Log Saved', `Cleaning log added for Room ${room?.roomNumber}.`, 'success');
  renderLogs();
  renderOverview();
  renderTasks();
  renderHkRooms();
}

// ============================================================
// ISSUE REPORTING
// ============================================================
function populateRoomSelects() {
  const rooms = DataService.getRooms();
  const options = `<option value="">Select room...</option>` + rooms.map(r => `<option value="${r.id}">Room ${r.roomNumber} — ${r.type} (${r.status})</option>`).join('');

  const issueRoom = document.getElementById('issueRoom');
  const logRoom = document.getElementById('logRoom');
  if (issueRoom) issueRoom.innerHTML = options;
  if (logRoom) logRoom.innerHTML = options;
}

function submitIssueReport(e) {
  e.preventDefault();
  const roomId = document.getElementById('issueRoom').value;
  const issueType = document.getElementById('issueType').value;
  const priority = document.getElementById('issuePriority').value;
  const desc = document.getElementById('issueDesc').value.trim();
  const markMaint = document.getElementById('markMaintenance').checked;
  const myName = `${currentSession.firstName} ${currentSession.lastName}`;

  if (!roomId) { ToastService.show('Select Room', 'Please select a room.', 'warning'); return; }

  const room = DataService.getRooms().find(r => r.id === roomId);

  // Create log entry
  const hkLogs = DataService.getHKLogs();
  hkLogs.push({
    id: generateId('HK'),
    roomId,
    roomNumber: room?.roomNumber || '?',
    status: 'Maintenance',
    priority,
    assignedTo: myName,
    notes: `[${issueType}] ${desc}`,
    createdAt: new Date().toISOString(),
    completedAt: null,
    issueType,
  });
  DataService.saveHKLogs(hkLogs);

  // Mark room as maintenance if selected
  if (markMaint) {
    BookingEngine.updateRoomStatus(roomId, 'Maintenance');
  }

  // Send notification
  DataService.addNotification({
    userId: null,
    type: 'maintenance',
    title: 'Maintenance Report',
    message: `Room ${room?.roomNumber}: [${issueType}] ${priority} priority — ${desc.substring(0, 50)}...`,
    icon: 'bi-tools',
    color: 'icon-orange',
  });

  ToastService.show('Report Submitted', `Maintenance issue reported for Room ${room?.roomNumber}.`, 'warning');
  e.target.reset();
  renderRecentReports();
  renderOverview();
  NotifService.renderBell(currentSession.id);
}

function renderRecentReports() {
  const hkLogs = DataService.getHKLogs() || [];
  const logs = hkLogs
    .filter(l => l.issueType)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);

  const container = document.getElementById('recentReports');
  if (!container) return;

  if (logs.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-state-icon"><i class="bi bi-clipboard-check"></i></div><div class="empty-state-title">No reports yet</div></div>`;
    return;
  }
  container.innerHTML = logs.map(log => `
    <div class="p-3 mb-2 rounded" style="background:rgba(243,156,18,0.06);border:1px solid rgba(243,156,18,0.2)">
      <div class="d-flex justify-content-between align-items-start mb-1">
        <div class="fw-600 small">Room ${log.roomNumber} — ${log.issueType}</div>
        <span class="badge ${log.priority === 'High' ? 'bg-danger' : 'bg-secondary'} small">${log.priority}</span>
      </div>
      <div class="text-muted small">${log.notes}</div>
      <div class="text-xs text-muted mt-1"><i class="bi bi-clock me-1"></i>${formatDateTime(log.createdAt)} · By ${log.assignedTo}</div>
      ${log.completedAt ? `<div class="text-success text-xs mt-1"><i class="bi bi-check-circle me-1"></i>Resolved ${formatDateTime(log.completedAt)}</div>` : `
        <button class="btn btn-sm btn-outline-gold mt-2" onclick="resolveMaintenanceRoom('${log.roomId}')">Mark Resolved</button>`}
    </div>`).join('');
}