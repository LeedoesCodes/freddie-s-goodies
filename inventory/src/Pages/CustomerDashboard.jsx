// Pages/CustomerDashboard.jsx - CLEANED JSX
import React, { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContext.jsx";
import CustomerSidebar from "../components/UI/CustomerSidebar.jsx";
import CustomerHeader from "../components/UI/CustomerHeader.jsx";
import { useSidebar } from "../context/SidebarContext.jsx";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faShoppingCart,
  faHistory,
  faBox,
  faUser,
  faCog,
  faQuestionCircle,
  faSpinner,
  faCheckCircle,
  faClock,
  faStar,
  faFire,
} from "@fortawesome/free-solid-svg-icons";
import {
  collection,
  query,
  where,
  getDocs,
  orderBy,
  limit,
} from "firebase/firestore";
import { db } from "../Firebase/firebase";
import "../styles/CustomerDashboard.scss";

export default function CustomerDashboard() {
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const { isCollapsed } = useSidebar();

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    activeOrders: 0,
    totalOrders: 0,
    pendingPayments: 0,
  });
  const [recentActivity, setRecentActivity] = useState([]);
  const [userFavorite, setUserFavorite] = useState(null);
  const [popularProducts, setPopularProducts] = useState([]);

  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!user?.email) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);

        const ordersRef = collection(db, "orders");
        const q = query(ordersRef, where("customerEmail", "==", user.email));
        const querySnapshot = await getDocs(q);

        let activeCount = 0;
        let totalCount = 0;
        let pendingAmount = 0;
        let allOrders = [];
        const productFrequency = {};

        querySnapshot.forEach((doc) => {
          const data = doc.data();
          totalCount++;

          const activeStatuses = [
            "pending",
            "preparing",
            "ready",
            "out-for-delivery",
          ];
          if (activeStatuses.includes(data.status)) {
            activeCount++;
          }

          if (
            data.paymentMethod === "credit" &&
            data.paymentStatus !== "paid"
          ) {
            const amountDue =
              data.remainingBalance !== undefined
                ? data.remainingBalance
                : data.totalAmount;
            pendingAmount += Number(amountDue) || 0;
          }

          allOrders.push({
            id: doc.id,
            ...data,
            createdAt: data.createdAt?.toDate
              ? data.createdAt.toDate()
              : new Date(data.createdAt || Date.now()),
          });

          if (data.items && Array.isArray(data.items)) {
            data.items.forEach((item) => {
              if (item.id) {
                if (!productFrequency[item.id]) {
                  productFrequency[item.id] = {
                    ...item,
                    purchaseCount: 0,
                    totalQuantity: 0,
                  };
                }
                productFrequency[item.id].purchaseCount += 1;
                productFrequency[item.id].totalQuantity += item.quantity || 1;
              }
            });
          }
        });

        const sortedFavorites = Object.values(productFrequency).sort(
          (a, b) => b.totalQuantity - a.totalQuantity
        );
        if (sortedFavorites.length > 0) {
          setUserFavorite(sortedFavorites[0]);
        }

        setStats({
          activeOrders: activeCount,
          totalOrders: totalCount,
          pendingPayments: pendingAmount,
        });

        allOrders.sort((a, b) => b.createdAt - a.createdAt);
        setRecentActivity(allOrders.slice(0, 3));

        const productsRef = collection(db, "products");
        const qPopular = query(productsRef, orderBy("sold", "desc"), limit(3));
        const popularSnapshot = await getDocs(qPopular);

        const popularData = popularSnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        setPopularProducts(popularData);
      } catch (error) {
        console.error("Error fetching dashboard data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [user]);

  const dashboardCards = [
    {
      id: 1,
      title: "Order Products",
      description: "Browse and order products",
      icon: faShoppingCart,
      path: "/customer-orders",
      color: "blue",
    },
    {
      id: 3,
      title: "My Orders",
      description: "View payment and transaction history",
      icon: faHistory,
      path: "/customer-transactions",
      color: "purple",
    },
    {
      id: 4,
      title: "My Profile",
      description: "Manage your account information",
      icon: faUser,
      path: "/customer-profile",
      color: "orange",
    },
    {
      id: 6,
      title: "Settings",
      description: "Account and notification settings",
      icon: faCog,
      path: "/customer-settings",
      color: "gray",
    },
  ];

  const handleCardClick = (path) => {
    if (path && path !== "#") navigate(path);
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-PH", {
      style: "currency",
      currency: "PHP",
    }).format(amount);
  };

  const formatDate = (date) => {
    return date.toLocaleDateString("en-PH", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="page-container">
      <CustomerSidebar />
      <div
        className={`customer-dashboard-page ${isCollapsed ? "collapsed" : ""}`}
      >
        <CustomerHeader />

        <div className="dashboard-content">
          <div className="welcome-section">
            <h1>Welcome, {user?.displayName || "Customer"}!</h1>
            <p className="welcome-subtitle">
              Manage your orders, track deliveries, and update your profile
            </p>
          </div>

          {loading ? (
            <div className="loading">
              <FontAwesomeIcon icon={faSpinner} spin size="3x" />
              <p>Loading dashboard...</p>
            </div>
          ) : (
            <>
              {/* Stats Overview */}
              <div className="stats-overview">
                <div className="stat-card">
                  <div className="stat-icon stat-icon-blue">
                    <FontAwesomeIcon icon={faShoppingCart} />
                  </div>
                  <div className="stat-content">
                    <h3>Active Orders</h3>
                    <p className="stat-value">{stats.activeOrders}</p>
                    <p className="stat-label">In progress</p>
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon stat-icon-green">
                    <FontAwesomeIcon icon={faBox} />
                  </div>
                  <div className="stat-content">
                    <h3>Total Orders</h3>
                    <p className="stat-value">{stats.totalOrders}</p>
                    <p className="stat-label">All time</p>
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon stat-icon-purple">
                    <FontAwesomeIcon icon={faHistory} />
                  </div>
                  <div className="stat-content">
                    <h3>Pending Payments</h3>
                    <p className="stat-value">
                      {formatCurrency(stats.pendingPayments)}
                    </p>
                    <p className="stat-label">To be paid</p>
                  </div>
                </div>
              </div>

              {/* NEW: Popular Products & Favorites (Cleaned) */}
              <div className="dashboard-split-section">
                {/* Your Favorite Product */}
                {userFavorite && (
                  <div className="highlight-card">
                    <h3>
                      <FontAwesomeIcon icon={faStar} className="icon-gold" />
                      Your Top Pick
                    </h3>
                    <div className="product-highlight">
                      {userFavorite.imageUrl ? (
                        <img
                          src={userFavorite.imageUrl}
                          alt={userFavorite.name}
                          className="product-img"
                        />
                      ) : (
                        <div className="placeholder-img">
                          <FontAwesomeIcon icon={faBox} />
                        </div>
                      )}
                      <div className="product-info">
                        <h4>{userFavorite.name}</h4>
                        <p>
                          You've ordered{" "}
                          <strong>{userFavorite.totalQuantity} units</strong>{" "}
                          across {userFavorite.purchaseCount} orders
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Global Popular Products */}
                {popularProducts.length > 0 && (
                  <div className="highlight-card">
                    <h3>
                      <FontAwesomeIcon icon={faFire} className="icon-fire" />
                      Trending Now
                    </h3>
                    <div className="trending-list">
                      {popularProducts.map((prod, idx) => (
                        <div key={prod.id} className="trending-item">
                          <span className="item-rank">
                            <span className="rank-number">{idx + 1}.</span>
                            {prod.name}
                          </span>
                          <span className="item-sold">
                            {prod.sold || 0} sold
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Quick Actions Grid */}
              <div className="quick-actions-section">
                <h2>Quick Actions</h2>
                <div className="actions-grid">
                  {dashboardCards.map((card) => (
                    <div
                      key={card.id}
                      className={`action-card action-card-${card.color}`}
                      onClick={() => handleCardClick(card.path)}
                    >
                      <div className="action-icon">
                        <FontAwesomeIcon icon={card.icon} />
                      </div>
                      <div className="action-content">
                        <h3>{card.title}</h3>
                        <p>{card.description}</p>
                      </div>
                      <div className="action-arrow">→</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Activity */}
              <div className="recent-activity-section">
                <div className="section-header">
                  <h2>Recent Activity</h2>
                  <button
                    className="view-all-btn"
                    onClick={() => navigate("/customer-transactions")}
                  >
                    View All
                  </button>
                </div>
                <div className="activity-list">
                  {recentActivity.length > 0 ? (
                    recentActivity.map((order) => (
                      <div
                        key={order.id}
                        className="activity-item"
                        onClick={() => navigate("/customer-transactions")}
                      >
                        <div className="activity-icon">
                          {["completed", "delivered"].includes(order.status) ? (
                            <FontAwesomeIcon
                              icon={faCheckCircle}
                              className="text-green"
                            />
                          ) : order.status === "cancelled" ? (
                            <FontAwesomeIcon
                              icon={faClock}
                              className="text-red"
                            />
                          ) : (
                            <FontAwesomeIcon
                              icon={faShoppingCart}
                              className="text-blue"
                            />
                          )}
                        </div>
                        <div className="activity-content">
                          <p>
                            <strong>Order #{order.id.slice(0, 8)}</strong> -{" "}
                            {order.status.toUpperCase()}
                          </p>
                          <span className="activity-time">
                            {formatDate(order.createdAt)} •{" "}
                            {formatCurrency(order.totalAmount)}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="activity-item">
                      <div className="activity-icon">
                        <FontAwesomeIcon icon={faBox} />
                      </div>
                      <div className="activity-content">
                        <p>No recent activity</p>
                        <span className="activity-time">
                          Start shopping to see your orders here
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Help Section */}
          <div className="help-section">
            <div className="help-header">
              <FontAwesomeIcon icon={faQuestionCircle} />
              <h3>Need Help?</h3>
            </div>
            <p>
              Contact support at{" "}
              <a href="mailto:leesingeon@gmail.com">leesingeon@gmail.com</a> or
              call <a href="tel:63+9053414599">(63+)905 341 4599</a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
