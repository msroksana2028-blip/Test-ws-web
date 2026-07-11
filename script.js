// ============================================
// WhatsApp Manager Dashboard - Complete JS
// ============================================

// API Configuration
let API_BASE = localStorage.getItem('apiBaseUrl') || 'https://ws-income-ckk2.onrender.com';

// ============================================
// INITIALIZATION
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('apiBaseUrl').value = API_BASE;
    initNavigation();
    loadDashboard();
    loadAccounts();
    loadAccountSelects();
    loadAISettings();
    
    // Refresh every 30 seconds
    setInterval(loadDashboard, 30000);
    setInterval(loadAccounts, 30000);
});

// ============================================
// NAVIGATION
// ============================================

function initNavigation() {
    // Menu clicks
    document.querySelectorAll('.menu-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const page = item.dataset.page;
            
            // Update active menu
            document.querySelectorAll('.menu-item').forEach(m => m.classList.remove('active'));
            item.classList.add('active');
            
            // Show page
            document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
            document.getElementById(page).classList.add('active');
            
            // Load page data
            switch(page) {
                case 'dashboard': loadDashboard(); break;
                case 'accounts': loadAccounts(); break;
                case 'messages': loadAccountSelects(); break;
                case 'send': loadAccountSelects(); loadBulkAccounts(); break;
                case 'settings': loadAISettings(); break;
            }
            
            // Close mobile sidebar
            document.getElementById('sidebar').classList.remove('open');
        });
    });
    
    // Mobile toggle
    document.getElementById('menuToggle').addEventListener('click', () => {
        document.getElementById('sidebar').classList.toggle('open');
    });
}

// ============================================
// API HELPERS
// ============================================

async function apiCall(endpoint, options = {}) {
    try {
        const url = `${API_BASE}${endpoint}`;
        const res = await fetch(url, {
            headers: { 'Content-Type': 'application/json' },
            ...options
        });
        return await res.json();
    } catch (err) {
        console.error('API Error:', err);
        showToast('Cannot connect to server', 'error');
        return null;
    }
}

// ============================================
// TOAST NOTIFICATION
// ============================================

