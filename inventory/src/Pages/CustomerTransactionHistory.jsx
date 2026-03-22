// CustomerTransactionHistory.jsx - FULL UPDATED VERSION
import React, { useState, useEffect, useContext } from "react";
import CustomerSidebar from "../components/UI/CustomerSidebar";
import CustomerHeader from "../components/UI/CustomerHeader";
import { useSidebar } from "../context/SidebarContext";
import { AuthContext } from "../context/AuthContext.jsx";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faReceipt,
  faClock,
  faBoxOpen,
  faCheckDouble,
  faTimesCircle,
  faCalendar,
  faFilter,
  faSearch,
  faPrint,
  faEye,
  faShoppingCart,
  faMotorcycle,
  faStore,
  faCreditCard,
  faUser,
  faPhone,
  faTimes,
  faExclamationTriangle,
} from "@fortawesome/free-solid-svg-icons";

import CustomerBadOrderModal from "../components/TransactionHistory/Modals/CustomerBadOrderModal";

// Firestore imports
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  doc,
  updateDoc,
  arrayUnion,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../Firebase/firebase";

import "../styles/CustomerTransactionHistory.scss";

export default function CustomerTransactionHistory() {
  const { isCollapsed } = useSidebar();
  const { user } = useContext(AuthContext);

  // State
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [error, setError] = useState(null);

  // State for bad order report
  const [showBadOrderModal, setShowBadOrderModal] = useState(false);
  const [selectedOrderForReport, setSelectedOrderForReport] = useState(null);

  // Fetch orders from Firestore
  useEffect(() => {
    const fetchOrders = async () => {
      if (!user?.email && !user?.uid) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        // Build query to get customer's orders
        let ordersQuery;

        if (user?.uid) {
          // Query by userId if available
          ordersQuery = query(
            collection(db, "orders"),
            where("userId", "==", user.uid)
          );
        } else if (user?.email) {
          // Fallback to email
          ordersQuery = query(
            collection(db, "orders"),
            where("customerEmail", "==", user.email)
          );
        } else {
          setOrders([]);
          setLoading(false);
          return;
        }

        const querySnapshot = await getDocs(ordersQuery);
        const ordersData = [];

        querySnapshot.forEach((doc) => {
          const data = doc.data();
          ordersData.push({
            id: doc.id,
            ...data,
            // Ensure dates are properly converted
            createdAt: data.createdAt?.toDate?.() || new Date(),
            updatedAt: data.updatedAt?.toDate?.() || null,
          });
        });

        // Sort by date (newest first)
        ordersData.sort((a, b) => b.createdAt - a.createdAt);

        setOrders(ordersData);
      } catch (err) {
        console.error("Error fetching orders:", err);
        setError("Failed to load orders. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, [user]);

  // Filter orders based on search and status
  const filteredOrders = orders.filter((order) => {
    // Status filter
    if (filterStatus !== "all" && order.status !== filterStatus) {
      return false;
    }

    // Search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        order.id?.toLowerCase().includes(term) ||
        order.customerName?.toLowerCase().includes(term) ||
        order.items?.some((item) => item.name?.toLowerCase().includes(term)) ||
        order.paymentMethod?.toLowerCase().includes(term)
      );
    }

    return true;
  });

  // Format date
  const formatDate = (date) => {
    if (!date) return "N/A";
    try {
      return date.toLocaleDateString("en-PH", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch (error) {
      return "Invalid Date";
    }
  };

  // WORKING PRINT FUNCTION
  const printReceipt = (order) => {
    try {
      // Create a simple HTML receipt
      const receiptHTML = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>Receipt - Order ${order.id}</title>
          <meta charset="utf-8">
          <style>
            body {
              font-family: 'Courier New', monospace;
              font-size: 14px;
              margin: 20px;
              padding: 0;
            }
            .receipt {
              max-width: 300px;
              margin: 0 auto;
              border: 1px solid #ccc;
              padding: 15px;
            }
            .header {
              text-align: center;
              border-bottom: 2px dashed #000;
              padding-bottom: 10px;
              margin-bottom: 15px;
            }
            .header h1 {
              margin: 0 0 5px 0;
              font-size: 18px;
            }
            .info {
              margin: 10px 0;
            }
            .row {
              display: flex;
              justify-content: space-between;
              margin: 3px 0;
            }
            .items {
              width: 100%;
              border-collapse: collapse;
              margin: 15px 0;
            }
            .items th {
              text-align: left;
              border-bottom: 1px dashed #000;
              padding: 5px 0;
            }
            .items td {
              padding: 3px 0;
              border-bottom: 1px dashed #ddd;
            }
            .total {
              border-top: 2px solid #000;
              margin-top: 15px;
              padding-top: 10px;
              font-weight: bold;
            }
            .footer {
              text-align: center;
              margin-top: 20px;
              font-size: 12px;
              color: #666;
            }
          </style>
        </head>
        <body>
          <div class="receipt">
            <div class="header">
              <h1>ORDER RECEIPT</h1>
              <div>Freddie Food Wholesaling</div>
              <div>Contact: 09855007680</div>
            </div>
            
            <div class="info">
              <div class="row">
                <span>Receipt No:</span>
                <span>${order.id ? order.id.slice(-8) : "N/A"}</span>
              </div>
              <div class="row">
                <span>Date:</span>
                <span>${formatDate(order.createdAt)}</span>
              </div>
              <div class="row">
                <span>Customer:</span>
                <span>${order.customerName || "Customer"}</span>
              </div>
              <div class="row">
                <span>Status:</span>
                <span>${order.status}</span>
              </div>
              <div class="row">
                <span>Payment:</span>
                <span>${order.paymentMethod || "Cash"}</span>
              </div>
            </div>
            
            <table class="items">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Qty</th>
                  <th>Price</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                ${(order.items || [])
                  .map(
                    (item) => `
                  <tr>
                    <td>${item.name || "Item"}</td>
                    <td>${item.quantity || 0}</td>
                    <td>₱${(item.price || 0).toFixed(2)}</td>
                    <td>₱${((item.price || 0) * (item.quantity || 0)).toFixed(
                      2
                    )}</td>
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>
            
            <div class="total">
              <div class="row">
                <span>Total Amount:</span>
                <span>₱${order.totalAmount?.toFixed(2) || "0.00"}</span>
              </div>
              ${
                order.paymentMethod === "credit"
                  ? `
                <div class="row">
                  <span>Paid Amount:</span>
                  <span>₱${order.paidAmount?.toFixed(2) || "0.00"}</span>
                </div>
                <div class="row">
                  <span>Remaining Balance:</span>
                  <span>₱${order.remainingBalance?.toFixed(2) || "0.00"}</span>
                </div>
              `
                  : ""
              }
            </div>
            
            <div class="footer">
              <div>Thank you for your business!</div>
              <div>Generated on: ${new Date().toLocaleString()}</div>
            </div>
          </div>
          <script>
            // Auto-print after the page loads
            window.onload = function() {
              setTimeout(function() {
                window.print();
              }, 500);
            };
          </script>
        </body>
        </html>
      `;

      // Try to open new window for printing
      const printWindow = window.open();
      if (!printWindow) {
        alert(
          "Please allow pop-ups to print receipts. Showing receipt here instead."
        );
        // Fallback: Create a div to show receipt
        const receiptDiv = document.createElement("div");
        receiptDiv.innerHTML = receiptHTML;
        document.body.appendChild(receiptDiv);
        return;
      }

      // Write the HTML content
      printWindow.document.open();
      printWindow.document.write(receiptHTML);
      printWindow.document.close();
    } catch (err) {
      console.error("Error printing receipt:", err);
      // Fallback: Show receipt in alert
      let receiptText = `ORDER RECEIPT\n`;
      receiptText += `================\n`;
      receiptText += `Order: ${order.id}\n`;
      receiptText += `Date: ${formatDate(order.createdAt)}\n`;
      receiptText += `Customer: ${order.customerName || "Customer"}\n`;
      receiptText += `Status: ${order.status}\n`;
      receiptText += `Payment: ${order.paymentMethod || "Cash"}\n\n`;
      receiptText += `Items:\n`;

      (order.items || []).forEach((item) => {
        receiptText += `${item.name} x${item.quantity} = ₱${(
          (item.price || 0) * (item.quantity || 0)
        ).toFixed(2)}\n`;
      });

      receiptText += `\nTotal: ₱${order.totalAmount?.toFixed(2) || "0.00"}\n`;

      if (order.paymentMethod === "credit") {
        receiptText += `Paid: ₱${order.paidAmount?.toFixed(2) || "0.00"}\n`;
        receiptText += `Remaining: ₱${
          order.remainingBalance?.toFixed(2) || "0.00"
        }\n`;
      }

      alert(receiptText);
    }
  };

  // Get status badge class based on status
  const getStatusBadgeClass = (status) => {
    return `badge-${status}`;
  };

  // Get status icon
  const getStatusIcon = (status) => {
    switch (status) {
      case "pending":
        return faClock;
      case "preparing":
        return faClock;
      case "ready":
        return faBoxOpen;
      case "out-for-delivery":
        return faMotorcycle;
      case "delivered":
        return faCheckDouble;
      case "completed":
        return faCheckDouble;
      case "cancelled":
        return faTimesCircle;
      default:
        return faClock;
    }
  };

  // Get status text
  const getStatusText = (status) => {
    switch (status) {
      case "pending":
        return "Pending";
      case "preparing":
        return "Preparing";
      case "ready":
        return "Ready";
      case "out-for-delivery":
        return "Out for Delivery";
      case "delivered":
        return "Delivered";
      case "completed":
        return "Completed";
      case "cancelled":
        return "Cancelled";
      default:
        return status;
    }
  };

  // Calculate order summary
  const calculateOrderSummary = (order) => {
    const items = order.items || [];
    return {
      itemCount: items.length,
      totalItems: items.reduce((sum, item) => sum + (item.quantity || 0), 0),
    };
  };

  // Handle bad order report submission - UPDATED VERSION WITH FIX
  const handleBadOrderReportSubmit = async (reportData) => {
    try {
      console.log("Submitting bad order report:", reportData);

      if (!selectedOrderForReport) {
        alert("No order selected for report.");
        return;
      }

      // Filter only items with reportedQuantity > 0
      const reportedItems = reportData.items.filter(
        (item) => item.reportedQuantity > 0
      );

      // Get item prices from the original order
      const itemsWithPrices = reportedItems.map((item) => {
        const originalItem = selectedOrderForReport.items?.find(
          (oi) => oi.id === item.id
        );
        return {
          id: item.id,
          name: item.name,
          price: originalItem?.price || 0,
          quantity: item.quantity,
          reportedQuantity: item.reportedQuantity,
          issue: item.issue,
        };
      });

      // Prepare report data for Firestore
      const firestoreReportData = {
        // Report details
        reason: reportData.reason,
        description: reportData.description,
        items: itemsWithPrices,

        // Attachments - FIXED: Map the 'url' property, not 'preview'
        attachments: reportData.attachments.map((att) => ({
          name: att.name,
          size: att.size,
          type: att.type,
          url: att.url, // <--- THIS IS THE FIX (was att.preview)
        })),

        // Customer information
        customerId: user?.uid,
        customerName:
          selectedOrderForReport?.customerName ||
          user?.displayName ||
          "Customer",
        customerEmail: user?.email,
        customerPhone: selectedOrderForReport?.customerPhone || "",
        contactPreference: reportData.contactPreference || "email",

        // Order information
        orderId: selectedOrderForReport?.id,
        orderDate: selectedOrderForReport?.createdAt || serverTimestamp(),
        orderTotal: selectedOrderForReport?.totalAmount || 0,

        // Customer's requested action
        requestedAction: reportData.requestedAction || "replace",

        // Status and timestamps
        status: "pending_review",
        submittedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      console.log("Saving to Firestore:", firestoreReportData);

      // Save the report to Firestore
      const reportRef = await addDoc(
        collection(db, "badOrderReports"),
        firestoreReportData
      );
      console.log("Report saved with ID:", reportRef.id);

      // Update the order to mark it as having a bad order
      if (selectedOrderForReport?.id) {
        try {
          const orderRef = doc(db, "orders", selectedOrderForReport.id);

          await updateDoc(orderRef, {
            hasBadOrder: true,
            badOrders: arrayUnion({
              reportId: reportRef.id,
              status: "pending_review",
              submittedAt: new Date(), // Use client time for arrayUnion
              reason: reportData.reason,
              description: reportData.description,
              requestedAction: reportData.requestedAction,
              items: itemsWithPrices,
              contactPreference: reportData.contactPreference,
              // Store summary of attachments in the order doc too (optional)
              attachmentCount: reportData.attachments.length,
            }),
            updatedAt: serverTimestamp(),
          });
          console.log("Order updated successfully");
        } catch (orderError) {
          console.error("Error updating order:", orderError);
          // Continue even if order update fails
        }
      }

      alert(
        "Thank you for reporting the issue! Our team will review it within 24-48 hours and contact you."
      );
      setShowBadOrderModal(false);
      setSelectedOrderForReport(null);
    } catch (error) {
      console.error("Error submitting bad order report:", error);
      alert("Failed to submit report. Please try again.");
    }
  };

  // Check if order is eligible for bad order report
  const isOrderEligibleForReport = (order) => {
    // Only allow reports for orders that are delivered/completed within the last 7 days
    if (!["delivered", "completed"].includes(order.status)) {
      return false;
    }

    const orderDate = order.createdAt;
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    return orderDate >= sevenDaysAgo;
  };

  return (
    <div className="page-container">
      <CustomerSidebar />
      <div
        className={`customer-transactions-page ${
          isCollapsed ? "collapsed" : ""
        }`}
      >
        <CustomerHeader />

        <div className="transactions-content">
          <div className="page-header">
            <h1>My Orders</h1>
            <p>View your order history and track current orders</p>
          </div>

          {/* Filters Section */}
          <div className="customer-filters">
            <div className="search-box">
              <FontAwesomeIcon icon={faSearch} />
              <input
                type="text"
                placeholder="Search orders..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="filter-group">
              <div className="filter-item">
                <FontAwesomeIcon icon={faFilter} />
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                >
                  <option value="all">All Status</option>
                  <option value="pending">Pending</option>
                  <option value="preparing">Preparing</option>
                  <option value="ready">Ready</option>
                  <option value="out-for-delivery">Out for Delivery</option>
                  <option value="delivered">Delivered</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>
          </div>

          {/* Orders List */}
          <div className="orders-list">
            {loading ? (
              <div className="loading">
                <p>Loading your orders...</p>
              </div>
            ) : error ? (
              <div className="no-orders">
                <p>{error}</p>
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="no-orders">
                <FontAwesomeIcon icon={faShoppingCart} size="3x" />
                <p>No orders found</p>
                {(searchTerm || filterStatus !== "all") && (
                  <button
                    className="clear-filters-btn"
                    onClick={() => {
                      setSearchTerm("");
                      setFilterStatus("all");
                    }}
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            ) : (
              filteredOrders.map((order) => {
                const summary = calculateOrderSummary(order);
                const canReportIssue = isOrderEligibleForReport(order);

                return (
                  <div
                    key={order.id}
                    className={`order-card ${
                      selectedOrder?.id === order.id ? "selected" : ""
                    } status-${order.status}`}
                    onClick={() => setSelectedOrder(order)}
                  >
                    <div className="order-header">
                      <div className="order-id">
                        <div className="order-id-number">
                          <FontAwesomeIcon icon={faReceipt} />
                          <strong>Order #{order.id.substring(0, 8)}</strong>
                          {order.deliveryMethod === "delivery" && (
                            <span className="delivery-badge">
                              <FontAwesomeIcon icon={faMotorcycle} /> Delivery
                            </span>
                          )}
                        </div>
                        <span
                          className={`status-badge ${getStatusBadgeClass(
                            order.status
                          )}`}
                        >
                          <FontAwesomeIcon icon={getStatusIcon(order.status)} />
                          {getStatusText(order.status)}
                        </span>
                      </div>
                      <div className="order-date">
                        <FontAwesomeIcon icon={faCalendar} />
                        {formatDate(order.createdAt)}
                      </div>
                    </div>

                    <div className="order-details">
                      <div className="order-summary">
                        <div className="summary-item">
                          <FontAwesomeIcon icon={faBoxOpen} />
                          <div>
                            <span>Items:</span>
                            <strong>
                              {summary.itemCount} ({summary.totalItems} pcs)
                            </strong>
                          </div>
                        </div>
                        <div className="summary-item">
                          <FontAwesomeIcon icon={faCreditCard} />
                          <div>
                            <span>Total:</span>
                            <strong className="order-total">
                              ₱{order.totalAmount?.toFixed(2)}
                            </strong>
                          </div>
                        </div>
                        <div className="summary-item">
                          <FontAwesomeIcon
                            icon={
                              order.deliveryMethod === "delivery"
                                ? faMotorcycle
                                : faStore
                            }
                          />
                          <div>
                            <span>Type:</span>
                            <strong
                              className={`delivery-type ${
                                order.deliveryMethod === "delivery"
                                  ? "delivery"
                                  : "pickup"
                              }`}
                            >
                              {order.deliveryMethod === "delivery"
                                ? "Delivery"
                                : "Pickup"}
                            </strong>
                          </div>
                        </div>
                        <div className="summary-item">
                          <FontAwesomeIcon icon={faCreditCard} />
                          <div>
                            <span>Payment:</span>
                            <strong
                              className={`payment-method ${order.paymentMethod}`}
                            >
                              {order.paymentMethod?.charAt(0).toUpperCase() +
                                order.paymentMethod?.slice(1) || "Cash"}
                            </strong>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="order-actions">
                      <button
                        className="view-details-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedOrder(order);
                        }}
                      >
                        <FontAwesomeIcon icon={faEye} /> View Details
                      </button>
                      <button
                        className="print-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          printReceipt(order);
                        }}
                      >
                        <FontAwesomeIcon icon={faPrint} /> Print Receipt
                      </button>
                      {canReportIssue && (
                        <button
                          className="report-issue-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedOrderForReport(order);
                            setShowBadOrderModal(true);
                          }}
                        >
                          <FontAwesomeIcon icon={faExclamationTriangle} />{" "}
                          Report Issue
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Order Details Modal */}
      {selectedOrder && (
        <div className="modal-overlay" onClick={() => setSelectedOrder(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>
                <FontAwesomeIcon icon={faReceipt} /> Order Details
              </h2>
              <button
                className="close-btn"
                onClick={() => setSelectedOrder(null)}
              >
                <FontAwesomeIcon icon={faTimes} />
              </button>
            </div>

            <div className="modal-body">
              <div className="info-section">
                <h3>
                  <FontAwesomeIcon icon={faUser} /> Customer Information
                </h3>
                <div className="info-item">
                  <span>Name:</span>
                  <strong>{selectedOrder.customerName || "Customer"}</strong>
                </div>
                {selectedOrder.customerEmail && (
                  <div className="info-item">
                    <span>Email:</span>
                    <span>{selectedOrder.customerEmail}</span>
                  </div>
                )}
                {selectedOrder.customerPhone && (
                  <div className="info-item">
                    <span>Phone:</span>
                    <span>{selectedOrder.customerPhone}</span>
                  </div>
                )}
                {selectedOrder.customerAddress && (
                  <div className="info-item">
                    <span>Address:</span>
                    <span>{selectedOrder.customerAddress}</span>
                  </div>
                )}
              </div>

              <div className="info-section">
                <h3>
                  <FontAwesomeIcon icon={faReceipt} /> Order Information
                </h3>
                <div className="info-item">
                  <span>Order ID:</span>
                  <span>{selectedOrder.id}</span>
                </div>
                <div className="info-item">
                  <span>Date Placed:</span>
                  <span>{formatDate(selectedOrder.createdAt)}</span>
                </div>
                <div className="info-item">
                  <span>Status:</span>
                  <span
                    className={`status-badge ${getStatusBadgeClass(
                      selectedOrder.status
                    )}`}
                  >
                    <FontAwesomeIcon
                      icon={getStatusIcon(selectedOrder.status)}
                    />
                    {getStatusText(selectedOrder.status)}
                  </span>
                </div>
                <div className="info-item">
                  <span>Order Type:</span>
                  <span
                    className={`order-type ${
                      selectedOrder.deliveryMethod === "delivery"
                        ? "delivery"
                        : "pickup"
                    }`}
                  >
                    <FontAwesomeIcon
                      icon={
                        selectedOrder.deliveryMethod === "delivery"
                          ? faMotorcycle
                          : faStore
                      }
                    />
                    {selectedOrder.deliveryMethod === "delivery"
                      ? "Delivery"
                      : "Pickup"}
                  </span>
                </div>
                <div className="info-item">
                  <span>Payment Method:</span>
                  <span
                    className={`payment-method ${selectedOrder.paymentMethod}`}
                  >
                    {selectedOrder.paymentMethod === "credit"
                      ? "Credit"
                      : "Cash"}
                  </span>
                </div>
                <div className="info-item">
                  <span>Payment Status:</span>
                  <span
                    className={`payment-status ${selectedOrder.paymentStatus}`}
                  >
                    {selectedOrder.paymentStatus}
                  </span>
                </div>
              </div>

              <div className="order-items-section">
                <h3>
                  <FontAwesomeIcon icon={faBoxOpen} /> Order Items
                </h3>
                <table className="items-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Quantity</th>
                      <th>Price</th>
                      <th>Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedOrder.items?.map((item, index) => (
                      <tr key={index}>
                        <td>{item.name}</td>
                        <td>{item.quantity}</td>
                        <td>₱{item.price?.toFixed(2)}</td>
                        <td>₱{(item.price * item.quantity).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan="3">
                        <strong>Total Items</strong>
                      </td>
                      <td>
                        <strong>{selectedOrder.totalItems || 0}</strong>
                      </td>
                    </tr>
                    <tr>
                      <td colSpan="3">
                        <strong>Total Amount</strong>
                      </td>
                      <td>
                        <strong className="total-amount">
                          ₱{selectedOrder.totalAmount?.toFixed(2) || "0.00"}
                        </strong>
                      </td>
                    </tr>
                    {selectedOrder.paymentMethod === "credit" && (
                      <>
                        <tr>
                          <td colSpan="3">Paid Amount</td>
                          <td>
                            ₱{selectedOrder.paidAmount?.toFixed(2) || "0.00"}
                          </td>
                        </tr>
                        <tr>
                          <td colSpan="3">Remaining Balance</td>
                          <td className="remaining-balance">
                            ₱
                            {selectedOrder.remainingBalance?.toFixed(2) ||
                              "0.00"}
                          </td>
                        </tr>
                      </>
                    )}
                  </tfoot>
                </table>
              </div>

              <div className="modal-actions">
                <button
                  className="print-receipt-btn"
                  onClick={() => {
                    printReceipt(selectedOrder);
                    setSelectedOrder(null);
                  }}
                >
                  <FontAwesomeIcon icon={faPrint} /> Print Receipt
                </button>
                {isOrderEligibleForReport(selectedOrder) && (
                  <button
                    className="report-issue-btn"
                    onClick={() => {
                      setSelectedOrderForReport(selectedOrder);
                      setSelectedOrder(null);
                      setShowBadOrderModal(true);
                    }}
                  >
                    <FontAwesomeIcon icon={faExclamationTriangle} /> Report
                    Issue
                  </button>
                )}
                <button
                  className="close-modal-btn"
                  onClick={() => setSelectedOrder(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bad Order Report Modal */}
      {showBadOrderModal && (
        <CustomerBadOrderModal
          order={selectedOrderForReport}
          onClose={() => {
            setShowBadOrderModal(false);
            setSelectedOrderForReport(null);
          }}
          onSubmitReport={handleBadOrderReportSubmit}
        />
      )}
    </div>
  );
}
