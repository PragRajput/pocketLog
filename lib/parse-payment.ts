// Best-effort extraction of an amount + merchant from shared text
// (a bank debit SMS, an order-confirmation, etc.). Heuristic, not perfect —
// the user confirms before saving.

const MERCHANTS = [
  "Swiggy", "Zomato", "Flipkart", "Amazon", "Blinkit", "Zepto", "BigBasket",
  "Instamart", "Dunzo", "Myntra", "Ajio", "Nykaa", "Meesho",
  "Uber", "Ola", "Rapido", "BookMyShow", "IRCTC", "MakeMyTrip", "Ixigo",
  "Netflix", "Spotify", "Hotstar", "Jio", "Airtel", "Vi",
  "PhonePe", "Paytm", "GooglePay", "CRED",
];

// Banks shorten or glue brand names, or send the company behind them:
// "AMZN MKTP", "swiggystores", "WWWMYNTRACOM". First match wins, so Instamart
// comes before Swiggy.
const ALIASES: [RegExp, string][] = [
  [/instamart|scootsy/i, "Instamart"],
  [/swiggy|bundl tech/i, "Swiggy"],
  [/amazon|amzn/i, "Amazon"],
  [/flipkart/i, "Flipkart"],
  [/myntra/i, "Myntra"],
  [/\bcred\b|dreamplug/i, "CRED"],
];

const BANKS = [
  "HDFC", "ICICI", "SBI", "Axis", "Kotak", "IDFC", "Canara", "RBL", "IndusInd",
  "Yes Bank", "Bank of Baroda", "BOB", "PNB", "Union Bank", "Amex",
  "American Express", "Citi", "Standard Chartered", "AU", "Federal",
];

export interface ParsedPayment {
  amount: number | null;
  merchant: string | null;
  paymentMethod: string | null; // e.g. "Credit Card · HDFC", "Debit Card", "UPI"
  raw: string;
}

// Detect how the payment was made from a card/UPI alert SMS or email.
function detectPaymentMethod(raw: string): string | null {
  let type: string | null = null;
  if (/credit\s*card/i.test(raw)) type = "Credit Card";
  else if (/debit\s*card/i.test(raw)) type = "Debit Card";
  else if (/\bUPI\b/i.test(raw)) type = "UPI";
  else if (/\bcard\b/i.test(raw)) type = "Card";

  let bank: string | null = null;
  for (const b of BANKS) {
    if (new RegExp(`\\b${b}\\b`, "i").test(raw)) { bank = b; break; }
  }

  if (type && bank) return `${type} · ${bank}`;
  return type ?? bank ?? null;
}

const WALLETS = new Set(["PhonePe", "Paytm", "GooglePay", "CRED"]);

const AMOUNT = "([\\d,]*\\d(?:\\.\\d{1,2})?)";

// Bank messages also quote balances and card limits, so skip those amounts and
// prefer one that directly follows a payment word.
function findAmount(raw: string): number | null {
  const found = [...raw.matchAll(new RegExp(`(?:₹|\\brs\\.?|\\binr)\\s?${AMOUNT}`, "gi"))]
    .map((m) => ({ value: m[1], before: raw.slice(Math.max(0, m.index - 28), m.index) }))
    .filter((c) => !/\b(?:bal|balance|limit|lmt|avl|avail|available)\b[^\d]*$/i.test(c.before));
  const near = found.find((c) => /(?:debited|debit|paid|spent|sent|purchase|txn|payment of|charged)[^\d₹]{0,20}$/i.test(c.before));
  // SBI omits the currency ("debited by 100.0"); shared text may be a bare "450.00".
  const bare = raw.match(new RegExp(`debited (?:by|for|with) ${AMOUNT}`, "i"))
    ?? raw.match(/(?:^|\s)([\d,]+\.\d{1,2})(?:\s|$)/);
  const picked = near?.value ?? found[0]?.value ?? bare?.[1];
  const amount = picked ? Number(picked.replace(/,/g, "")) : NaN;
  return amount > 0 ? amount : null;
}

