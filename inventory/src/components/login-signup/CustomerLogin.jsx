// components/login-signup/CustomerLogin.jsx
import React, { useState } from "react";
import { auth, db } from "../../Firebase/firebase";
import { signInWithEmailAndPassword } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { useNavigate, Link, useLocation } from "react-router-dom";
import "../../styles/login.scss";
import freddieLogo from "../../assets/images/freddie-logo.png";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";

export default function CustomerLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordReveal, setPasswordReveal] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const successMessage = location.state?.successMessage;

  // Back button handler - goes back to role selection
  const handleBackToRoleSelection = () => {
    navigate("/");
  };

  const handleUserRedirect = async (user) => {
    const userRef = doc(db, "users", user.uid);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists()) {
      const data = userSnap.data();
      const role = data.role;

      console.log("Customer login - User role:", role);

      // Check if this is actually a customer
      if (role === "customer") {
        // Redirect to customer dashboard
        console.log("Redirecting customer to /customer-dashboard");
        navigate("/customer-dashboard", {
          state: {
            successMessage: "Welcome back!",
            isReturningCustomer: true,
          },
        });
      } else {
        // If someone with staff role tries to login via customer login
        setError(
          "This account is not a customer account. Please use the staff login."
        );
        await auth.signOut(); // Sign them out
      }
    } else {
      // User document doesn't exist in Firestore
      console.error("User document not found in Firestore");
      setError("Account configuration error. Please contact support.");
      await auth.signOut(); // Sign them out
    }
  };

  const handleCustomerLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    // Basic validation
    if (!email.trim() || !password.trim()) {
      setError("Please enter both email and password.");
      setLoading(false);
      return;
    }

    try {
      const userCredential = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      console.log("Login successful, user:", userCredential.user.uid);

      // Give Firebase a moment to update auth state
      setTimeout(async () => {
        await handleUserRedirect(userCredential.user);
      }, 300);
    } catch (err) {
      console.error("Login error:", err.code, err.message);

      let errorMessage = "Login failed. Please try again.";

      if (err.code === "auth/user-not-found") {
        errorMessage = "No account found with this email.";
      } else if (err.code === "auth/wrong-password") {
        errorMessage = "Incorrect password. Please try again.";
      } else if (err.code === "auth/invalid-credential") {
        errorMessage = "Invalid email or password.";
      } else if (err.code === "auth/too-many-requests") {
        errorMessage = "Too many failed attempts. Please try again later.";
      } else if (err.code === "auth/user-disabled") {
        errorMessage =
          "This account has been disabled. Please contact support.";
      } else if (err.code === "auth/invalid-email") {
        errorMessage = "Please enter a valid email address.";
      } else if (err.code === "auth/network-request-failed") {
        errorMessage = "Network error. Please check your internet connection.";
      }

      setError(errorMessage);
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="split-container">
        <div className="logo-side">
          {/* Back Button */}
          <button
            className="back-button"
            onClick={handleBackToRoleSelection}
            aria-label="Go back to role selection"
          >
            <FontAwesomeIcon icon={faArrowLeft} />
            <span>Back</span>
          </button>
          <img src={freddieLogo} alt="Company Logo" className="company-logo" />
        </div>

        <div className="form-side">
          <form onSubmit={handleCustomerLogin}>
            <h1>Customer Login</h1>

            {/* Customer badge */}
            <div className="customer-badge">
              <span>Customer</span>
            </div>

            {successMessage && (
              <p className="prompt success">{successMessage}</p>
            )}

            <div className="inputbox">
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
                autoComplete="email"
              />
              <input
                type={passwordReveal ? "text" : "password"}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
                autoComplete="current-password"
              />
            </div>

            <label className="show-password">
              <input
                type="checkbox"
                checked={passwordReveal}
                onChange={() => setPasswordReveal(!passwordReveal)}
                disabled={loading}
              />
              Show Password
            </label>

            <button type="submit" className="email-login" disabled={loading}>
              {loading ? "Logging in..." : "Login"}
            </button>

            <p className="or-text">or</p>

            {/* Links section */}
            <div className="customer-links">
              <Link to="/customer-register" className="register-link">
                Create An Account
              </Link>
              <Link to="/forgot-password" className="forgot-password">
                Forgot Password?
              </Link>
            </div>

            {error && <p className="prompt error">{error}</p>}

            {/* Add information about what customer login provides */}
            <div className="customer-info">
              <p className="info-text">
                <small>Customer login allows you to:</small>
              </p>
              <ul className="customer-features">
                <li>
                  <small>View your order history</small>
                </li>
                <li>
                  <small>Track current orders</small>
                </li>
                <li>
                  <small>Update your profile</small>
                </li>
                <li>
                  <small>View transaction history</small>
                </li>
              </ul>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
