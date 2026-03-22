// src/Pages/OrdersPage.jsx
import React, { useState, useEffect } from "react";
import {
  collection,
  getDocs,
  addDoc,
  writeBatch,
  doc,
  query,
  where,
  updateDoc,
} from "firebase/firestore";
import { db } from "../Firebase/firebase";
import Sidebar from "../components/UI/Sidebar";
import Header from "../components/UI/Headers";
import { useSidebar } from "../context/SidebarContext";
import FloatingCheckout from "../components/UI/FloatingCheckout";
import ProductSearch from "../components/products/ProductSearch";
import OrderConfirmationDialog from "../components/UI/OrderConfirmationDialog";
import SuccessAnimation from "../components/UI/SuccessAnimation";
import StaffOrderManagement from "../components/orders/StaffOrderManagement";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faSearch,
  faSort,
  faShoppingCart,
  faExclamationTriangle,
  faClipboardList,
} from "@fortawesome/free-solid-svg-icons";
import { StockConverter } from "../components/products/utils/stockConverter";
import "../styles/orders.scss";

// Normalize customer name for case-insensitive operations
const normalizeCustomerName = (name) => {
  return name ? name.trim().toLowerCase() : "";
};

// Properly capitalize customer name
const capitalizeCustomerName = (name) => {
  if (!name || name.trim() === "") return name;

  return name
    .trim()
    .toLowerCase()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

export default function OrdersPage() {
  const { isCollapsed } = useSidebar();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [cart, setCart] = useState({});
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedPackagingType, setSelectedPackagingType] = useState("");
  const [selectedProductType, setSelectedProductType] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [sortBy, setSortBy] = useState("name");
  const [sortOrder, setSortOrder] = useState("asc");
  const [loading, setLoading] = useState(true);
  const [recentCustomers, setRecentCustomers] = useState([]);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [pendingOrder, setPendingOrder] = useState(null);
  const [debounceTimer, setDebounceTimer] = useState(null);
  const [showSuccessAnimation, setShowSuccessAnimation] = useState(false);
  const [customerDiscounts, setCustomerDiscounts] = useState([]);
  const [activeTab, setActiveTab] = useState("create");

  // Fetch categories from Firestore
  const fetchCategories = async () => {
    try {
      const categoriesSnapshot = await getDocs(collection(db, "categories"));
      const categoriesData = categoriesSnapshot.docs.map((doc) => ({
        id: doc.id,
        name: doc.data().name,
      }));

      const uniqueCategories = [
        ...new Set(categoriesData.map((cat) => cat.name)),
      ];

      const sortedCategories = uniqueCategories.sort((a, b) =>
        a.localeCompare(b)
      );

      setCategories(sortedCategories);
    } catch (error) {
      console.error("Error fetching categories:", error);
      setCategories([]);
    }
  };

  // Fetch products
  const fetchProducts = async () => {
    try {
      setLoading(true);
      const snapshot = await getDocs(collection(db, "products"));
      const productsData = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setProducts(productsData);

      await fetchCategories();
    } catch (error) {
      console.error("Error fetching products:", error);
    } finally {
      setLoading(false);
    }
  };

  // Fetch recent customers
  const fetchRecentCustomers = async () => {
    try {
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

      const ordersQuery = query(
        collection(db, "orders"),
        where("createdAt", ">=", oneWeekAgo)
      );
      const snapshot = await getDocs(ordersQuery);

      const uniqueCustomers = new Set();
      const customers = [];

      snapshot.docs.forEach((doc) => {
        const orderData = doc.data();
        if (orderData.customerName && orderData.customerName.trim() !== "") {
          const normalizedName = normalizeCustomerName(orderData.customerName);
          if (!uniqueCustomers.has(normalizedName)) {
            uniqueCustomers.add(normalizedName);
            customers.push(capitalizeCustomerName(orderData.customerName));
          }
        }
      });

      setRecentCustomers(customers.slice(0, 5));
    } catch (error) {
      console.error("Error fetching recent customers:", error);
    }
  };

  // Fetch customer discounts
  useEffect(() => {
    if (customerName && customerName !== "Walk-in Customer") {
      fetchCustomerDiscounts(customerName);
    } else {
      setCustomerDiscounts([]);
    }
  }, [customerName]);

  const fetchCustomerDiscounts = async (customerName) => {
    try {
      const normalizedName = normalizeCustomerName(customerName);
      const discountsQuery = query(
        collection(db, "customerDiscounts"),
        where("customerNameLower", "==", normalizedName)
      );
      const snapshot = await getDocs(discountsQuery);

      if (!snapshot.empty) {
        setCustomerDiscounts(snapshot.docs[0].data().discounts || []);
      } else {
        setCustomerDiscounts([]);
      }
    } catch (error) {
      console.error("Error fetching customer discounts:", error);
      setCustomerDiscounts([]);
    }
  };

  // Calculate discounted price
  const getDiscountedPrice = (product) => {
    if (!customerDiscounts.length) return product.price;

    const activeDiscounts = customerDiscounts.filter((d) => d.active);
    const categoryDiscount = activeDiscounts.find(
      (d) => d.category === product.category
    );

    if (!categoryDiscount) return product.price;

    let discountedPrice;
    if (categoryDiscount.discountType === "percentage") {
      discountedPrice =
        product.price * (1 - categoryDiscount.discountValue / 100);
    } else {
      if (product.category === "LARGE") {
        if (product.price >= 100) {
          discountedPrice = product.price - categoryDiscount.discountValue;
        } else {
          discountedPrice =
            product.price - categoryDiscount.discountValue / 100;
        }
      } else {
        discountedPrice = product.price - categoryDiscount.discountValue;
      }
    }

    return Math.max(0, discountedPrice);
  };

  // Customer name change handler
  const handleCustomerNameChange = (name) => {
    setCustomerName(name);
    if (debounceTimer) clearTimeout(debounceTimer);
    if (name && name.trim() !== "" && name !== "Walk-in Customer") {
      // Your existing logic here
    }
  };

  // Product selection functions
  const toggleProduct = (id) => {
    const product = products.find((p) => p.id === id);
    const availableStock = StockConverter.getAvailableStock(product, products);
    if (product && availableStock === 0) return;

    setCart((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        checked: !prev[id]?.checked,
        quantity: prev[id]?.quantity || 1,
      },
    }));
  };

  const changeQuantity = (id, delta) => {
    const product = products.find((p) => p.id === id);
    const availableStock = StockConverter.getAvailableStock(product, products);
    const currentQty = cart[id]?.quantity || 1;
    const newQty = Math.max(1, currentQty + delta);

    if (product && newQty > availableStock) {
      alert(`Only ${availableStock} items available in stock`);
      return;
    }

    setCart((prev) => ({
      ...prev,
      [id]: { ...prev[id], checked: true, quantity: newQty },
    }));
  };

  const setQuantity = (id, quantity) => {
    const product = products.find((p) => p.id === id);
    const availableStock = StockConverter.getAvailableStock(product, products);
    const newQty = Math.max(1, parseInt(quantity) || 1);

    if (product && newQty > availableStock) {
      alert(`Only ${availableStock} items available in stock`);
      return;
    }

    setCart((prev) => ({
      ...prev,
      [id]: { ...prev[id], checked: true, quantity: newQty },
    }));
  };

  const removeFromCart = (id) => {
    setCart((prev) => {
      const newCart = { ...prev };
      delete newCart[id];
      return newCart;
    });
  };

  const handleDialogQuantityChange = (itemId, delta) => {
    changeQuantity(itemId, delta);
  };

  const handleDialogRemoveItem = (itemId) => {
    removeFromCart(itemId);
  };

  // Updated search handler
  const handleSearch = (term, category, packagingType = "", type = "") => {
    setSearchTerm(term.toLowerCase());
    setSelectedCategory(category);
    setSelectedPackagingType(packagingType);
    setSelectedProductType(type);
  };

  const clearAllFilters = () => {
    setSearchTerm("");
    setSelectedCategory("");
    setSelectedPackagingType("");
    setSelectedProductType("");
  };

  // Simple totals calculation
  const getTotals = () => {
    let totalItems = 0;
    let totalAmount = 0;

    products.forEach((p) => {
      const item = cart[p.id];
      if (item?.checked) {
        const discountedPrice = getDiscountedPrice(p);
        const quantity = item.quantity;
        totalItems += quantity;
        totalAmount += discountedPrice * quantity;
      }
    });

    return { totalItems, totalAmount };
  };

  const { totalItems, totalAmount } = getTotals();

  const cartItems = products
    .filter((p) => cart[p.id]?.checked)
    .map((p) => ({
      id: p.id,
      name: p.name,
      price: p.price,
      discountedPrice: getDiscountedPrice(p),
      quantity: cart[p.id].quantity,
      subtotal: getDiscountedPrice(p) * cart[p.id].quantity,
      productId: p.id,
      category: p.category,
    }));

  const handleCheckoutClick = () => {
    if (totalItems === 0) {
      alert("Please select some products first.");
      return;
    }

    const orderItems = cartItems.map((item) => ({
      id: item.productId,
      name: item.name,
      price: item.discountedPrice,
      discountedPrice: item.discountedPrice,
      quantity: item.quantity,
      subtotal: item.subtotal,
      category: item.category,
    }));

    const finalCustomerName = customerName || "Walk-in Customer";
    const capitalizedCustomerName =
      finalCustomerName === "Walk-in Customer"
        ? finalCustomerName
        : capitalizeCustomerName(finalCustomerName);

    setPendingOrder({
      items: orderItems,
      customerName: capitalizedCustomerName,
      totalItems,
      totalAmount,
    });

    setShowConfirmation(true);
  };

  const handleConfirmOrder = async (paymentMethod = "cash", dueDate = null) => {
    if (!pendingOrder) return;
    try {
      const batch = writeBatch(db);
      // ... rest of your checkout code
      await batch.commit();
      setShowConfirmation(false);
      setShowSuccessAnimation(true);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSuccessAnimationComplete = () => {
    setCart({});
    setCustomerName("");
    setCustomerDiscounts([]);
    setPendingOrder(null);
    setShowSuccessAnimation(false);
    fetchProducts();
    fetchRecentCustomers();
  };

  const handleCancelOrderDialog = () => {
    setShowConfirmation(false);
    setPendingOrder(null);
  };

  const handleCancelEntireOrder = () => {
    if (
      window.confirm(
        "Are you sure you want to cancel this order? All items will be removed."
      )
    ) {
      setCart({});
      setCustomerName("");
      setCustomerDiscounts([]);
    }
  };

  // Clear cart when switching tabs
  const handleTabChange = (tab) => {
    if (
      activeTab === "create" &&
      tab === "manage" &&
      Object.keys(cart).length > 0
    ) {
      if (
        window.confirm("Switching tabs will clear your current cart. Continue?")
      ) {
        setCart({});
      } else {
        return;
      }
    }
    setActiveTab(tab);
  };

  useEffect(() => {
    fetchProducts();
    fetchRecentCustomers();
  }, []);

  // Update pending order when cart changes
  useEffect(() => {
    if (showConfirmation) {
      const orderItems = products
        .filter((p) => cart[p.id]?.checked)
        .map((p) => ({
          id: p.id,
          name: p.name,
          price: getDiscountedPrice(p),
          discountedPrice: getDiscountedPrice(p),
          quantity: cart[p.id].quantity,
          subtotal: getDiscountedPrice(p) * cart[p.id].quantity,
          category: p.category,
        }));

      const totals = getTotals();
      setPendingOrder((prev) => ({
        ...prev,
        items: orderItems,
        totalItems: totals.totalItems,
        totalAmount: totals.totalAmount,
      }));
    }
  }, [cart, showConfirmation, products, customerDiscounts]);

  // Filter and sort products logic
  const filteredAndSortedProducts = products
    .filter((p) => {
      const matchesSearch = p.name.toLowerCase().includes(searchTerm);
      const matchesCategory =
        !selectedCategory ||
        p.category === selectedCategory ||
        (!p.category && selectedCategory === "none");
      const matchesProductType =
        !selectedProductType || p.productType === selectedProductType;
      const matchesPackaging =
        !selectedPackagingType ||
        (p.packagingType || "single") === selectedPackagingType;
      const availableStock = StockConverter.getAvailableStock(p, products);
      const matchesStock = availableStock > 0;

      return (
        matchesSearch &&
        matchesCategory &&
        matchesProductType &&
        matchesPackaging &&
        matchesStock
      );
    })
    .sort((a, b) => {
      let aValue = a[sortBy];
      let bValue = b[sortBy];

      if (sortBy === "price" || sortBy === "stock") {
        aValue = Number(aValue);
        bValue = Number(bValue);
      } else {
        aValue = String(aValue).toLowerCase();
        bValue = String(bValue).toLowerCase();
      }

      return sortOrder === "asc"
        ? aValue > bValue
          ? 1
          : -1
        : aValue < bValue
        ? 1
        : -1;
    });

  return (
    <div className="page-container">
      <Sidebar />
      <div className={`orders-page ${isCollapsed ? "collapsed" : ""}`}>
        <Header />

        <div className="orders-tabs">
          <button
            className={`tab-btn ${activeTab === "create" ? "active" : ""}`}
            onClick={() => handleTabChange("create")}
          >
            <FontAwesomeIcon icon={faShoppingCart} />
            <span>Create Order</span>
          </button>
          <button
            className={`tab-btn ${activeTab === "manage" ? "active" : ""}`}
            onClick={() => handleTabChange("manage")}
          >
            <FontAwesomeIcon icon={faClipboardList} />
            <span>Manage Orders</span>
          </button>
        </div>

        <div className="orders-content">
          {activeTab === "create" ? (
            <>
              <div className="page-header">
                <h2>Create New Order</h2>
                <p>Select products and manage customer orders</p>
              </div>

              <div className="search-filters-section">
                <ProductSearch
                  onSearch={handleSearch}
                  categories={categories}
                  selectedCategory={selectedCategory}
                  selectedPackagingType={selectedPackagingType}
                  selectedProductType={selectedProductType}
                />

                {(searchTerm ||
                  selectedCategory ||
                  selectedPackagingType ||
                  selectedProductType) && (
                  <button
                    className="clear-filters-btn"
                    onClick={clearAllFilters}
                  >
                    Clear Filters
                  </button>
                )}
              </div>

              <div className="controls-bar">
                <div className="control-group">
                  <label>
                    <FontAwesomeIcon icon={faSort} />
                    Sort by:
                  </label>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="control-select"
                  >
                    <option value="name">Name</option>
                    <option value="price">Price</option>
                    <option value="stock">Stock</option>
                  </select>
                  <select
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="control-select"
                  >
                    <option value="asc">Ascending</option>
                    <option value="desc">Descending</option>
                  </select>
                </div>

                <div className="cart-summary-mini">
                  <FontAwesomeIcon icon={faShoppingCart} />
                  <span>{totalItems} items</span>
                  <span className="amount">₱{totalAmount.toFixed(2)}</span>
                </div>

                <div className="products-count">
                  <span>{filteredAndSortedProducts.length} products</span>
                  {selectedCategory && (
                    <span className="filter-info">• {selectedCategory}</span>
                  )}
                  {selectedProductType && (
                    <span className="filter-info">• {selectedProductType}</span>
                  )}
                  {selectedPackagingType && (
                    <span className="filter-info">
                      •{" "}
                      {selectedPackagingType === "single"
                        ? "Single Items"
                        : "Bulk Packages"}
                    </span>
                  )}
                </div>
              </div>

              {recentCustomers.length > 0 && (
                <div className="recent-customers">
                  <h3>Recent Customers</h3>
                  <div className="customer-tags">
                    {recentCustomers.map((customer, index) => (
                      <button
                        key={index}
                        className="customer-tag"
                        onClick={() => setCustomerName(customer)}
                      >
                        {customer}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="products-grid">
                <h2>Available Products</h2>

                {loading ? (
                  <div className="loading">
                    <FontAwesomeIcon icon={faSearch} size="3x" />
                    <p>Loading products...</p>
                  </div>
                ) : filteredAndSortedProducts.length === 0 ? (
                  <div className="no-products">
                    <FontAwesomeIcon icon={faSearch} size="3x" />
                    <p>No products found matching your criteria</p>
                    {(searchTerm ||
                      selectedCategory ||
                      selectedPackagingType ||
                      selectedProductType) && (
                      <button
                        className="clear-filters-btn"
                        onClick={clearAllFilters}
                        style={{ marginTop: "1rem" }}
                      >
                        Clear Filters
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="products-list">
                    {filteredAndSortedProducts.map((p) => {
                      const availableStock = StockConverter.getAvailableStock(
                        p,
                        products
                      );
                      const isOutOfStock = availableStock === 0;
                      const item = cart[p.id] || {};
                      const isSelected = item.checked;
                      const discountedPrice = getDiscountedPrice(p);
                      const hasDiscount = discountedPrice < p.price;

                      return (
                        <div
                          key={p.id}
                          className={`product-card ${
                            isSelected ? "selected" : ""
                          } ${isOutOfStock ? "out-of-stock" : ""} ${
                            hasDiscount ? "has-discount" : ""
                          }`}
                          onClick={() => !isOutOfStock && toggleProduct(p.id)}
                          style={{
                            cursor: isOutOfStock ? "default" : "pointer",
                          }}
                        >
                          <div className="product-header">
                            <div className="product-checkbox">
                              <input
                                type="checkbox"
                                checked={isSelected || false}
                                onChange={() => toggleProduct(p.id)}
                                disabled={isOutOfStock}
                                onClick={(e) => e.stopPropagation()}
                              />
                            </div>
                            <div className="product-info">
                              <span className="product-name">{p.name}</span>
                              {p.unit && (
                                <span className="unit-badge">{p.unit}</span>
                              )}
                              {p.category && (
                                <span className="category-badge">
                                  {p.category}
                                </span>
                              )}
                              <span
                                className="packaging-badge"
                                data-packaging={p.packagingType || "single"}
                              >
                                {p.packagingType === "bulk" ? "Bulk" : "Single"}
                              </span>
                            </div>

                            <div className="product-meta">
                              <div className="product-price">
                                <span>₱{discountedPrice.toFixed(2)}</span>
                                <span
                                  className={`stock-badge ${
                                    availableStock < 5 ? "low-stock" : ""
                                  }`}
                                >
                                  {availableStock} available
                                </span>
                              </div>
                            </div>
                          </div>

                          {isSelected && (
                            <div className="quantity-section">
                              <div className="quantity-controls">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    changeQuantity(p.id, -1);
                                  }}
                                  disabled={item.quantity <= 1}
                                >
                                  -
                                </button>
                                <input
                                  type="number"
                                  value={item.quantity || 1}
                                  onChange={(e) =>
                                    setQuantity(p.id, e.target.value)
                                  }
                                  onClick={(e) => e.stopPropagation()}
                                  min="1"
                                  max={availableStock}
                                />
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    changeQuantity(p.id, 1);
                                  }}
                                  disabled={item.quantity >= availableStock}
                                >
                                  +
                                </button>
                              </div>
                              <div className="quantity-summary">
                                <span className="subtotal">
                                  ₱
                                  {(
                                    discountedPrice * (item.quantity || 1)
                                  ).toFixed(2)}
                                </span>
                              </div>
                            </div>
                          )}

                          {isOutOfStock && (
                            <div className="out-of-stock-overlay">
                              <FontAwesomeIcon icon={faExclamationTriangle} />
                              Out of Stock
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
            <StaffOrderManagement />
          )}
        </div>

        {activeTab === "create" && (
          <>
            <FloatingCheckout
              totalItems={totalItems}
              totalAmount={totalAmount}
              cartItems={cartItems}
              onCheckout={handleCheckoutClick}
              onCancelOrder={handleCancelEntireOrder}
              onQuantityChange={changeQuantity}
              onRemoveItem={removeFromCart}
              customerName={customerName}
              setCustomerName={handleCustomerNameChange}
            />

            <OrderConfirmationDialog
              isOpen={showConfirmation}
              onConfirm={handleConfirmOrder}
              onCancel={handleCancelOrderDialog}
              orderDetails={pendingOrder?.items || []}
              customerName={pendingOrder?.customerName}
              totalItems={pendingOrder?.totalItems || 0}
              totalAmount={pendingOrder?.totalAmount || 0}
              customerDiscounts={customerDiscounts}
              onQuantityChange={handleDialogQuantityChange}
              onRemoveItem={handleDialogRemoveItem}
            />
          </>
        )}

        <SuccessAnimation
          isVisible={showSuccessAnimation}
          onComplete={handleSuccessAnimationComplete}
        />
      </div>
    </div>
  );
}
