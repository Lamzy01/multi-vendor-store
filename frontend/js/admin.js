// js/admin.js
const API_URL = 'http://localhost:3000/api';

// Check authentication
if (!localStorage.getItem('token')) {
    window.location.href = '../../index.html';
}

const user = JSON.parse(localStorage.getItem('user'));
if (user.role !== 'admin') {
    window.location.href = '../../index.html';
}

// Navigation
document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        const page = e.target.closest('.nav-link').dataset.page;
        navigateTo(page);
    });
});

function navigateTo(page) {
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    
    document.querySelector(`[data-page="${page}"]`).classList.add('active');
    document.getElementById(`${page}-page`).classList.add('active');
    
    if (page === 'dashboard') loadDashboard();
    if (page === 'sellers') loadSellers();
    if (page === 'buyers') loadBuyers();
    if (page === 'orders') loadAllOrders();
}

// Load Dashboard
async function loadDashboard() {
    try {
        const [sellersRes, buyersRes, ordersRes] = await Promise.all([
            fetch(`${API_URL}/admin/users?role=seller`, {
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            }),
            fetch(`${API_URL}/admin/users?role=buyer`, {
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            }),
            fetch(`${API_URL}/orders`, {
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            })
        ]);
        
        const sellers = await sellersRes.json();
        const buyers = await buyersRes.json();
        const orders = await ordersRes.json();
        
        document.getElementById('totalSellers').textContent = sellers.length;
        document.getElementById('totalBuyers').textContent = buyers.length;
        document.getElementById('allOrders').textContent = orders.length;
        
        const revenue = orders.reduce((sum, order) => sum + order.totalAmount, 0);
        document.getElementById('allRevenue').textContent = `$${revenue.toFixed(2)}`;
    } catch (error) {
        console.error('Error loading dashboard:', error);
    }
}

// Load Sellers
async function loadSellers() {
    try {
        const response = await fetch(`${API_URL}/admin/users?role=seller`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        
        const sellers = await response.json();
        displayUsers('sellersTable', sellers);
    } catch (error) {
        console.error('Error loading sellers:', error);
    }
}

// Load Buyers
async function loadBuyers() {
    try {
        const response = await fetch(`${API_URL}/admin/users?role=buyer`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        
        const buyers = await response.json();
        displayUsers('buyersTable', buyers);
    } catch (error) {
        console.error('Error loading buyers:', error);
    }
}

function displayUsers(tableId, users) {
    const tbody = document.querySelector(`#${tableId} tbody`);
    tbody.innerHTML = users.map(user => `
        <tr>
            <td>${user.username}</td>
            <td>${user.email}</td>
            <td>
                <span class="status-badge status-${user.status}">
                    ${user.status}
                </span>
            </td>
            <td>${new Date(user.createdAt).toLocaleDateString()}</td>
            <td>
                ${user.status === 'active' ? 
                    `<button class="action-btn suspend-btn" onclick="updateUserStatus('${user._id}', 'suspended')">
                        Suspend
                    </button>` :
                    `<button class="action-btn activate-btn" onclick="updateUserStatus('${user._id}', 'active')">
                        Activate
                    </button>`
                }
                <button class="action-btn remove-btn" onclick="removeUser('${user._id}')">
                    Remove
                </button>
            </td>
        </tr>
    `).join('');
}

async function updateUserStatus(userId, status) {
    try {
        const response = await fetch(`${API_URL}/admin/users/${userId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify({ status })
        });
        
        if (response.ok) {
            alert(`User ${status}!`);
            loadSellers();
            loadBuyers();
        }
    } catch (error) {
        console.error('Error updating user status:', error);
    }
}

async function removeUser(userId) {
    if (confirm('Are you sure you want to remove this user? This action cannot be undone.')) {
        try {
            const response = await fetch(`${API_URL}/admin/users/${userId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });
            
            if (response.ok) {
                alert('User removed!');
                loadSellers();
                loadBuyers();
            }
        } catch (error) {
            console.error('Error removing user:', error);
        }
    }
}

// Load All Orders
async function loadAllOrders() {
    try {
        const response = await fetch(`${API_URL}/orders`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        
        const orders = await response.json();
        displayAllOrders(orders);
    } catch (error) {
        console.error('Error loading orders:', error);
    }
}

function displayAllOrders(orders) {
    const ordersList = document.getElementById('adminOrdersList');
    ordersList.innerHTML = orders.map(order => `
        <div class="order-card">
            <div class="order-header">
                <h3>Order #${order._id.slice(-6)}</h3>
                <span class="status-badge status-${order.status}">${order.status}</span>
            </div>
            <div class="order-details">
                <p><strong>Buyer:</strong> ${order.buyer?.username} (${order.buyer?.email})</p>
                <p><strong>Seller:</strong> ${order.seller?.username} (${order.seller?.email})</p>
                <p><strong>Products:</strong></p>
                <ul>
                    ${order.products.map(item => `
                        <li>${item.product?.name || 'Product'} x ${item.quantity}</li>
                    `).join('')}
                </ul>
            </div>
            <div class="order-meta">
                <span><strong>Total:</strong> $${order.totalAmount.toFixed(2)}</span>
                <span><strong>Payment:</strong> ${order.paymentMethod}</span>
                <span><strong>Date:</strong> ${new Date(order.createdAt).toLocaleString()}</span>
            </div>
        </div>
    `).join('');
}

// Dark Mode
function toggleDarkMode() {
    document.body.classList.toggle('dark-mode');
    const icon = document.querySelector('.dark-toggle i');
    icon.classList.toggle('fa-moon');
    icon.classList.toggle('fa-sun');
    localStorage.setItem('darkMode', document.body.classList.contains('dark-mode'));
}

// Check saved dark mode preference
if (localStorage.getItem('darkMode') === 'true') {
    document.body.classList.add('dark-mode');
    document.querySelector('.dark-toggle i').classList.replace('fa-moon', 'fa-sun');
}

// Logout
function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '../../index.html';
}

// Initialize
loadDashboard();