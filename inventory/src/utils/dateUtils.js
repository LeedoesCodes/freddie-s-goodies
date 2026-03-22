import { Timestamp } from "firebase/firestore";

/**
 * Safely converts any Firebase Timestamp or Date string to a JS Date object
 */
export const getJsDate = (dateInput) => {
  if (!dateInput) return null;

  // Handle Firebase Timestamp (standard)
  if (dateInput.toDate && typeof dateInput.toDate === "function") {
    return dateInput.toDate();
  }
  // Handle raw seconds (sometimes happens with serialized JSON)
  if (dateInput.seconds) {
    return new Date(dateInput.seconds * 1000);
  }
  if (dateInput._seconds) {
    return new Date(dateInput._seconds * 1000);
  }
  // Handle standard Date object or string
  return new Date(dateInput);
};

/**
 * Checks if a specific order is overdue
 */
export const isOrderOverdue = (order) => {
  const isCreditOrder =
    order.paymentMethod === "credit" || order.paymentMethod === "card";
  if (!isCreditOrder || !order.dueDate) return false;

  const dueDate = getJsDate(order.dueDate);
  // Invalid date check
  if (!dueDate || isNaN(dueDate.getTime())) return false;

  const now = new Date();

  // Check if balance remains and status is not paid/completed
  const hasBalance =
    order.remainingBalance > 0 &&
    (order.paymentStatus === "pending" || order.paymentStatus === "partial");

  // It is overdue if Due Date is in the past AND they still owe money
  return dueDate < now && hasBalance;
};

/**
 * Helper to check if a date falls within a range
 */
export const isDateInRange = (dateInput, startDate, endDate) => {
  const date = getJsDate(dateInput);
  if (!date) return false;
  return date >= startDate && date <= endDate;
};
