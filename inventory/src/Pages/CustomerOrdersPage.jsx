// CustomerOrdersPage.jsx
import React, { useState, useEffect, useContext } from "react";
import {
  collection,
  getDocs,
  query,
  where,
  doc,
  updateDoc,
  addDoc,
  getDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "../Firebase/firebase";
import CustomerSidebar from "../components/UI/CustomerSidebar";
import CustomerHeader from "../components/UI/CustomerHeader";
import { useSidebar } from "../context/SidebarContext";
import { AuthContext } from "../context/AuthContext.jsx";
import CustomerFloatingCheckout from "../components/UI/CustomerFloatingCheckout";
import ProductSearch from "../components/products/ProductSearch";
import OrderConfirmationDialog from "../components/UI/CustomerOrderConfirmationDialog";
import SuccessAnimation from "../components/UI/CustomerSuccessAnimation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faSearch,
  faSort,
  faShoppingCart,
  faExclamationTriangle,
  faUser,
  faClock,
  faCheckCircle,
  faExclamationCircle,
  faInfoCircle,
} from "@fortawesome/free-solid-svg-icons";
import { StockConverter } from "../components/products/utils/stockConverter";
import "../styles/CustomerOrdersPage.scss";
import { useNavigate } from "react-router-dom";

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

// Order status definitions
const ORDER_STATUS = {
  PENDING: "pending",
  PROCESSING: "processing",
  READY: "ready",
  SHIPPED: "shipped",
  DELIVERED: "delivered",
  CANCELLED: "cancelled",
};