function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast toast-${type} show`;
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// ============================================
// DASHBOARD
// ============================================

async function loadDashboard() {
    // Check server health
    const health = await apiCall('/health');
    
    if (health && health.status === 'ok') {
        document.getElementById('serverStatusDot').className = 'status-dot online';
        document.getElementById('serverStatusText').textContent = 'Server Online';
        document.getElementById('serverTime').textContent = new Date(health.time).toLocaleString();
    } else {
        document.getElementById('serverStatusDot').className = 'status-dot offline';
        document.getElementById('serverStatusText').textContent = 'Server Offline';
    }
    
    // Load stats
    const stats = await apiCall('/api/stats');
    if (stats) {
        animateCounter('totalAccounts', stats.totalAccounts || 0);
        animateCounter('connectedAccounts', stats.connectedAccounts || 0);
        animateCounter('totalMessages', stats.totalMessages || 0);
        animateCounter('aiEnabled', stats.aiEnabledAccounts || 0);
    }
}

function animateCounter(id, target) {
    const el = document.getElementById(id);
    const current = parseInt(el.textContent) || 0;
    const diff = target - current;
    const steps = 20;
    const increment = diff / steps;
    let step = 0;
    
    const timer = setInterval(() => {
        step++;
        el.textContent = Math.round(current + increment * step);
        if (step >= steps) {
            el.textContent = target;
            clearInterval(timer);
        }
    }, 30);
}

// ============================================
// ACCOUNTS
// ============================================

async function loadAccounts() {
    const grid = document.getElementById('accountsGrid');
    const accounts = await apiCall('/api/accounts');
    
    if (!accounts || accounts.length === 0) {
        grid.innerHTML = `
            <div class="loading">
                <div class="spinner"></div>
                <p>No accounts yet. Add your first account!</p>
            </div>
        `;
        return;
    }
    
    grid.innerHTML = accounts.map(acc => `
        <div class="account-card">
            <div class="account-header">
                <div>
                    <div class="account-phone">+${acc.phone || 'Unknown'}</div>
                    <div class="account-name">${acc.name || 'No name'}</div>
                </div>
                <span class="account-badge badge-${acc.status === 'connected' ? 'connected' : acc.status === 'pair_ready' ? 'pair' : 'disconnected'}">
                    ${acc.status || 'unknown'}
                </span>
            </div>
            
            <div class="account-stats">
                <span><i class="fas fa-envelope"></i> ${acc.messageCount || 0} msgs</span>
                <span><i class="fas fa-robot"></i> AI: ${acc.aiEnabled ? 'ON' : 'OFF'}</span>
            </div>
            
            <div class="account-actions">
                <button class="btn btn-sm btn-primary" onclick="copyToClipboard('${acc.id}')">
                    <i class="fas fa-copy"></i> ID
                </button>
                <button class="btn btn-sm btn-danger" onclick="disconnectAccount('${acc.id}')">
                    <i class="fas fa-sign-out-alt"></i> Disconnect
                </button>
            </div>
        </div>
    `).join('');
}

// ============================================
// PAIR CODE MODAL
// ============================================

function openPairModal() {
    document.getElementById('pairModal').classList.add('show');
    document.getElementById('pairResult').innerHTML = '';
    document.getElementById('pairPhone').value = '';
}

function closePairModal() {
    document.getElementById('pairModal').classList.remove('show');
}

async function getPairCode() {
    const phone = document.getElementById('pairPhone').value.trim();
    const btn = document.getElementById('pairBtn');
    const result = document.getElementById('pairResult');
    
    if (!phone) {
        showToast('Please enter phone number', 'error');
        return;
    }
    
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner" style="width:20px;height:20px;"></div> Getting code...';
    
    const data = await apiCall('/api/pair', {
        method: 'POST',
        body: JSON.stringify({ phone: phone.replace(/\D/g, '') })
    });
    
    if (data && data.success) {
        result.innerHTML = `
            <div class="pair-code-display">${data.code}</div>
            <p class="text-center">📱 Open WhatsApp → <b>Linked Devices</b> → <b>Link Device</b></p>
            <p class="text-center text-muted">Enter the 8-digit code shown above</p>
            <p class="text-center text-muted">Session: ${data.sessionId}</p>
        `;
        showToast('Pair code generated!', 'success');
        
        // Start polling for connection
        pollConnection(data.sessionId);
    } else {
        result.innerHTML = `<p class="text-red text-center">❌ ${data?.error || 'Failed'}</p>`;
        showToast('Failed to get pair code', 'error');
    }
    
    btn.disabled = false;
    btn.innerHTML = '<i class="fas fa-key"></i> Get Pair Code';
}

async function pollConnection(sessionId) {
    const interval = setInterval(async () => {
        const status = await apiCall(`/api/account/${sessionId}`);
        if (status && status.status === 'connected') {
            clearInterval(interval);
            showToast('✅ Account connected successfully!', 'success');
            closePairModal();
            loadAccounts();
            loadDashboard();
        }
    }, 3000);
    
    // Stop after 5 minutes
    setTimeout(() => clearInterval(interval), 300000);
}

// ============================================
// SEND MESSAGE
// ============================================

async function loadAccountSelects() {
    const accounts = await apiCall('/api/accounts');
    const connected = accounts?.filter(a => a.status === 'connected') || [];
    
    // Messages page select
    const msgSelect = document.getElementById('msgAccountSelect');
    msgSelect.innerHTML = '<option value="">-- Select Account --</option>' +
        connected.map(a => `<option value="${a.id}">+${a.phone} - ${a.name || 'Unknown'}</option>`).join('');
    
    // Send page select
    const sendSelect = document.getElementById('sendFromAccount');
    sendSelect.innerHTML = '<option value="">-- Select Account --</option>' +
        connected.map(a => `<option value="${a.id}">+${a.phone}</option>`).join('');
}

function loadBulkAccounts() {
    apiCall('/api/accounts').then(accounts => {
        const connected = accounts?.filter(a => a.status === 'connected') || [];
        document.getElementById('bulkAccounts').innerHTML = connected.map(a => `
            <label class="checkbox-item">
                <input type="checkbox" value="${a.id}">
                +${a.phone}
            </label>
        `).join('');
    });
}

async function sendMessage() {
    const id = document.getElementById('sendFromAccount').value;
    const to = document.getElementById('sendTo').value.trim();
    const text = document.getElementById('sendText').value.trim();
    
    if (!id || !to || !text) {
        showToast('Please fill all fields', 'error');
        return;
    }
    
    const data = await apiCall('/api/send', {
        method: 'POST',
        body: JSON.stringify({ id, to, text })
    });
    
    if (data && data.success) {
        document.getElementById('sendResult').innerHTML = '<p class="text-green mt-20">✅ Message sent!</p>';
        showToast('Message sent!', 'success');
        document.getElementById('sendText').value = '';
    } else {
        document.getElementById('sendResult').innerHTML = `<p class="text-red mt-20">❌ ${data?.error || 'Failed'}</p>`;
        showToast('Failed to send', 'error');
    }
}

async function bulkSend() {
    const checkboxes = document.querySelectorAll('#bulkAccounts input:checked');
    const ids = Array.from(checkboxes).map(cb => cb.value);
    const to = document.getElementById('bulkTo').value.trim();
    const text = document.getElementById('bulkText').value.trim();
    
    if (ids.length === 0 || !to || !text) {
        showToast('Please fill all fields and select accounts', 'error');
        return;
    }
    
    const data = await apiCall('/api/bulk-send', {
        method: 'POST',
        body: JSON.stringify({ ids, to, text })
    });
    
    if (data && data.success) {
        const results = data.results.map(r => 
            `${r.id}: ${r.success ? '✅' : '❌ ' + r.error}`
        ).join('<br>');
        document.getElementById('bulkResult').innerHTML = `<div class="mt-20">${results}</div>`;
        showToast('Bulk send completed!', 'success');
    }
}

// ============================================
// MESSAGES
// ============================================

async function loadMessages() {
    const id = document.getElementById('msgAccountSelect').value;
    const container = document.getElementById('messagesContainer');
    
    if (!id) {
        container.innerHTML = '<div class="loading">Select an account</div>';
        return;
    }
    
    container.innerHTML = '<div class="loading"><div class="spinner"></div>Loading messages...</div>';
    
    const data = await apiCall(`/api/messages/${id}`);
    
    if (data && data.messages && data.messages.length > 0) {
        container.innerHTML = data.messages.map(msg => `
            <div class="message-item">
                <div class="message-header">
                    <span class="message-direction direction-${msg.direction}">
                        ${msg.direction === 'sent' ? '📤 Sent' : '📥 Received'}
                    </span>
                    <span class="message-time">${new Date(msg.time).toLocaleString()}</span>
                </div>
                <div class="message-text">${escapeHtml(msg.text)}</div>
                ${msg.userName ? `<small>👤 ${msg.userName}</small>` : ''}
            </div>
        `).join('');
    } else {
        container.innerHTML = '<div class="loading">No messages found</div>';
    }
}

// ============================================
// AI SETTINGS
// ============================================

async function loadAISettings() {
    const accounts = await apiCall('/api/accounts');
    const list = document.getElementById('aiSettingsList');
    
    if (!accounts || accounts.length === 0) {
        list.innerHTML = '<p class="text-muted">No accounts found</p>';
        return;
    }
    
    list.innerHTML = accounts.map(acc => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:15px 0;border-bottom:1px solid var(--border);">
            <div>
                <strong>+${acc.phone}</strong>
                <small class="text-muted"> (${acc.name || 'Unknown'})</small>
                <br><small>${acc.status}</small>
            </div>
            <div class="toggle-container">
                <span class="text-muted" style="font-size:12px;">AI</span>
                <div class="toggle ${acc.aiEnabled ? 'active' : ''}" 
                     onclick="toggleAI('${acc.id}', ${!acc.aiEnabled})">
                </div>
            </div>
        </div>
    `).join('');
}

async function toggleAI(id, enabled) {
    const data = await apiCall('/api/ai-toggle', {
        method: 'POST',
        body: JSON.stringify({ id, enabled })
    });
    
    if (data && data.success) {
        showToast(`AI ${enabled ? 'ON ✅' : 'OFF ❌'} for this account`, 'success');
        loadAISettings();
        loadAccounts();
    }
}

// ============================================
// DISCONNECT
// ============================================

async function disconnectAccount(id) {
    if (!confirm('Are you sure you want to disconnect this account?')) return;
    
    const data = await apiCall(`/api/disconnect/${id}`, { method: 'POST' });
    
    if (data && data.success) {
        showToast('Account disconnected', 'success');
        loadAccounts();
        loadDashboard();
    }
}

// ============================================
// UTILITIES
// ============================================

function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        showToast('Copied!', 'success');
    });
}

function saveApiUrl() {
    API_BASE = document.getElementById('apiBaseUrl').value;
    localStorage.setItem('apiBaseUrl', API_BASE);
    showToast('API URL saved!', 'success');
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Character counter
document.addEventListener('input', (e) => {
    if (e.target.id === 'sendText') {
        document.getElementById('charCount').textContent = `${e.target.value.length} characters`;
    }
});
