// TransactionHistory.jsx - FIXED (Matching Function Names)
import React, { useState, useEffect } from "react";
import Sidebar from "../components/UI/Sidebar";
import Header from "../components/UI/Headers";
import { useSidebar } from "../context/SidebarContext";
import { useLocation } from "react-router-dom";

// Import TransactionHistory Components
import StatisticsCards from "../components/TransactionHistory/Components/StatisticsCards";
import ControlsBar from "../components/TransactionHistory/Components/ControlsBar";
import TransactionList from "../components/TransactionHistory/Components/TransactionList";

// Import Modals
import OrderDetailsModal from "../components/TransactionHistory/Modals/OrderDetailsModal";
import PaymentModal from "../components/TransactionHistory/Modals/PaymentModal";
import BadOrderModal from "../components/TransactionHistory/Modals/BadOrderModal";
import CancelOrderModal from "../components/TransactionHistory/Modals/CancelOrderModal";
import DeleteOrderModal from "../components/TransactionHistory/Modals/DeleteOrderModal";
import MarkAsPaidModal from "../components/TransactionHistory/Modals/MarkAsPaidModal";
import StaffBadOrderReviewModal from "../components/TransactionHistory/Modals/StaffBadOrderReviewModal";

// Import Hooks
import { useOrders } from "../components/TransactionHistory/Hooks/useOrders";
import { usePaymentTracking } from "../components/TransactionHistory/Hooks/usePaymentTracking";

// Import Utils
import { printReceipt } from "../components/TransactionHistory/utils/receiptUtils";

// Import Firestore
import {
  collection,
  getDocs,
  doc,
  updateDoc,
  getDoc,
  query,
  where,
  orderBy,
  arrayUnion,
  addDoc,
  writeBatch,
  increment,
} from "firebase/firestore";
import { db } from "../Firebase/firebase";

import "../styles/transaction.scss";

