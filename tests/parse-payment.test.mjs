import { test } from "node:test";
import assert from "node:assert/strict";
import { isOutgoingPayment, parseSharedPayment } from "../lib/parse-payment.ts";

// Modelled on common Indian bank alert wording; all details are made up.
const PAYMENTS = [
  ["HDFC UPI", "Sent Rs.1450.00\nFrom HDFC Bank A/C *1234\nTo BESCOM\nOn 26/12/26\nRef 612345678901\nNot You?\nCall 18002586161/SMS BLOCK UPI to 7308080808", 1450, "BESCOM"],
  ["ICICI UPI", "ICICI Bank Acct XX123 debited for Rs 299.00 on 26-Dec-26; JIO PREPAID credited. UPI:612345678901. Call 18002662 for dispute.", 299, "Jio"],
  ["SBI UPI", "Dear UPI user A/C X1234 debited by 100.0 on date 26Dec26 trf to RAVI KUMAR Refno 612345678901. If not u? call 1800111109. -SBI", 100, "RAVI KUMAR"],
  ["Axis UPI", "INR 500.00 debited\nA/c no. XX1234\n26-12-26, 10:00:00\nUPI/P2M/612345678901/TATA POWER\nNot you? SMS BLOCKUPI Cust ID to 919951860002", 500, "TATA POWER"],
  ["Kotak UPI", "Sent Rs.80.00 from Kotak Bank AC X1234 to bescom@paytm on 26-12-26.UPI Ref 612345678901. Not you, https://kotak.com/x", 80, "bescom"],
  ["HDFC card", "Spent Rs.1200 On HDFC Bank Card 1234 At SWIGGY On 2026-12-26:10:10:10 Not You? Call 18002586161", 1200, "Swiggy"],
  ["ICICI card", "INR 1,250.50 spent using ICICI Bank Card XX1234 on 26-Dec-26 on CROMA RETAIL. Avl Limit: INR 1,00,000.00. If not you, call 1800 2662", 1250.5, "CROMA RETAIL"],
  ["balance quoted", "INR 100.00 debited. Avl Bal INR 5,000.00 -Canara Bank", 100, null],
  ["account only", "An amount of INR 640.00 has been DEBITED to your account XXX123 on 26/12/2026. Total Avail.bal INR 9000.00. - Canara Bank", 640, null],
  ["ATM", "Rs.2000 withdrawn from A/C X1234 on 26-12-26. Avl Bal Rs.8000.00 -IDFC FIRST Bank", 2000, "ATM withdrawal"],
];
for (const [name, text, amount, merchant] of PAYMENTS) {
  test(`reads ${name}`, () => {
    const parsed = parseSharedPayment(text);
    assert.deepEqual([parsed.amount, parsed.merchant, isOutgoingPayment(text)], [amount, merchant, true]);
  });
}

const IGNORED = [
  ["OTP", "123456 is OTP for txn of INR 500.00 at AMAZON on your HDFC Bank card. Do not share."],
  ["OTP for a debit", "OTP is 123456 for Rs.500 to be debited from your account."],
  ["money received", "Rs.5000.00 credited to HDFC Bank A/c XX1234 on 26-12-26 from RAVI. UPI 612345678901"],
  ["card bill received", "Payment of Rs 5000 received towards your ICICI Bank Credit Card XX1234."],
  ["refund", "Refund of Rs.299 from AMAZON has been credited to your card XX1234."],
  ["failed", "Your UPI txn of Rs.200 to SWIGGY has failed. Any amount debited will be returned."],
  ["upcoming autopay", "Rs.649 will be debited from your account on 28-12-26 for NETFLIX autopay."],
  ["bill due", "Your BESCOM bill of Rs.1450 is due on 30-12-26. Ignore if paid."],
  ["request", "RAVI has requested money: Rs.300. Approve only if you know them. Amount is debited on approval."],
  ["personal chat", "I paid the plumber yesterday, will tell you later"],
];
for (const [name, text] of IGNORED) {
  test(`ignores ${name}`, () => assert.equal(isOutgoingPayment(text), false));
}

test("reads the payment method", () => {
  assert.equal(parseSharedPayment("Rs.450.00 spent on HDFC Credit Card at Swiggy").paymentMethod, "Credit Card · HDFC");
});