export default function CustomerOrdersPage() {
  const { isCollapsed } = useSidebar();
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [cart, setCart] = useState({});
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedPackagingType, setSelectedPackagingType] = useState("");

  // NEW: State for Product Type Filter
  const [selectedProductType, setSelectedProductType] = useState("");

  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [sortBy, setSortBy] = useState("name");
  const [sortOrder, setSortOrder] = useState("asc");
  const [loading, setLoading] = useState(true);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [pendingOrder, setPendingOrder] = useState(null);
  const [showSuccessAnimation, setShowSuccessAnimation] = useState(false);
  const [customerDiscounts, setCustomerDiscounts] = useState([]);
  const [customerInfo, setCustomerInfo] = useState(null);
  const [orderNotes, setOrderNotes] = useState("");
  const [deliveryMethod, setDeliveryMethod] = useState("pickup");
  const [profileDataLoaded, setProfileDataLoaded] = useState(false);

  // Get customer name from logged-in user
  const getCustomerName = () => {
    if (user) {
      return user.displayName || user.email?.split("@")[0] || "Customer";
    }
    return "Customer";
  };

  const customerName = getCustomerName();

  // Debug logging
  useEffect(() => {
    console.log("🔄 CustomerOrdersPage mounted");
    console.log("👤 User:", user);
  }, [user]);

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

  // Initial Data Fetch
  useEffect(() => {
    fetchProducts();
  }, []);

  // Fetch customer information
  useEffect(() => {
    const fetchCustomerInfo = async () => {
      if (user && user.uid) {
        try {
          let userProfileData = null;
          try {
            const userDoc = await getDoc(doc(db, "users", user.uid));
            if (userDoc.exists()) {
              userProfileData = userDoc.data();
            }
          } catch (userError) {
            console.warn("Could not fetch user profile data:", userError);
          }

          const normalizedEmail = normalizeCustomerName(user.email);
          const customersQuery = query(
            collection(db, "customers"),
            where("email", "==", normalizedEmail)
          );
          const customersSnapshot = await getDocs(customersQuery);

          let customerData = {};
          if (!customersSnapshot.empty) {
            customerData = customersSnapshot.docs[0].data();
          }

          const customerInfoData = {
            name: customerData.name || customerName,
            email: customerData.email || user.email,
            phone: customerData.phone || "",
            address: customerData.address || "",
            totalOrders: customerData.totalOrders || 0,
            totalSpent: customerData.totalSpent || 0,
            profilePhone: userProfileData?.phone || "",
            profileAddress: userProfileData?.address || "",
            profileOrderNotes: userProfileData?.orderNotes || "",
            profileDeliveryMethod: userProfileData?.deliveryMethod || "pickup",
          };

          setCustomerInfo(customerInfoData);
          setProfileDataLoaded(!!userProfileData);

          setCustomerEmail(customerInfoData.email || user.email);
          setCustomerPhone(
            customerInfoData.profilePhone || customerInfoData.phone || ""
          );
          setCustomerAddress(
            customerInfoData.profileAddress || customerInfoData.address || ""
          );
          setOrderNotes(customerInfoData.profileOrderNotes || "");
          setDeliveryMethod(customerInfoData.profileDeliveryMethod || "pickup");
        } catch (error) {
          console.error("Error fetching customer info:", error);
          setCustomerInfo({
            name: customerName,
            email: user?.email || "",
            phone: "",
            address: "",
            totalOrders: 0,
            totalSpent: 0,
          });
          setCustomerEmail(user?.email || "");
          setProfileDataLoaded(false);
        }
      }
    };

    if (user) {
      fetchCustomerInfo();
    }
  }, [user, customerName]);

  // Fetch customer discounts
  useEffect(() => {
    const fetchCustomerDiscounts = async () => {
      if (user && user.email) {
        try {
          const normalizedEmail = normalizeCustomerName(user.email);
          const discountsQuery = query(
            collection(db, "customerDiscounts"),
            where("customerEmail", "==", normalizedEmail)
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
      } else {
        setCustomerDiscounts([]);
      }
    };

    fetchCustomerDiscounts();
  }, [user]);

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

  // Cart Functions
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

  // Search & Filter
  const handleSearch = (
    term,
    category,
    unit = "",
    packagingType = "",
    type = ""
  ) => {
    setSearchTerm(term.toLowerCase());
    setSelectedCategory(category);
    setSelectedPackagingType(packagingType);
    setSelectedProductType(type); // Update type state
  };

  const clearAllFilters = () => {
    setSearchTerm("");
    setSelectedCategory("");
    setSelectedPackagingType("");
    setSelectedProductType(""); // Clear type state
  };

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

    if (!user) {
      alert("Please log in to place an order.");
      return;
    }

    const orderItems = cartItems.map((item) => ({
      id: item.productId,
      name: item.name,
      price: item.discountedPrice,
      discountedPrice: item.discountedPrice,
      quantity: item.quantity,
      subtotal: item.discountedPrice * item.quantity,
      category: item.category,
    }));

    const capitalizedCustomerName = capitalizeCustomerName(customerName);

    const newPendingOrder = {
      items: orderItems,
      customerName: capitalizedCustomerName,
      customerEmail,
      customerPhone,
      customerAddress,
      deliveryMethod,
      orderNotes,
      totalItems,
      totalAmount,
    };

    setPendingOrder(newPendingOrder);
    setShowConfirmation(true);
  };

  const navigateToProfile = () => {
    setShowConfirmation(false);
    navigate("/customer-profile");
  };

  // --- UPDATED CONFIRM ORDER LOGIC WITH STOCK DEDUCTION ---
  const handleConfirmOrder = async (paymentMethod = "cash", dueDate = null) => {
    console.log("✅ handleConfirmOrder called with payment:", paymentMethod);

    if (!pendingOrder) {
      console.error("❌ No pending order to confirm");
      return;
    }

    try {
      // 1. Initialize Batch
      const batch = writeBatch(db);

      // 2. Prepare Stock Updates
      const stockUpdates = [];
      let hasStockIssue = false;

      for (const item of pendingOrder.items) {
        const productRef = doc(db, "products", item.id);
        const currentProduct = products.find((p) => p.id === item.id);

        if (!currentProduct) {
          alert(`Product not found: ${item.name}`);
          hasStockIssue = true;
          break;
        }

        // Check if enough stock exists
        if (currentProduct.stock < item.quantity) {
          alert(
            `Not enough stock for ${item.name}. Only ${currentProduct.stock} left.`
          );
          hasStockIssue = true;
          break;
        }

        // Add update to batch: Decrement Stock, Increment Sold
        batch.update(productRef, {
          stock: (currentProduct.stock || 0) - item.quantity,
          sold: (currentProduct.sold || 0) + item.quantity,
        });

        stockUpdates.push({
          productId: item.id,
          name: item.name,
          quantityDeducted: item.quantity,
        });
      }

      if (hasStockIssue) {
        setShowConfirmation(false);
        return; // Stop execution if stock validation fails
      }

      // 3. Prepare Order Data
      const isCredit = paymentMethod === "credit";

      const orderData = {
        customerName: pendingOrder.customerName,
        customerNameLower: normalizeCustomerName(pendingOrder.customerName),
        customerEmail: pendingOrder.customerEmail || "",
        customerPhone: pendingOrder.customerPhone || "",
        customerAddress: pendingOrder.customerAddress || "",
        deliveryMethod: pendingOrder.deliveryMethod,
        orderNotes: pendingOrder.orderNotes || "",

        // Order items
        items: pendingOrder.items,
        totalItems: pendingOrder.totalItems,
        totalAmount: pendingOrder.totalAmount,

        // Payment info
        paymentMethod: paymentMethod,
        paymentStatus: isCredit ? "pending" : "paid",
        paidAmount: isCredit ? 0 : pendingOrder.totalAmount,
        remainingBalance: isCredit ? pendingOrder.totalAmount : 0,

        // Order status
        status: ORDER_STATUS.PENDING,
        statusHistory: [
          {
            status: ORDER_STATUS.PENDING,
            timestamp: new Date(),
            note: "Order placed, waiting for approval",
          },
        ],

        // Timestamps
        createdAt: new Date(),
        placedAt: new Date(),
        estimatedDeliveryTime: null,

        // Customer info
        isCustomerOrder: true,
        discountsApplied: customerDiscounts.length > 0,
        userId: user?.uid || null,
        userEmail: user?.email || "",
        profileDataUsed: profileDataLoaded,
        profileValidated: true,
      };

      if (isCredit && dueDate) {
        orderData.dueDate = new Date(dueDate);
      } else {
        orderData.dueDate = null;
      }

      if (!isCredit) {
        let noteText = `Initial payment via ${paymentMethod}`;
        if (paymentMethod === "cheque") {
          noteText = "Cheque payment collected upon delivery/pickup";
        }

        orderData.paymentHistory = [
          {
            amount: pendingOrder.totalAmount,
            paymentDate: new Date(),
            paymentMethod: paymentMethod,
            notes: noteText,
            processedAt: new Date(),
          },
        ];
      } else {
        orderData.paymentHistory = [];
      }

      // 4. Add Order to Batch
      const newOrderRef = doc(collection(db, "orders"));
      batch.set(newOrderRef, orderData);

      // 5. COMMIT THE BATCH
      await batch.commit();

      console.log("✅ Order created successfully with ID:", newOrderRef.id);

      // 6. Handle Customer Record Update (Separate Step)
      const updateCustomerRecord = async () => {
        try {
          const normalizedEmail = normalizeCustomerName(customerEmail);
          const customersQuery = query(
            collection(db, "customers"),
            where("email", "==", normalizedEmail)
          );
          const snapshot = await getDocs(customersQuery);

          if (!snapshot.empty) {
            const customerDoc = snapshot.docs[0];
            const customerData = customerDoc.data();

            await updateDoc(doc(db, "customers", customerDoc.id), {
              totalOrders: (customerData.totalOrders || 0) + 1,
              totalSpent:
                (customerData.totalSpent || 0) + pendingOrder.totalAmount,
              lastOrderDate: new Date(),
              phone: customerPhone || customerData.phone || "",
              address: customerAddress || customerData.address || "",
            });
          } else {
            await addDoc(collection(db, "customers"), {
              name: customerName,
              nameLower: normalizeCustomerName(customerName),
              email: customerEmail,
              emailLower: normalizeCustomerName(customerEmail),
              phone: customerPhone || "",
              address: customerAddress || "",
              totalOrders: 1,
              totalSpent: pendingOrder.totalAmount,
              lastOrderDate: new Date(),
              createdAt: new Date(),
              userId: user?.uid || null,
              profileDataUsed: true,
            });
          }
        } catch (error) {
          console.error("Error updating customer record:", error);
        }
      };

      await updateCustomerRecord();

      // 7. Cleanup
      setShowConfirmation(false);
      setShowSuccessAnimation(true);
    } catch (err) {
      console.error("❌ Order placement error:", err);
      alert(`Something went wrong while placing the order: ${err.message}`);
      setShowConfirmation(false);
    }
  };

  const handleSuccessAnimationComplete = () => {
    setCart({});
    setShowSuccessAnimation(false);
    fetchProducts();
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
    }
  };

  // Effects for pending order updates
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
        customerEmail,
        customerPhone,
        customerAddress,
        deliveryMethod,
        orderNotes,
        totalItems: totals.totalItems,
        totalAmount: totals.totalAmount,
      }));
    }
  }, [
    cart,
    showConfirmation,
    products,
    customerDiscounts,
    customerEmail,
    customerPhone,
    customerAddress,
    deliveryMethod,
    orderNotes,
  ]);

  // Filter and sort products logic
  const filteredAndSortedProducts = products
    .filter((p) => {
      const matchesSearch = p.name.toLowerCase().includes(searchTerm);
      const matchesCategory =
        !selectedCategory ||
        p.category === selectedCategory ||
        (!p.category && selectedCategory === "none");

      // NEW: Filter by Product Type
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
        matchesProductType && // Included in return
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
      if (sortOrder === "asc") {
        return aValue > bValue ? 1 : -1;
      } else {
        return aValue < bValue ? 1 : -1;
      }
    });

  return (
    <div className="page-container">
      <CustomerSidebar />
      <div className={`customer-orders-page ${isCollapsed ? "collapsed" : ""}`}>
        <CustomerHeader />

        <div className="orders-content">
          <div className="page-header">
            <h2>Customer Order</h2>
            <p>Browse products and place your order</p>

            {profileDataLoaded &&
              (!customerPhone ||
                (deliveryMethod === "delivery" && !customerAddress)) && (
                <div className="profile-status-banner info">
                  <FontAwesomeIcon icon={faInfoCircle} />
                  <div className="banner-content">
                    <strong>Complete your profile for faster checkout</strong>
                    <p>
                      Add your phone number{" "}
                      {deliveryMethod === "delivery" ? "and address" : ""} to
                      save time.
                    </p>
                    <button
                      className="update-profile-btn"
                      onClick={navigateToProfile}
                    >
                      Go to Profile
                    </button>
                  </div>
                </div>
              )}
          </div>

          <div className="search-filters-section">
            <ProductSearch
              onSearch={handleSearch}
              categories={categories}
              selectedCategory={selectedCategory}
              selectedPackagingType={selectedPackagingType}
              selectedProductType={selectedProductType} // Pass new prop
            />

            {(searchTerm ||
              selectedCategory ||
              selectedPackagingType ||
              selectedProductType) && (
              <button className="clear-filters-btn" onClick={clearAllFilters}>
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
                      style={{ cursor: isOutOfStock ? "default" : "pointer" }}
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
                            <span className="category-badge">{p.category}</span>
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
                            {hasDiscount ? (
                              <>
                                <span className="original-price">
                                  ₱{p.price.toFixed(2)}
                                </span>
                                <span className="discounted-price">
                                  ₱{discountedPrice.toFixed(2)}
                                </span>
                              </>
                            ) : (
                              <span>₱{discountedPrice.toFixed(2)}</span>
                            )}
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
                              {(discountedPrice * (item.quantity || 1)).toFixed(
                                2
                              )}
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
        </div>

        <CustomerFloatingCheckout
          totalItems={totalItems}
          totalAmount={totalAmount}
          cartItems={cartItems}
          onCheckout={handleCheckoutClick}
          onCancelOrder={handleCancelEntireOrder}
          onQuantityChange={changeQuantity}
          onRemoveItem={removeFromCart}
        />

        {showConfirmation && (
          <div className="dialog-overlay">
            <OrderConfirmationDialog
              isOpen={showConfirmation}
              onConfirm={handleConfirmOrder}
              onCancel={handleCancelOrderDialog}
              orderDetails={pendingOrder?.items || []}
              customerName={pendingOrder?.customerName}
              customerEmail={pendingOrder?.customerEmail}
              customerPhone={pendingOrder?.customerPhone}
              customerAddress={pendingOrder?.customerAddress}
              deliveryMethod={pendingOrder?.deliveryMethod}
              orderNotes={pendingOrder?.orderNotes}
              totalItems={pendingOrder?.totalItems || 0}
              totalAmount={pendingOrder?.totalAmount || 0}
              customerDiscounts={customerDiscounts}
              onQuantityChange={handleDialogQuantityChange}
              onRemoveItem={handleDialogRemoveItem}
              isCustomerView={true}
              profileDataLoaded={profileDataLoaded}
              onEditProfile={navigateToProfile}
            />
          </div>
        )}

        <SuccessAnimation
          isVisible={showSuccessAnimation}
          onComplete={handleSuccessAnimationComplete}
          message="Order Placed Successfully! Waiting for approval..."
          icon={faClock}
        />
      </div>
    </div>
  );
}