export default function TransactionHistory() {
  const { isCollapsed } = useSidebar();
  const location = useLocation();

  // Add products state
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(false);

  // Use custom hooks
  const {
    orders,
    loading,
    fetchOrders,
    handleCancelOrder,
    handleDeleteOrder,
    handleProcessBadOrder,
  } = useOrders();

  const {
    paymentDetails,
    setPaymentDetails,
    handleRecordPayment,
    handleMarkAsPaid,
  } = usePaymentTracking(fetchOrders);

  // State management
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterPayment, setFilterPayment] = useState("all");
  const [sortBy, setSortBy] = useState("date");
  const [sortOrder, setSortOrder] = useState("desc");
  const [highlightedOrderId, setHighlightedOrderId] = useState(null);

  // Add date filter state
  const [dateFilter, setDateFilter] = useState({
    startDate: "",
    endDate: "",
    dateRange: "all",
  });

  // Modal states
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [paymentModal, setPaymentModal] = useState(null);
  const [badOrderModal, setBadOrderModal] = useState(null);
  const [cancelModal, setCancelModal] = useState(null);
  const [deleteModal, setDeleteModal] = useState(null);
  const [markAsPaidModal, setMarkAsPaidModal] = useState(null);

  // Staff Bad Order Review Modal state
  const [staffBadOrderModal, setStaffBadOrderModal] = useState(null);

  // Bad Order state
  const [badOrderDetails, setBadOrderDetails] = useState({
    items: [],
    action: "replace",
    reason: "",
  });

  // Bad order reports state
  const [badOrderReports, setBadOrderReports] = useState([]);

  // Fetch orders, products, and bad order reports on component mount
  useEffect(() => {
    fetchOrders();
    fetchProducts();
    fetchBadOrderReports();
  }, []);

  // Fetch products
  const fetchProducts = async () => {
    try {
      setProductsLoading(true);
      const querySnapshot = await getDocs(collection(db, "products"));
      const productsData = [];
      querySnapshot.forEach((doc) => {
        productsData.push({ id: doc.id, ...doc.data() });
      });
      setProducts(productsData);
    } catch (error) {
      console.error("Error fetching products:", error);
    } finally {
      setProductsLoading(false);
    }
  };

  // Fetch bad order reports
  const fetchBadOrderReports = async () => {
    try {
      const reportsQuery = query(
        collection(db, "badOrderReports"),
        where("status", "==", "pending_review")
      );
      const querySnapshot = await getDocs(reportsQuery);
      const reports = [];
      querySnapshot.forEach((doc) => {
        const reportData = doc.data();
        const report = {
          id: doc.id,
          ...reportData,
          submittedAt: reportData.submittedAt?.toDate?.() || new Date(),
          orderDate: reportData.orderDate?.toDate?.() || null,
          createdAt: reportData.createdAt?.toDate?.() || new Date(),
        };
        if (reportData.order && typeof reportData.order === "object") {
          report.order = {
            ...reportData.order,
            createdAt: reportData.order.createdAt?.toDate?.() || null,
          };
        }
        reports.push(report);
      });

      if (reports.length > 0) {
        setBadOrderReports(reports);
        return;
      }
      await checkOrdersForBadOrders();
    } catch (error) {
      console.error("Error in fetchBadOrderReports:", error);
      await checkOrdersForBadOrders();
    }
  };

  // Fallback check for bad orders
  const checkOrdersForBadOrders = async () => {
    try {
      const ordersQuery = collection(db, "orders");
      const querySnapshot = await getDocs(ordersQuery);
      const orderReports = [];
      querySnapshot.forEach((doc) => {
        const order = { id: doc.id, ...doc.data() };
        if (order.createdAt?.toDate) order.createdAt = order.createdAt.toDate();
        if (order.badOrders && Array.isArray(order.badOrders)) {
          order.badOrders.forEach((badOrder, index) => {
            if (badOrder.status === "pending_review") {
              const report = {
                id: badOrder.reportId || `${order.id}_badOrder_${index}`,
                orderId: order.id,
                order: order,
                customerName: order.customerName,
                customerEmail: order.customerEmail,
                customerPhone: order.customerPhone,
                items: badOrder.items || [],
                description: badOrder.description || badOrder.reason || "",
                reason: badOrder.reason || "Quality Issue",
                attachments: badOrder.attachments || [],
                requestedAction: badOrder.requestedAction || "replace",
                submittedAt:
                  badOrder.submittedAt?.toDate?.() || order.createdAt,
                contactPreference: badOrder.contactPreference || "email",
                status: badOrder.status || "pending_review",
                source: "order_badOrders_array",
              };
              orderReports.push(report);
            }
          });
        }
      });
      setBadOrderReports(orderReports);
    } catch (error) {
      console.error("Error checking orders for bad orders:", error);
    }
  };

  // --- STAFF APPROVAL & REPLACEMENT LOGIC ---
  const handleStaffApprove = async (decisionData) => {
    try {
      if (!staffBadOrderModal) return;

      const reportRef = doc(db, "badOrderReports", staffBadOrderModal.id);
      const orderRef = doc(db, "orders", staffBadOrderModal.orderId);

      // 1. Update report status
      await updateDoc(reportRef, {
        status: "approved",
        staffDecision: {
          action: decisionData.action,
          staffAction: decisionData.staffAction,
          refundAmount: decisionData.refundAmount,
          notes: decisionData.notes,
          reviewedAt: new Date(),
          reviewedBy: "Staff Member",
        },
        updatedAt: new Date(),
      });

      // 2. Update original order
      const orderDoc = await getDoc(orderRef);
      let originalOrderData = null;

      if (orderDoc.exists()) {
        originalOrderData = orderDoc.data();
        const updatedBadOrders =
          originalOrderData.badOrders?.map((badOrder) =>
            badOrder.reportId === staffBadOrderModal.id
              ? { ...badOrder, status: "approved", staffDecision: decisionData }
              : badOrder
          ) || [];

        await updateDoc(orderRef, {
          badOrders: updatedBadOrders,
          hasBadOrder: updatedBadOrders.some(
            (bo) => bo.status === "pending_review"
          ),
          updatedAt: new Date(),
        });
      }

      // 3. Automated Replacement Order Creation
      if (
        decisionData.staffAction === "replace" ||
        decisionData.staffAction === "refund_replace"
      ) {
        console.log("🔄 Generating warehouse replacement order...");

        const replacementItems = staffBadOrderModal.items
          .filter((item) => item.reportedQuantity > 0)
          .map((item) => ({
            id: item.id,
            name: item.name,
            price: 0,
            originalPrice: item.price,
            quantity: item.reportedQuantity,
            subtotal: 0,
            category: "REPLACEMENT",
          }));

        if (replacementItems.length > 0) {
          const newOrderData = {
            customerName: staffBadOrderModal.customerName,
            customerEmail: staffBadOrderModal.customerEmail || "",
            customerPhone: staffBadOrderModal.customerPhone || "",
            customerAddress: originalOrderData?.customerAddress || "",
            deliveryMethod: originalOrderData?.deliveryMethod || "pickup",
            items: replacementItems,
            totalItems: replacementItems.reduce(
              (acc, item) => acc + item.quantity,
              0
            ),
            totalAmount: 0,
            paymentMethod: "Replacement",
            paymentStatus: "paid",
            status: "pending", // Pending Packing
            statusHistory: [
              {
                status: "pending",
                timestamp: new Date(),
                note: `Authorized Replacement for Order #${staffBadOrderModal.orderId.slice(
                  -8
                )}`,
              },
            ],
            createdAt: new Date(),
            placedAt: new Date(),
            isReplacementOrder: true,
            originalOrderId: staffBadOrderModal.orderId,
            badOrderReportId: staffBadOrderModal.id,
          };

          const batch = writeBatch(db);
          const newOrderRef = doc(collection(db, "orders"));
          batch.set(newOrderRef, newOrderData);

          replacementItems.forEach((item) => {
            const productRef = doc(db, "products", item.id);
            batch.update(productRef, {
              stock: increment(-item.quantity),
              sold: increment(item.quantity),
            });
          });

          await batch.commit();
          handleSuccess(
            "Report Approved. Replacement order sent to warehouse queue."
          );
        } else {
          handleSuccess("Report Approved (No valid items to replace).");
        }
      } else {
        handleSuccess("Bad order report approved successfully");
      }

      setStaffBadOrderModal(null);
      fetchBadOrderReports();
      fetchOrders();
    } catch (error) {
      console.error("Error approving bad order report:", error);
      handleError(error);
    }
  };

  const handleStaffReject = async (decisionData) => {
    try {
      if (!staffBadOrderModal) return;
      const reportRef = doc(db, "badOrderReports", staffBadOrderModal.id);
      const orderRef = doc(db, "orders", staffBadOrderModal.orderId);

      await updateDoc(reportRef, {
        status: "rejected",
        staffDecision: {
          action: decisionData.action,
          notes: decisionData.notes,
          reviewedAt: new Date(),
          reviewedBy: "Staff Member",
        },
        updatedAt: new Date(),
      });

      const orderDoc = await getDoc(orderRef);
      if (orderDoc.exists()) {
        const order = orderDoc.data();
        const updatedBadOrders =
          order.badOrders?.map((badOrder) =>
            badOrder.reportId === staffBadOrderModal.id
              ? { ...badOrder, status: "rejected", staffDecision: decisionData }
              : badOrder
          ) || [];

        await updateDoc(orderRef, {
          badOrders: updatedBadOrders,
          hasBadOrder: updatedBadOrders.some(
            (bo) => bo.status === "pending_review"
          ),
          updatedAt: new Date(),
        });
      }
      handleSuccess("Bad order report rejected successfully");
      setStaffBadOrderModal(null);
      fetchBadOrderReports();
      fetchOrders();
    } catch (error) {
      console.error("Error rejecting bad order report:", error);
      handleError(error);
    }
  };

  const handleStaffRequestMoreInfo = async (decisionData) => {
    try {
      if (!staffBadOrderModal) return;
      const reportRef = doc(db, "badOrderReports", staffBadOrderModal.id);
      const orderRef = doc(db, "orders", staffBadOrderModal.orderId);

      await updateDoc(reportRef, {
        status: "needs_more_info",
        staffDecision: {
          action: decisionData.action,
          notes: decisionData.notes,
          reviewedAt: new Date(),
          reviewedBy: "Staff Member",
        },
        updatedAt: new Date(),
      });

      const orderDoc = await getDoc(orderRef);
      if (orderDoc.exists()) {
        const order = orderDoc.data();
        const updatedBadOrders =
          order.badOrders?.map((badOrder) =>
            badOrder.reportId === staffBadOrderModal.id
              ? {
                  ...badOrder,
                  status: "needs_more_info",
                  staffDecision: decisionData,
                }
              : badOrder
          ) || [];

        await updateDoc(orderRef, {
          badOrders: updatedBadOrders,
          updatedAt: new Date(),
        });
      }
      handleSuccess("Request for more information sent to customer");
      setStaffBadOrderModal(null);
      fetchBadOrderReports();
      fetchOrders();
    } catch (error) {
      console.error("Error requesting more info:", error);
      handleError(error);
    }
  };

  useEffect(() => {
    if (location.state?.highlightedOrder) {
      setHighlightedOrderId(location.state.highlightedOrder);
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  const isOrderOverdue = (order) => {
    const isCreditOrder =
      order.paymentMethod === "credit" || order.paymentMethod === "card";
    if (!isCreditOrder || !order.dueDate) return false;
    try {
      let dueDate;
      if (order.dueDate.toDate) dueDate = order.dueDate.toDate();
      else if (order.dueDate.seconds)
        dueDate = new Date(order.dueDate.seconds * 1000);
      else dueDate = new Date(order.dueDate);
      if (isNaN(dueDate.getTime())) return false;
      const now = new Date();
      const hasBalance =
        order.remainingBalance > 0 &&
        (order.paymentStatus === "pending" ||
          order.paymentStatus === "partial");
      return dueDate < now && hasBalance;
    } catch (error) {
      return false;
    }
  };

  const filterOrdersByDate = (orders) => {
    if (dateFilter.dateRange === "all") return orders;
    const now = new Date();
    let startDate, endDate;
    if (dateFilter.dateRange !== "custom") {
      switch (dateFilter.dateRange) {
        case "today":
          startDate = new Date(now.setHours(0, 0, 0, 0));
          endDate = new Date(now.setHours(23, 59, 59, 999));
          break;
        case "yesterday":
          startDate = new Date(now.setDate(now.getDate() - 1));
          startDate.setHours(0, 0, 0, 0);
          endDate = new Date(startDate);
          endDate.setHours(23, 59, 59, 999);
          break;
        case "thisWeek":
          const firstDay = now.getDate() - now.getDay();
          startDate = new Date(now.setDate(firstDay));
          startDate.setHours(0, 0, 0, 0);
          endDate = new Date(startDate);
          endDate.setDate(startDate.getDate() + 6);
          endDate.setHours(23, 59, 59, 999);
          break;
        case "thisMonth":
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
          endDate = new Date(
            now.getFullYear(),
            now.getMonth() + 1,
            0,
            23,
            59,
            59,
            999
          );
          break;
        default:
          return orders;
      }
    } else {
      if (!dateFilter.startDate || !dateFilter.endDate) return orders;
      startDate = new Date(dateFilter.startDate);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(dateFilter.endDate);
      endDate.setHours(23, 59, 59, 999);
    }
    return orders.filter((order) => {
      let orderDate;
      if (order.createdAt?.toDate) orderDate = order.createdAt.toDate();
      else if (order.createdAt) orderDate = new Date(order.createdAt);
      else return false;
      return orderDate >= startDate && orderDate <= endDate;
    });
  };

  const getFilteredOrders = () => {
    let filtered = filterOrdersByDate(orders);
    if (filterPayment === "overdue") filtered = orders;
    if (filterPayment !== "all") {
      filtered = filtered.filter((order) => {
        if (filterPayment === "cash") return order.paymentMethod === "cash";
        if (filterPayment === "bank_transfer")
          return order.paymentMethod === "bank_transfer";
        if (filterPayment === "cheque") return order.paymentMethod === "cheque";
        if (filterPayment === "credit")
          return ["credit", "card"].includes(order.paymentMethod);
        if (filterPayment === "credit_pending")
          return (
            ["credit", "card"].includes(order.paymentMethod) &&
            order.paymentStatus === "pending"
          );
        if (filterPayment === "credit_partial")
          return (
            ["credit", "card"].includes(order.paymentMethod) &&
            order.paymentStatus === "partial"
          );
        if (filterPayment === "overdue") return isOrderOverdue(order);
        return true;
      });
    }
    if (filterStatus !== "all") {
      filtered = filtered.filter((order) => {
        if (filterStatus === "has_bad_order") return order.hasBadOrder === true;
        return order.status === filterStatus;
      });
    }
    if (searchTerm) {
      const lowerTerm = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (order) =>
          order.customerName?.toLowerCase().includes(lowerTerm) ||
          order.id?.toLowerCase().includes(lowerTerm)
      );
    }
    return filtered.sort((a, b) => {
      let aVal, bVal;
      switch (sortBy) {
        case "date":
          aVal = a.createdAt?.toDate
            ? a.createdAt.toDate()
            : new Date(a.createdAt || 0);
          bVal = b.createdAt?.toDate
            ? b.createdAt.toDate()
            : new Date(b.createdAt || 0);
          break;
        case "customer":
          aVal = a.customerName?.toLowerCase() || "";
          bVal = b.customerName?.toLowerCase() || "";
          break;
        case "totalAmount":
          aVal = a.totalAmount || 0;
          bVal = b.totalAmount || 0;
          break;
        default:
          return 0;
      }
      return sortOrder === "asc"
        ? aVal < bVal
          ? -1
          : 1
        : aVal > bVal
        ? -1
        : 1;
    });
  };

  const finalFilteredOrders = getFilteredOrders();
  const overdueCount = orders.filter(isOrderOverdue).length;
  const pendingBadOrderCount = badOrderReports.length;

  const handleDateRangeChange = (range) =>
    setDateFilter({
      ...dateFilter,
      dateRange: range,
      startDate: "",
      endDate: "",
    });
  const handleCustomDateChange = (type, val) =>
    setDateFilter({ ...dateFilter, [type]: val, dateRange: "custom" });
  const clearDateFilters = () =>
    setDateFilter({ startDate: "", endDate: "", dateRange: "all" });
  const handleSuccess = (msg) => alert(msg);
  const handleError = (err) => {
    console.error(err);
    alert(err.message || "Error occurred");
  };

  // --- WRAPPER HANDLERS FOR ERROR HANDLING (FIXED NAMES) ---
  const handleCancelOrderWithErrorHandling = async (o) => {
    try {
      await handleCancelOrder(o);
      handleSuccess("Cancelled");
      setCancelModal(null);
    } catch (e) {
      handleError(e);
    }
  };
  const handleDeleteOrderWithErrorHandling = async (id) => {
    try {
      await handleDeleteOrder(id);
      handleSuccess("Deleted");
      setDeleteModal(null);
    } catch (e) {
      handleError(e);
    }
  };
  const handleRecordPaymentWithErrorHandling = async (o) => {
    try {
      await handleRecordPayment(o);
      handleSuccess("Recorded");
      setPaymentModal(null);
    } catch (e) {
      handleError(e);
    }
  };
  const handleMarkAsPaidWithErrorHandling = async (o) => {
    try {
      await handleMarkAsPaid(o);
      handleSuccess("Marked Paid");
      setMarkAsPaidModal(null);
    } catch (e) {
      handleError(e);
    }
  };
  const handleProcessBadOrderWithErrorHandling = async (data) => {
    try {
      await handleProcessBadOrder(data);
      handleSuccess("Processed");
      setBadOrderModal(null);
      setBadOrderDetails({ items: [], action: "replace", reason: "" });
    } catch (e) {
      handleError(e);
    }
  };

  return (
    <div className="page-container">
      <Sidebar />
      <div className={`transactions-page ${isCollapsed ? "collapsed" : ""}`}>
        <Header />
        <div className="transactions-content">
          <div className="page-header">
            <h1>Transaction History</h1>
            <p>Manage and review all customer orders</p>

            {pendingBadOrderCount > 0 && (
              <div className="bad-order-alert">
                <div className="alert-content">
                  <span className="alert-icon">⚠️</span>
                  <span>
                    You have <strong>{pendingBadOrderCount}</strong> bad order
                    report(s) pending review
                  </span>
                </div>
                <button
                  className="btn-review-bad-orders"
                  onClick={() =>
                    badOrderReports.length > 0 &&
                    setStaffBadOrderModal(badOrderReports[0])
                  }
                >
                  Review Now
                </button>
              </div>
            )}

            <div className="date-filter-controls">
              <div className="date-filter-group">
                <label>Date Range:</label>
                <select
                  value={dateFilter.dateRange}
                  onChange={(e) => handleDateRangeChange(e.target.value)}
                  className="date-range-select"
                >
                  <option value="all">All Time</option>
                  <option value="today">Today</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="thisWeek">This Week</option>
                  <option value="thisMonth">This Month</option>
                  <option value="custom">Custom Range</option>
                </select>
              </div>
              {dateFilter.dateRange === "custom" && (
                <div className="custom-date-filters">
                  <div className="date-input-group">
                    <label>From:</label>
                    <input
                      type="date"
                      value={dateFilter.startDate}
                      onChange={(e) =>
                        handleCustomDateChange("startDate", e.target.value)
                      }
                    />
                  </div>
                  <div className="date-input-group">
                    <label>To:</label>
                    <input
                      type="date"
                      value={dateFilter.endDate}
                      onChange={(e) =>
                        handleCustomDateChange("endDate", e.target.value)
                      }
                    />
                  </div>
                </div>
              )}
              {(dateFilter.dateRange !== "all" || dateFilter.startDate) && (
                <button
                  className="clear-date-filter"
                  onClick={clearDateFilters}
                >
                  Clear Filter
                </button>
              )}
            </div>
          </div>

          <StatisticsCards
            orders={finalFilteredOrders}
            dateFilter={dateFilter}
            overdueCount={overdueCount}
            pendingBadOrderCount={pendingBadOrderCount}
          />

          <ControlsBar
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            filterStatus={filterStatus}
            setFilterStatus={setFilterStatus}
            filterPayment={filterPayment}
            setFilterPayment={setFilterPayment}
            sortBy={sortBy}
            setSortBy={setSortBy}
            sortOrder={sortOrder}
            setSortOrder={setSortOrder}
            pendingBadOrderCount={pendingBadOrderCount}
            onReviewBadOrders={() =>
              badOrderReports.length > 0 &&
              setStaffBadOrderModal(badOrderReports[0])
            }
          />

          <TransactionList
            orders={finalFilteredOrders}
            loading={loading}
            searchTerm={searchTerm}
            filterStatus={filterStatus}
            filterPayment={filterPayment}
            sortBy={sortBy}
            sortOrder={sortOrder}
            highlightedOrderId={highlightedOrderId}
            onViewOrder={setSelectedOrder}
            onRecordPayment={setPaymentModal}
            onMarkAsPaid={setMarkAsPaidModal}
            onBadOrder={setBadOrderModal}
            onCancelOrder={setCancelModal}
            onDeleteOrder={setDeleteModal}
            onReviewBadOrder={(order) => {
              const report = badOrderReports.find(
                (r) => r.orderId === order.id && r.status === "pending_review"
              );
              if (report) setStaffBadOrderModal(report);
            }}
          />

          {/* All Modals */}
          <OrderDetailsModal
            order={selectedOrder}
            onClose={() => setSelectedOrder(null)}
            onRecordPayment={() => {
              setPaymentModal(selectedOrder);
              setSelectedOrder(null);
            }}
            onMarkAsPaid={() => {
              setMarkAsPaidModal(selectedOrder);
              setSelectedOrder(null);
            }}
            onCancelOrder={() => {
              setCancelModal(selectedOrder);
              setSelectedOrder(null);
            }}
            onPrintReceipt={printReceipt}
            onBadOrder={() => {
              setBadOrderModal(selectedOrder);
              setSelectedOrder(null);
            }}
            onReviewBadOrder={() => {
              const report = badOrderReports.find(
                (r) =>
                  r.orderId === selectedOrder?.id &&
                  r.status === "pending_review"
              );
              if (report) {
                setStaffBadOrderModal(report);
                setSelectedOrder(null);
              }
            }}
          />

          <PaymentModal
            order={paymentModal}
            paymentDetails={paymentDetails}
            setPaymentDetails={setPaymentDetails}
            onClose={() => setPaymentModal(null)}
            onRecordPayment={handleRecordPaymentWithErrorHandling}
          />

          <BadOrderModal
            order={badOrderModal}
            badOrderDetails={badOrderDetails}
            setBadOrderDetails={setBadOrderDetails}
            allProducts={products}
            onClose={() => {
              setBadOrderModal(null);
              setBadOrderDetails({
                items: [],
                action: "replace",
                reason: "",
              });
            }}
            onProcessBadOrder={handleProcessBadOrderWithErrorHandling}
          />

          <CancelOrderModal
            order={cancelModal}
            onClose={() => setCancelModal(null)}
            onConfirm={handleCancelOrderWithErrorHandling}
          />
          <DeleteOrderModal
            order={deleteModal}
            onClose={() => setDeleteModal(null)}
            onConfirm={handleDeleteOrderWithErrorHandling}
          />
          <MarkAsPaidModal
            order={markAsPaidModal}
            onClose={() => setMarkAsPaidModal(null)}
            onConfirm={handleMarkAsPaidWithErrorHandling}
          />

          {/* New Staff Review Modal */}
          <StaffBadOrderReviewModal
            report={staffBadOrderModal}
            onClose={() => setStaffBadOrderModal(null)}
            onApprove={handleStaffApprove}
            onReject={handleStaffReject}
            onRequestMoreInfo={handleStaffRequestMoreInfo}
          />
        </div>
      </div>
    </div>
  );
}
