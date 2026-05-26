// js/buyer.js
const API_URL = 'http://localhost:3000/api';
let cart = JSON.parse(localStorage.getItem('cart')) || [];
let currentProducts = [];

// Check authentication
if (!localStorage.getItem('token')) {
    window.location.href = '../../index.html';
}

const user = JSON.parse(localStorage.getItem('user'));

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
    
    if (page === 'products') loadProducts();
    if (page === 'cart') loadCart();
    if (page === 'orders') loadOrders();
}

// Load Products
async function loadProducts(category = 'all', search = '') {
    try {
        let url = `${API_URL}/products`;
        if (category !== 'all') url += `?category=${category}`;
        if (search) url += `${category !== 'all' ? '&' : '?'}search=${search}`;
        
        const response = await fetch(url, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        
        currentProducts = await response.json();
        displayProducts(currentProducts);
    } catch (error) {
        console.error('Error loading products:', error);
    }
}

function displayProducts(products) {
    const grid = document.getElementById('productsGrid');
    grid.innerHTML = products.map(product => `
        <div class="product-card">
            <img src="${product.image || '../../images/default-food.jpg'}" 
                 alt="${product.name}" 
                 class="product-image"
                 onerror="this.src='../../images/default-food.jpg'">
            <div class="product-details">
                <h3 class="product-name">${product.name}</h3>
                <p class="product-description">${product.description}</p>
                <div class="product-footer">
                    <span class="product-price">$${product.price.toFixed(2)}</span>
                    <button class="add-to-cart-btn" onclick="addToCart('${product._id}')">
                        <i class="fas fa-cart-plus"></i> Add to Cart
                    </button>
                </div>
            </div>
        </div>
    `).join('');
}

// Categories
document.querySelectorAll('.category-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        loadProducts(btn.dataset.category);
    });
});

// Search
document.getElementById('searchProducts').addEventListener('input', (e) => {
    const searchTerm = e.target.value;
    const activeCategory = document.querySelector('.category-btn.active').dataset.category;
    loadProducts(activeCategory, searchTerm);
});

// Cart Functions
function addToCart(productId) {
    const product = currentProducts.find(p => p._id === productId);
    const existingItem = cart.find(item => item.productId === productId);
    
    if (existingItem) {
        existingItem.quantity++;
    } else {
        cart.push({
            productId,
            name: product.name,
            price: product.price,
            quantity: 1,
            image: product.image
        });
    }
    
    saveCart();
    updateCartCount();
}

function removeFromCart(productId) {
    cart = cart.filter(item => item.productId !== productId);
    saveCart();
    loadCart();
    updateCartCount();
}

function updateQuantity(productId, change) {
    const item = cart.find(item => item.productId === productId);
    if (item) {
        item.quantity += change;
        if (item.quantity <= 0) {
            removeFromCart(productId);
        } else {
            saveCart();
            loadCart();
        }
    }
}

function saveCart() {
    localStorage.setItem('cart', JSON.stringify(cart));
}

function updateCartCount() {
    const count = cart.reduce((sum, item) => sum + item.quantity, 0);
    document.querySelector('.cart-count').textContent = count;
}

function loadCart() {
    const cartItems = document.getElementById('cartItems');
    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    
    cartItems.innerHTML = cart.map(item => `
        <div class="cart-item">
            <div class="item-info">
                <h4>${item.name}</h4>
                <p>$${item.price.toFixed(2)} each</p>
            </div>
            <div class="quantity-controls">
                <button onclick="updateQuantity('${item.productId}', -1)">-</button>
                <span>${item.quantity}</span>
                <button onclick="updateQuantity('${item.productId}', 1)">+</button>
            </div>
            <div class="item-total">
                $${(item.price * item.quantity).toFixed(2)}
            </div>
            <button class="remove-btn" onclick="removeFromCart('${item.productId}')">
                <i class="fas fa-trash"></i>
            </button>
        </div>
    `).join('');
    
    document.getElementById('cartTotal').textContent = `$${total.toFixed(2)}`;
}

// Checkout
function showCheckout() {
    if (cart.length === 0) {
        alert('Your cart is empty!');
        return;
    }
    document.getElementById('checkoutModal').classList.add('active');
}

function closeCheckout() {
    document.getElementById('checkoutModal').classList.remove('active');
}

document.getElementById('checkoutForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const paymentMethod = document.querySelector('input[name="payment"]:checked').value;
    
    try {
        const response = await fetch(`${API_URL}/orders`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify({
                products: cart.map(item => ({
                    productId: item.productId,
                    quantity: item.quantity
                })),
                paymentMethod
            })
        });
        
        if (response.ok) {
            alert('Order placed successfully!');
            cart = [];
            saveCart();
            updateCartCount();
            closeCheckout();
            navigateTo('orders');
        }
    } catch (error) {
        console.error('Checkout error:', error);
        alert('Failed to place order');
    }
});

// Load Orders
async function loadOrders() {
    try {
        const response = await fetch(`${API_URL}/orders`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        
        const orders = await response.json();
        displayOrders(orders);
    } catch (error) {
        console.error('Error loading orders:', error);
    }
}

function displayOrders(orders) {
    const ordersList = document.getElementById('ordersList');
    ordersList.innerHTML = orders.map(order => `
        <div class="order-card">
            <div class="order-header">
                <span>Order #${order._id.slice(-6)}</span>
                <span class="order-status status-${order.status}">${order.status}</span>
            </div>
            <div class="order-items">
                ${order.products.map(item => `
                    <p>${item.product.name} x ${item.quantity} - $${(item.price * item.quantity).toFixed(2)}</p>
                `).join('')}
            </div>
            <div class="order-footer">
                <strong>Total: $${order.totalAmount.toFixed(2)}</strong>
                <span>Payment: ${order.paymentMethod}</span>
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
updateCartCount();
loadProducts();