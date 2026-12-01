const URL = import.meta.env.VITE_SUPABASE_URL || "https://wooepjupihpmcwklmolc.supabase.co";
const KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY || "sb_publishable_dqJcF4K7uTkko0gR4xJ9Pg_0fI5c48v";

export type OrderInput = {
  contactName: string;
  email: string;
  phone: string;
  addressLine: string;
  city: string;
  postcode: string;
  country: string;
  items: { id: string; name: string; price: number; qty: number }[];
  subtotal: number;
  shippingMethod: string;
  shippingCost: number;
  total: number;
  paymentPreference: string;
  notes: string;
  documents: File[];
};

function headers(extra?: Record<string, string>) {
  return { apikey: KEY, Authorization: `Bearer ${KEY}`, ...extra };
}

export async function reserveOrder(input: OrderInput) {
  const reference = `NP-${Date.now().toString().slice(-6)}`;
  const documents: { path: string; name: string }[] = [];

  for (const file of input.documents) {
    const safe = file.name.replace(/[^\w.-]+/g, "_");
    const path = `${reference}/${Date.now()}-${safe}`;
    const upload = await fetch(`${URL}/storage/v1/object/verification/${path}`, {
      method: "POST",
      headers: headers({ "Content-Type": file.type || "application/octet-stream", "x-upsert": "false" }),
      body: file,
    });
    if (!upload.ok) {
      const detail = await upload.text();
      throw new Error(`Could not upload "${file.name}": ${detail.slice(0, 180)}`);
    }
    documents.push({ path, name: file.name });
  }

  const insert = await fetch(`${URL}/rest/v1/orders`, {
    method: "POST",
    headers: headers({ "Content-Type": "application/json", Prefer: "return=minimal" }),
    body: JSON.stringify({
      reference,
      contact_name: input.contactName,
      email: input.email,
      phone: input.phone || null,
      address_line: input.addressLine,
      city: input.city,
      postcode: input.postcode,
      country: input.country,
      items: input.items,
      subtotal: input.subtotal,
      shipping_method: input.shippingMethod,
      shipping_cost: input.shippingCost,
      total: input.total,
      payment_preference: input.paymentPreference,
      notes: input.notes || null,
      documents,
      status: "awaiting_verification",
    }),
  });
  if (!insert.ok) {
    const detail = await insert.text();
    throw new Error(`Could not save your order: ${detail.slice(0, 180)}`);
  }
  return { reference };
}