function cleanPayee(value: string): string | null {
  const name = value
    .replace(/_+/g, " ")
    .replace(/\s+(?:on|via|using|ref(?:no)?|upi|dated|from|avl|not you)\b.*$/i, "")
    .replace(/[\s.,;:-]+$/, "")
    .trim();
  if (name.length < 2 || /^(?:your|you|a\/?c|acct?|account|the|block|call)\b/i.test(name)) return null;
  return name;
}

function findPayee(raw: string): string | null {
  const patterns = [
    /UPI\/P2[MA]\/\d+\/([^/\n]{2,40})/i,                             // Axis
    /\d{2}-\d{2}-\d{2,4},?\s+\d{2}:\d{2}:\d{2}(?:\s*IST)?\s*\n\s*(?!avl|bal|not you|sms)([A-Za-z][^/\n]{1,39})(?=\n|$)/i, // Axis card
    /;\s*([A-Za-z][\w&.\-@ ]{1,40}?)\s+credited/i,                    // ICICI UPI
    /\bon\s+\d{1,2}[-/][A-Za-z\d]{2,3}[-/]\d{2,4}\s+(?:on|at)\s+([A-Za-z][\w&.\-* ]{1,40})/i, // ICICI card
    /\b(?:trf to|to|at|@)\s+\.*([A-Za-z0-9][\w&.\-@* ]{1,40})/gi,
  ];
  for (const re of patterns) {
    for (const m of raw.matchAll(new RegExp(re.source, "gi"))) {
      const name = /^\d+$/.test(m[1].trim()) ? null : cleanPayee(m[1]);
      if (name) return name;
    }
  }
  return null;
}

function knownMerchant(text: string, includeWallets: boolean): string | null {
  const alias = ALIASES.find(([re]) => re.test(text));
  if (alias) return alias[1];
  return MERCHANTS.find((m) => (includeWallets || !WALLETS.has(m)) && new RegExp(`\\b${m}\\b`, "i").test(text)) ?? null;
}

export function parseSharedPayment(text: string | undefined | null): ParsedPayment {
  const raw = (text ?? "").trim();
  if (!raw) return { amount: null, merchant: null, paymentMethod: null, raw: "" };

  // The named payee wins: "bescom@paytm" is BESCOM, not Paytm.
  const payee = findPayee(raw)?.replace(/@.*$/, "");
  const merchant = payee
    ? knownMerchant(payee, false) ?? payee
    : /\bwithdrawn\b/i.test(raw) ? "ATM withdrawal" : knownMerchant(raw, true);

  return { amount: findAmount(raw), merchant, paymentMethod: detectPaymentMethod(raw), raw };
}

// Paying a card bill moves money for purchases the card's own SMS already
// reported, so logging it as well would count them twice.
export function isCardBill(text: string): boolean {
  if (/\bspent\b/i.test(text)) return false;
  return parseSharedPayment(text).merchant === "CRED" || /\b(?:credit\s*)?card\s+(?:bill|payment|pymt)\b/i.test(text);
}

// True only for "money has left your account" alerts. Used for automatic
// capture, where nobody has looked at the message first.
export function isOutgoingPayment(text: string): boolean {
  if (/\bOTP\b.{0,20}\b(?:is|for)\b|\bis\b.{0,25}\b(?:OTP|one[- ]time)/i.test(text)) return false;
  if (/\b(?:declined|failed|unsuccessful|reversed|reversal|refund(?:ed)?)\b/i.test(text)) return false;
  if (/\b(?:will be|to be|shall be) (?:auto[- ]?)?(?:debited|charged|deducted)\b|\b(?:is|amount|total|min(?:imum)?) due\b|\bdue (?:on|date|by)\b|\boverdue\b|\brequest(?:ed)?\b.{0,30}\b(?:money|payment|rs|inr)\b/i.test(text)) return false;
  return /\b(?:debited|spent|sent|paid|purchase|withdrawn|charged)\b/i.test(text) && findAmount(text) !== null;
}
