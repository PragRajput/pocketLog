import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { categoryHint } from "../lib/category-hints.ts";
import { isCardBill, isOutgoingPayment, parseSharedPayment } from "../lib/parse-payment.ts";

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

// The same shops as each bank writes them. U = UPI, C = card.
const hdfcU = n => `Sent Rs.450.00\nFrom HDFC Bank A/C *1234\nTo ${n}\nOn 28/12/26\nRef 612345678901\nNot You?\nCall 18002586161/SMS BLOCK UPI to 7308080808`;
const hdfcC = n => `Spent Rs.450 On HDFC Bank Card 1234 At ${n} On 2026-12-28:21:10:10 Not You? To Block+Reissue Call 18002586161/SMS BLOCK CC 1234 to 7308080808`;
const axisC = n => `Spent INR 450\nAxis Bank Card no. XX1234\n28-12-26 21:10:00 IST\n${n}\nAvl Limit: INR 45000\nNot you? SMS BLOCK 1234 to 919951860002`;
const axisU = n => `INR 450.00 debited\nA/c no. XX1234\n28-12-26, 21:10:00\nUPI/P2M/612345678901/${n}\nNot you? SMS BLOCKUPI Cust ID to 919951860002`;
const sbiU = n => `Dear UPI user A/C X1234 debited by 450.0 on date 28Dec26 trf to ${n} Refno 612345678901. If not u? call 1800111109. -SBI`;
const sbiC = n => `Rs.450.00 spent on your SBI Credit Card ending 1234 at ${n} on 28/12/26. Trxn. not done by you? Report at https://sbicard.com/Dispute`;
const kotU = n => `Sent Rs.450.00 from Kotak Bank AC X1234 to ${n} on 28-12-26.UPI Ref 612345678901. Not you, https://kotak.com/KBANKT/Fraud`;
const kotC = n => `INR 450 spent on Kotak Credit Card x1234 on 28-DEC-2026 at ${n}. Avl limit INR 45000. Not you? Tap https://kotak.com/x`;
const SHOPS = [
  ["Swiggy", sbiU("SWIGGY")],
  ["Swiggy", kotU("swiggystores@icici")],
  ["Swiggy", hdfcC("..SWIGGY_")],
  ["Swiggy", axisC("SWIGGY LIMI")],
  ["Swiggy", axisC("BUNDL TECHN")],
  ["Swiggy", sbiC("WWW SWIGGY IN")],
  ["Swiggy", kotC("PYU*Swiggy")],
  ["Instamart", hdfcU("SWIGGY INSTAMART")],
  ["Instamart", kotU("swiggyinstamart@icici")],
  ["Instamart", axisC("INSTAMART")],
  ["Instamart", hdfcC("RSP*INSTAMART")],
  ["Instamart", axisC("SCOOTSY LOG")],
  ["Amazon", hdfcU("AMAZON PAY")],
  ["Amazon", kotU("amazonpay@apl")],
  ["Amazon", axisC("AMAZON PAY I")],
  ["Amazon", sbiC("AMAZONIN")],
  ["Amazon", kotC("AMAZON PAY INDIA PRIVA")],
  ["Amazon", hdfcC("AMZN MKTP IN")],
  ["Flipkart", axisU("FLIPKART")],
  ["Flipkart", kotU("flipkart.payu@hdfcbank")],
  ["Flipkart", axisC("FLIPKART PAY")],
  ["Flipkart", sbiC("FLIPKARTINTERNETPVTLTD")],
  ["Flipkart", hdfcC("FLIPKART_PAYMENTS")],
  ["Myntra", hdfcU("MYNTRA DESIGNS PVT LTD")],
  ["Myntra", kotU("myntra@axisbank")],
  ["Myntra", axisC("MYNTRA DESI")],
  ["Myntra", sbiC("WWWMYNTRACOM")],
  ["CRED", hdfcU("CRED Club")],
  ["CRED", kotU("cred.club@axisb")],
  ["CRED", sbiU("CRED")],
  ["CRED", axisU("CRED CLUB")],
  ["CRED", hdfcU("DREAMPLUG TECHNOLOGIES")],
  ["RAVI KUMAR", sbiU("RAVI KUMAR")],
  ["RAM STORES", axisC("RAM STORES")],
  ["ravistore", kotU("ravistore@ybl")],
  ["CREDENCE HOSPITAL", hdfcC("CREDENCE HOSPITAL")],
  ["VISHAL MART", sbiC("VISHAL MART")],
  ["COLA HOUSE", kotC("COLA HOUSE")],
];
for (const [name, text] of SHOPS) {
  test(`${name}: ${JSON.stringify(text.slice(0, 80))}`, () => {
    assert.equal(isOutgoingPayment(text), true);
    const { amount, merchant } = parseSharedPayment(text);
    assert.deepEqual({ amount, merchant }, { amount: 450, merchant: name });
  });
}

test("card repayments, bills due and refunds are skipped", () => {
  for (const text of [
    "Payment of Rs.5000 received on your HDFC Bank Credit Card ending 1234 on 28/12/26. Your available limit is Rs 90000",
    "Dear SBI Cardholder, payment of Rs.5000.00 has been credited to your SBI Credit Card ending 1234 on 28/12/26",
    "Hi! Your Axis Bank Credit Card bill of INR 5000 is due on 02-01-27. Pay via CRED",
    "Rs.450.00 refunded by Myntra to your HDFC Bank Card 1234",
  ]) assert.equal(isOutgoingPayment(text), false, text);
});

test("card bill payments are flagged, purchases are not", () => {
  assert.equal(isCardBill(kotU("cred.club@axisb")), true);
  assert.equal(isCardBill("Rs.5000 debited from A/c XX1234 for HDFC Credit Card payment on 28-12-26"), true);
  for (const text of [hdfcU("SWIGGY"), sbiC("AMAZONIN"), hdfcC("CREDENCE HOSPITAL"), kotC("PYU*Swiggy")]) assert.equal(isCardBill(text), false, text);
});

const defaults = [...readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8").matchAll(/^ {2}\('([^']+)', '#/gm)].map((m) => m[1]);
const HINTS = [
  ["IRCTC", "Travel"], ["redBus", "Travel"], ["MakeMyTrip", "Travel"], ["InterGlobe Aviation", "Travel"], ["OYO ROOMS", "Hotel / Stay"], ["Airbnb", "Hotel / Stay"],
  ["Uber", "Auto / Cab"], ["Swiggy", "Dining Out"], ["Instamart", "Groceries"], ["JioMart", "Groceries"], ["Jio", "Mobile / Internet"], ["JioHotstar", "Subscriptions"],
  ["Netflix", "Subscriptions"], ["BookMyShow", "Entertainment"], ["Myntra", "Clothing"], ["Nykaa Fashion", "Clothing"], ["Nykaa", "Personal Care"], ["Amazon", "Shopping"], ["Flipkart", "Shopping"],
  ["LIC of India", "Insurance"], ["BESCOM", "Electricity Bill"], ["Indane Gas", "Gas / Water Bill"], ["Indian Oil", "Petrol / Fuel"], ["1mg", "Medical"], ["cult.fit", "Fitness"],
  ["RAVI KUMAR", null], ["Hotel Saravana Bhavan", null], ["CRED", null],
];
for (const [merchant, category] of HINTS) {
  test(`suggests ${category ?? "nothing"} for ${merchant}`, () => {
    assert.equal(categoryHint(merchant), category);
    if (category) assert.ok(defaults.includes(category), `${category} is not a default category`);
  });
}
