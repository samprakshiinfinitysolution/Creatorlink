const RAZORPAY_API_BASE = "https://api.razorpay.com/v1";

const getAuthHeader = () => {
    const keyId = process.env.RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (!keyId || !keySecret) {
        throw new Error("RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are required for RazorpayX");
    }
    const token = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    return `Basic ${token}`;
};

const razorpayXRequest = async (endpoint, body) => {
    const response = await fetch(`${RAZORPAY_API_BASE}${endpoint}`, {
        method: "POST",
        headers: {
            Authorization: getAuthHeader(),
            "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const errMsg =
            data?.error?.description ||
            data?.error?.reason ||
            data?.message ||
            `RazorpayX API error (${response.status})`;
        throw new Error(errMsg);
    }
    return data;
};

export const createContact = async ({ name, email, referenceId }) => {
    return razorpayXRequest("/contacts", {
        name: (name || "CreatorLink Creator").trim().slice(0, 50),
        email: email || undefined,
        type: "vendor",
        reference_id: referenceId ? String(referenceId) : undefined,
    });
};

export const createFundAccount = async ({ contactId, method, upiId, bankAccount }) => {
    if (method === "upi") {
        return razorpayXRequest("/fund_accounts", {
            contact_id: contactId,
            account_type: "vpa",
            vpa: {
                address: upiId.trim(),
            },
        });
    }

    return razorpayXRequest("/fund_accounts", {
        contact_id: contactId,
        account_type: "bank_account",
        bank_account: {
            name: bankAccount.accountHolderName.trim(),
            ifsc: bankAccount.ifscCode.trim().toUpperCase(),
            account_number: bankAccount.accountNumber.trim(),
        },
    });
};

export const createPayout = async ({
    accountNumber,
    fundAccountId,
    amountPaise,
    mode,
    referenceId,
    purpose = "payout",
    notes = {},
}) => {
    const sourceAccount = accountNumber || process.env.RAZORPAYX_ACCOUNT_NUMBER?.trim();
    if (!sourceAccount) {
        throw new Error("RAZORPAYX_ACCOUNT_NUMBER is not configured");
    }

    return razorpayXRequest("/payouts", {
        account_number: sourceAccount,
        fund_account_id: fundAccountId,
        amount: Math.round(Number(amountPaise)),
        currency: "INR",
        mode,
        purpose,
        queue_if_low_balance: true,
        reference_id: referenceId ? String(referenceId) : undefined,
        notes,
    });
};
