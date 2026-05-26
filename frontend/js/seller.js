// js/seller.js
const API_URL = 'http://localhost:3000/api';

// Check authentication
if (!localStorage.getItem('token')) {
    window.location.href = '../../index.html';
}

const user = JSON.parse(localStorage.getItem('user'));
if (user.role !== 'seller') {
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
    if (page === 'products') loadSellerProducts();
    if (page === 'orders') loadSellerOrders();
}

// Load Dashboard
async function loadDashboard() {
    try {
        const [productsRes, ordersRes] = await Promise.all([
            fetch(`${API_URL}/products?seller=${user.id}`, {
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            }),
            fetch(`${API_URL}/orders`, {
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            })
        ]);
        
        const products = await productsRes.json();
        const orders = await ordersRes.json();
        
        document.getElementById('totalProducts').textContent = products.length;
        document.getElementById('totalOrders').textContent = orders.length;
        
        const revenue = orders.reduce((sum, order) => sum + order.totalAmount, 0);
        document.getElementById('totalRevenue').textContent = `$${revenue.toFixed(2)}`;
    } catch (error) {
        console.error('Error loading dashboard:', error);
    }
}

// Product Management
function showAddProduct() {
    document.getElementById('modalTitle').textContent = 'Add Product';
    document.getElementById('productForm').reset();
    document.getElementById('productId').value = '';
    document.getElementById('productModal').classList.add('active');
}

function closeProductModal() {
    document.getElementById('productModal').classList.remove('active');
}

document.getElementById('productForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const productId = document.getElementById('productId').value;
    const formData = new FormData();
    
    formData.append('name', document.getElementById('productName').value);
    formData.append('description', document.getElementById('productDescription').value);
    formData.append('price', document.getElementById('productPrice').value);
    formData.append('category', document.getElementById('productCategory').value);
    
    const imageFile = document.getElementById('productImage').files[0];
    if (imageFile) {
        formData.append('image', imageFile);
    }
    
    const url = productId ? `${API_URL}/products/${productId}` : `${API_URL}/products`;
    const method = productId ? 'PUT' : 'POST';
    
    try {
        const response = await fetch(url, {
            method,
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: formData
        });
        
        if (response.ok) {
            alert(productId ? 'Product updated!' : 'Product added!');
            closeProductModal();
            loadSellerProducts();
        }
    } catch (error) {
        console.error('Error saving product:', error);
        alert('Failed to save product');
    }
});

async function loadSellerProducts() {
    try {
        const response = await fetch(`${API_URL}/products?seller=${user.id}`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        
        const products = await response.json();
        displaySellerProducts(products);
    } catch (error) {
        console.error('Error loading products:', error);
    }
}

function displaySellerProducts(products) {
    const grid = document.getElementById('sellerProductsGrid');
    grid.innerHTML = products.map(product => `
        <div class="product-card">
            <img src="${product.image || '../../images/default-food.jpg'}" 
                 alt="${product.name}" 
                 class="product-image"
                 onerror="this.src='../../images/default-food.jpg'">
            <div class="product-details">
                <h3>${product.name}</h3>
                <p>${product.description}</p>
                <p><strong>Category:</strong> ${product.category}</p>
                <p><strong>Price:</strong> $${product.price.toFixed(2)}</p>
                <div class="product-actions">
                    <button class="edit-btn" onclick="editProduct('${product._id}')">
                        <i class="fas fa-edit"></i> Edit
                    </button>
                    <button class="delete-btn" onclick="deleteProduct('${product._id}')">
                        <i class="fas fa-trash"></i> Delete
                    </button>
                </div>
            </div>
        </div>
    `).join('');
}

async function editProduct(productId) {
    try {
        const response = await fetch(`${API_URL}/products?seller=${user.id}`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        
        const products = await response.json();
        const product = products.find(p => p._id === productId);
        
        if (product) {
            document.getElementById('modalTitle').textContent = 'Edit Product';
            document.getElementById('productId').value = product._id;
            document.getElementById('productName').value = product.name;
            document.getElementById('productDescription').value = product.description;
            document.getElementById('productPrice').value = product.price;
            document.getElementById('productCategory').value = product.category;
            document.getElementById('productModal').classList.add('active');
        }
    } catch (error) {
        console.error('Error loading product:', error);
    }
}

async function deleteProduct(productId) {
    if (confirm('Are you sure you want to delete this product?')) {
        try {
            const response = await fetch(`${API_URL}/products/${productId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });
            
            if (response.ok) {
                alert('Product deleted!');
                loadSellerProducts();
            }
        } catch (error) {
            console.error('Error deleting product:', error);
            alert('Failed to delete product');
        }
    }
}

// Order Management
async function loadSellerOrders() {
    try {
        const response = await fetch(`${API_URL}/orders`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        
        const orders = await response.json();
        displaySellerOrders(orders);
    } catch (error) {
        console.error('Error loading orders:', error);
    }
}

function displaySellerOrders(orders) {
    const ordersList = document.getElementById('sellerOrdersList');
    ordersList.innerHTML = orders.map(order => `
        <div class="order-card">
            <div class="order-header">
                <span>Order #${order._id.slice(-6)}</span>
                <span>Buyer: ${order.buyer?.username || 'Unknown'}</span>
                <span class="order-status status-${order.status}">${order.status}</span>
            </div>
            <div class="order-items">
                ${order.products.map(item => `
                    <p>${item.product?.name || 'Product'} x ${item.quantity}</p>
                `).join('')}
            </div>
            <div class="order-actions">
                <strong>Total: $${order.totalAmount.toFixed(2)}</strong>
                <select onchange="updateOrderStatus('${order._id}', this.value)">
                    <option value="">Update Status</option>
                    <option value="confirmed">Confirm</option>
                    <option value="preparing">Preparing</option>
                    <option value="ready">Ready</option>
                    <option value="delivered">Delivered</option>
                </select>
            </div>
        </div>
    `).join('');
}

async function updateOrderStatus(orderId, status) {
    if (!status) return;
    
    try {
        // Note: You'd need to add this endpoint to your backend
        const response = await fetch(`${API_URL}/orders/${orderId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify({ status })
        });
        
        if (response.ok) {
            loadSellerOrders();
        }
    } catch (error) {
        console.error('Error updating order:', error);
    }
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