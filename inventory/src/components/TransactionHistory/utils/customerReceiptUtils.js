/**
 * CUSTOMER VERSION - RECEIPT UTILITIES
 * Independent from Staff version to prevent breaking changes.
 */

// Internal helper to safely format dates without crashing
const formatSafeDate = (dateInput) => {
  if (!dateInput) return "N/A";

  try {
    // 1. Handle Firebase Timestamp (has .toDate())
    if (dateInput.toDate && typeof dateInput.toDate === "function") {
      return dateInput.toDate().toLocaleDateString();
    }
    // 2. Handle Seconds (often from serialized JSON)
    if (dateInput.seconds) {
      return new Date(dateInput.seconds * 1000).toLocaleDateString();
    }
    // 3. Handle Standard Date Object or String
    const dateObj = new Date(dateInput);
    if (isNaN(dateObj.getTime())) return "N/A"; // Invalid date check

    return dateObj.toLocaleDateString();
  } catch (error) {
    console.error("Date formatting error:", error);
    return "N/A";
  }
};

export const printCustomerReceipt = (order) => {
  if (!order) return;

  // Calculate totals safely
  const totalAmount = parseFloat(order.totalAmount || 0).toFixed(2);
  const remainingBalance = parseFloat(order.remainingBalance || 0).toFixed(2);
  const amountPaid = (
    parseFloat(order.totalAmount || 0) - parseFloat(order.remainingBalance || 0)
  ).toFixed(2);

  // Generate Items HTML safely
  const itemsHtml =
    order.items
      ?.map(
        (item) => `
    <tr>
      <td style="padding: 8px; border-bottom: 1px solid #ddd;">${
        item.name || "Item"
      }</td>
      <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: center;">${
        item.quantity || 0
      }</td>
      <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: right;">₱${parseFloat(
        item.price || 0
      ).toFixed(2)}</td>
      <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: right;">₱${(
        parseFloat(item.price || 0) * (item.quantity || 1)
      ).toFixed(2)}</td>
    </tr>
  `
      )
      .join("") || "<tr><td colspan='4'>No items found</td></tr>";

  // Generate Payment History HTML safely (This is where your crash happened)
  // We use optional chaining (?.) and formatSafeDate
  const paymentRows =
    order.paymentHistory
      ?.map(
        (payment) => `
    <tr>
      <td style="padding: 5px; color: #666;">${formatSafeDate(
        payment.date || payment.paymentDate
      )}</td>
      <td style="padding: 5px; color: #666;">${payment.method || "Cash"}</td>
      <td style="padding: 5px; text-align: right; color: #666;">₱${parseFloat(
        payment.amount || 0
      ).toFixed(2)}</td>
    </tr>
  `
      )
      .join("") ||
    "<tr><td colspan='3' style='text-align:center; padding:5px;'>No payment history</td></tr>";

  // Create the receipt window
  const receiptWindow = window.open(
    "",
    "Print Receipt",
    "height=600,width=400"
  );

  receiptWindow.document.write(`
    <html>
      <head>
        <title>Receipt - ${order.id}</title>
        <style>
          body { font-family: 'Courier New', Courier, monospace; padding: 20px; color: #333; }
          .header { text-align: center; margin-bottom: 20px; }
          .divider { border-top: 1px dashed #333; margin: 10px 0; }
          table { width: 100%; border-collapse: collapse; }
          .totals { margin-top: 20px; text-align: right; }
          .footer { text-align: center; margin-top: 30px; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="header">
          <h2>OFFICIAL RECEIPT</h2>
          <p>Order #${order.id.slice(-6).toUpperCase()}</p>
          <p>${formatSafeDate(order.createdAt)}</p>
        </div>

        <div class="divider"></div>

        <div class="customer-info">
          <p><strong>Customer:</strong> ${order.customerName || "Guest"}</p>
        </div>

        <div class="divider"></div>

        <table>
          <thead>
            <tr style="background: #f9f9f9;">
              <th style="text-align: left; padding: 5px;">Item</th>
              <th style="text-align: center; padding: 5px;">Qty</th>
              <th style="text-align: right; padding: 5px;">Price</th>
              <th style="text-align: right; padding: 5px;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>

        <div class="divider"></div>

        <div class="totals">
          <p>Total Amount: <strong>₱${totalAmount}</strong></p>
          <p>Amount Paid: ₱${amountPaid}</p>
          <p>Balance: <strong>₱${remainingBalance}</strong></p>
        </div>

        <br/>
        <h3>Payment History</h3>
        <table>
           ${paymentRows}
        </table>

        <div class="footer">
          <p>Thank you for your business!</p>
        </div>
      </body>
    </html>
  `);

  receiptWindow.document.close();
  receiptWindow.focus();

  // Wait for content to load before printing
  setTimeout(() => {
    receiptWindow.print();
    receiptWindow.close();
  }, 250);
};
