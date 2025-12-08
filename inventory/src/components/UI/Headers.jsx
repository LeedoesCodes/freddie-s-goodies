// components/UI/Headers.jsx - STAFF ONLY VERSION
import React, { useContext, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext.jsx";
import { useSidebar } from "../../context/SidebarContext";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../../Firebase/firebase";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBars } from "@fortawesome/free-solid-svg-icons";
import avatar from "../../assets/images/avatar-default.png";
import "../../styles/header.scss";

export default function Header() {
  const { user, role, isLoggedIn } = useContext(AuthContext);
  const { isCollapsed, isMobile, toggleSidebar } = useSidebar();
  const location = useLocation();
  const navigate = useNavigate();
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Real-time listener for current user data
  useEffect(() => {
    if (!user?.uid) {
      setLoading(false);
      return;
    }

    setLoading(true);

    const unsubscribe = onSnapshot(
      doc(db, "users", user.uid),
      (doc) => {
        if (doc.exists()) {
          setUserData(doc.data());
        }
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching user data:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user?.uid]);

  // Handle profile click - FOR STAFF ONLY
  const handleProfileClick = () => {
    if (!isLoggedIn) {
      navigate("/");
      return;
    }

    console.log("👔 Header.jsx: Staff profile clicked, role:", role);

    // IMPORTANT: Only staff should use this header
    if (role === "customer") {
      console.log(
        "❌ Customer in staff header! Redirecting to /customer-profile"
      );
      navigate("/customer-profile");
      return;
    }

    // Staff go to /profile
    navigate("/profile");
  };

  const pageTitles = {
    "/dashboard": "Dashboard",
    "/analytics": "Analytics",
    "/products": "Products",
    "/settings": "Settings",
    "/orderspage": "Orders",
    "/user-approvals": "User Approvals",
    "/profile": "My Profile",
    "/transactionHistory": "Transaction History",
    "/customer-management": "Customer Management",
    "/user-management": "User Management",
    "/low-stock": "Low Stock Items",
    "/lobby": "Waiting for Approval",
  };

  const title = pageTitles[location.pathname] || "Staff Portal";

  // Get profile picture
  const getProfilePicture = () => {
    if (userData?.photoURL) return userData.photoURL;
    if (user?.photoURL) return user.photoURL;
    return avatar;
  };

  const profilePicture = getProfilePicture();

  // Get role display name
  const getRoleDisplayName = (role) => {
    switch (role) {
      case "admin":
        return "Administrator";
      case "approved":
        return "Employee";
      case "pending":
        return "Pending Approval";
      default:
        return "Staff";
    }
  };

  // If user is customer, don't show this header at all
  if (role === "customer") {
    console.log(
      "⚠️ Header.jsx: Customer detected, this header should not be shown!"
    );
    return null; // Or redirect to customer header
  }

  return (
    <header className={`app-header ${isCollapsed ? "collapsed" : ""}`}>
      <div className="header-left">
        {isMobile && (
          <button
            className="mobile-menu-btn"
            onClick={toggleSidebar}
            aria-label="Toggle sidebar"
            style={{ display: "block" }}
          >
            <FontAwesomeIcon icon={faBars} />
          </button>
        )}

        <h2 className="page-title">{title}</h2>
      </div>

      {isLoggedIn ? (
        <button
          onClick={handleProfileClick}
          className="header-profile"
          aria-label="Go to profile"
          disabled={loading}
        >
          <img
            src={loading ? avatar : profilePicture}
            alt="User"
            className="profile-pic"
            onError={(e) => {
              e.target.src = avatar;
            }}
          />
          {!isMobile && (
            <div className="profile-info">
              <p className="display-name">
                {loading
                  ? "Loading..."
                  : userData?.displayName || user?.displayName || "Staff User"}
              </p>
              <p className="role">
                {loading ? "..." : getRoleDisplayName(role)}
              </p>
            </div>
          )}
        </button>
      ) : (
        <button
          onClick={() => navigate("/")}
          className="header-profile login-prompt"
          aria-label="Login or select role"
        >
          <img src={avatar} alt="Guest" className="profile-pic" />
          {!isMobile && (
            <div className="profile-info">
              <p className="display-name">Guest</p>
              <p className="role">Click to login</p>
            </div>
          )}
        </button>
      )}
    </header>
  );
}
