import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, type FormEvent } from "react";
import { pushOrderToChat } from "@/components/live-chat";
import { cartTotal, gbp, useCart } from "@/lib/cart";
import { sendNotice } from "@/lib/notify";
import { reserveOrder } from "@/lib/orders";

export const Route = createFileRoute("/checkout")({
  component: CheckoutPage,
});

const PAYMENTS = [
  "Bank transfer",
  "Chime",
  "CashApp",
  "Zelle",
  "Apple Pay",
  "Venmo",
  "Skrill",
  "Revolut",
  "Google Pay",
  "IBAN / SEPA",
  "e-Transfer (Canada)",
  "Wire transfer",
];

const COUNTRIES =
  "United Kingdom.Jersey.Guernsey.Isle of Man.Ireland.United States.Canada.Australia.New Zealand.France.Germany.Spain.Portugal.Italy.Netherlands.Belgium.Sweden.Norway.Denmark.Finland.Poland.Switzerland.Austria.Czechia.Greece.Romania.Hungary.Slovakia.Slovenia.Croatia.Estonia.Latvia.Lithuania.Cyprus.Malta.Luxembourg.Iceland.Turkey.United Arab Emirates.Saudi Arabia.Qatar.India.Singapore.Malaysia.Japan.South Korea.China.Hong Kong.South Africa.Nigeria.Kenya.Brazil.Mexico.Argentina.Other country".split(
    ".",
  );

const UK = new Set(["United Kingdom", "Jersey", "Guernsey", "Isle of Man"]);

function shippingFor(country: string) {
  if (!UK.has(country)) {
    return [{ id: "international", label: "International", eta: "7 to 10 working days, tracked", price: 14.95 }];
  }
  return [
    { id: "standard-uk", label: "Standard UK", eta: "2 to 3 working days", price: 0 },
    { id: "express-uk", label: "Express UK", eta: "Order by 2pm Mon–Fri, leaves the same day", price: 7.95 },
  ];
}

function Field({
  label,
  name,
  type = "text",
  value,
  onChange,
  required = true,
  className = "",
}: {
  label: string;
  name: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  className?: string;
}) {
  return (
    <label className={`block text-sm font-medium ${className}`}>
      {label}
      <input
        required={required}
        name={name}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-full border border-line bg-paper px-4 py-3 font-normal"
      />
    </label>
  );
}

function CheckoutPage() {
  const items = useCart((state) => state.items);
  const clear = useCart((state) => state.clear);
  const subtotal = cartTotal(items);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [postcode, setPostcode] = useState("");
  const [country, setCountry] = useState("United Kingdom");
  const options = useMemo(() => shippingFor(country), [country]);
  const [shipId, setShipId] = useState(options[0].id);
  const ship = options.find((item) => item.id === shipId) ?? options[0];
  const [pay, setPay] = useState(PAYMENTS[0]);
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reference, setReference] = useState<string | null>(null);
  const [emailed, setEmailed] = useState(true);
  const total = subtotal + ship.price;

  function onCountry(value: string) {
    setCountry(value);
    setShipId(shippingFor(value)[0].id);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!country) {
      setError("Enter your country.");
      return;
    }
    if (files.length === 0) {
      setError("Attach at least one verification document so we can confirm your order.");
      return;
    }
    setBusy(true);
    try {
      const saved = await reserveOrder({
        contactName: name,
        email,
        phone,
        addressLine: address,
        city,
        postcode,
        country,
        items: items.map(({ id, name: itemName, price, qty }) => ({ id, name: itemName, price, qty })),
        subtotal,
        shippingMethod: ship.label,
        shippingCost: ship.price,
        total,
        paymentPreference: pay,
        notes,
        documents: files,
      });
      const summary = items.map((item) => `${item.qty}× ${item.name}`).join(", ");
      pushOrderToChat({
        reference: saved.reference,
        name,
        email,
        summary: `${summary}. ${ship.label}. ${pay}. ${gbp(total)}.`,
      });
      let mailed = true;
      try {
        await sendNotice({
          name,
          email,
          subject: `Neupulse order ${saved.reference}`,
          message: [
            `Reference: ${saved.reference}`,
            `Name: ${name}`,
            `Email: ${email}`,
            `Phone: ${phone || "—"}`,
            `Address: ${address}, ${city}, ${postcode}, ${country}`,
            `Items: ${summary}`,
            `Shipping: ${ship.label} (${gbp(ship.price)})`,
            `Payment after verification: ${pay}`,
            `Total due after verification: ${gbp(total)}`,
            `Documents uploaded: ${files.map((file) => file.name).join(", ")}`,
            `Notes: ${notes || "—"}`,
            "The same order was sent into the Tawk live chat.",
          ].join("\n"),
          autoresponse: `Your Neupulse order ${saved.reference} is reserved, and we received your documents (${files.map((file) => file.name).join(", ")}). Nothing is charged yet. We review them, usually within one business day, then email payment instructions for ${pay}. Total due after verification: ${gbp(total)}. The live chat on neupulse.ink stays on this browser — no account needed — and any reply we send there is also emailed here.`,
        });
      } catch {
        mailed = false;
      }
      setEmailed(mailed);
      setReference(saved.reference);
      clear();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reserve the order.");
    } finally {
      setBusy(false);
    }
  }

  if (reference) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <p className="text-sm font-medium tracking-wide text-muted">Order reserved</p>
        <h1 className="mt-2 text-4xl font-semibold">{reference}</h1>
        <ol className="mt-6 space-y-3 text-sm text-muted">
          <li><strong className="text-ink">1.</strong> Our team reviews your details and documents — usually within one business day.</li>
          <li><strong className="text-ink">2.</strong> We contact you by email (or live chat, bottom right) to confirm anything missing.</li>
          <li><strong className="text-ink">3.</strong> Once verified, we send payment instructions for <strong className="text-ink">{pay}</strong>.</li>
          <li><strong className="text-ink">4.</strong> You complete payment, and your order ships — 2 to 3 days in the UK, 7 to 10 days worldwide.</li>
        </ol>
        <p className="mt-4 text-sm text-muted">
          {emailed
            ? `A confirmation of the order and the documents you submitted was sent to ${email}. The same order is in the live chat so we can talk straight away.`
            : `Your order and documents are saved. The confirmation email to ${email} is delayed — the live chat (bottom right) already has this order.`}
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link to="/" className="inline-flex min-h-12 items-center rounded-full bg-ink px-7 text-sm font-medium text-paper">Back home</Link>
          <Link to="/help" className="inline-flex min-h-12 items-center rounded-full border border-line px-7 text-sm font-medium">Help Centre</Link>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <h1 className="text-4xl font-semibold">Checkout</h1>
        <p className="mt-4 text-muted">Add something before checkout.</p>
        <Link to="/product" className="mt-6 inline-flex min-h-12 items-center rounded-full bg-ink px-7 text-sm font-medium text-paper">Shop Neupulse C</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-16 lg:grid-cols-5">
      <form className="space-y-8 lg:col-span-3" onSubmit={onSubmit}>
        <div>
          <h1 className="text-4xl font-semibold">Reserve your order</h1>
          <p className="mt-2 text-sm text-muted">No charge today. After your documents are verified we send payment instructions.</p>
        </div>

        <section className="space-y-4 rounded-card border border-line p-5">
          <h2 className="font-medium">Contact</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" name="name" value={name} onChange={setName} />
            <Field label="Email" name="email" type="email" value={email} onChange={setEmail} />
            <Field label="Phone" name="phone" type="tel" value={phone} onChange={setPhone} required={false} />
            <label className="block text-sm font-medium">
              Country
              <select
                required
                value={country}
                onChange={(event) => onCountry(event.target.value)}
                className="mt-1 w-full rounded-full border border-line bg-paper px-4 py-3 font-normal"
              >
                {COUNTRIES.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <Field label="Address" name="address" value={address} onChange={setAddress} className="sm:col-span-2" />
            <Field label="City" name="city" value={city} onChange={setCity} />
            <Field label="Postcode" name="postcode" value={postcode} onChange={setPostcode} />
          </div>
        </section>

        <section className="rounded-card border border-line p-5">
          <h2 className="font-medium">Delivery</h2>
          <div className="mt-3 grid gap-2">
            {options.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setShipId(item.id)}
                className={`tap rounded-2xl border px-4 py-3 text-left text-sm ${ship.id === item.id ? "border-ink bg-mist" : "border-line"}`}
              >
                <span className="font-medium">{item.label}</span>
                <span className="mt-1 block text-muted">{item.eta}</span>
                <span className="mt-1 block font-semibold">{item.price === 0 ? "Free" : gbp(item.price)}</span>
              </button>
            ))}
          </div>
          {!UK.has(country) ? (
            <p className="mt-3 text-xs text-muted">Outside the UK, delivery is £14.95 and takes 7 to 10 working days.</p>
          ) : null}
        </section>

        <section className="rounded-card border border-line p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">3 · How would you like to pay?</h2>
          <p className="mt-2 text-sm text-muted">
            Select your preferred method. <strong className="text-ink">You pay nothing now</strong> — after your documents are verified we send you the payment instructions.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {PAYMENTS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setPay(item)}
                className={`tap min-h-11 rounded-full border px-3 text-sm font-medium ${pay === item ? "border-ink bg-ink text-paper" : "border-line"}`}
              >
                {item}
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-card border border-line p-5">
          <h2 className="font-medium">Verification documents</h2>
          <p className="mt-1 text-sm text-muted">Photos or PDFs. Orders are only confirmed after our team checks them.</p>
          <label className="tap mt-3 flex min-h-24 cursor-pointer items-center justify-center rounded-2xl border border-dashed border-muted/50 bg-mist px-4 text-center text-sm">
            Tap to add photos or PDFs of your documents
            <input
              type="file"
              accept="image/*,.pdf"
              multiple
              className="sr-only"
              onChange={(event) => {
                const picked = Array.from(event.target.files ?? []);
                setFiles((current) => {
                  const names = new Set(current.map((file) => file.name));
                  return [...current, ...picked.filter((file) => !names.has(file.name))];
                });
                event.target.value = "";
              }}
            />
          </label>
          <ul className="mt-3 space-y-2 text-sm">
            {files.map((file) => (
              <li key={file.name} className="flex items-center justify-between gap-3">
                <span className="truncate">{file.name}</span>
                <button type="button" className="underline" onClick={() => setFiles((current) => current.filter((item) => item.name !== file.name))}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
          <label className="mt-4 block text-sm font-medium">
            Notes
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={3}
              placeholder="Delivery notes, questions, or your order's background…"
              className="mt-1 w-full rounded-2xl border border-line px-4 py-3 font-normal"
            />
          </label>
        </section>

        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <button
          type="submit"
          disabled={busy}
          className="tap inline-flex min-h-12 w-full items-center justify-center rounded-full bg-ink text-sm font-medium text-paper disabled:opacity-60"
        >
          {busy ? "Reserving…" : `Reserve order · ${gbp(total)} due after verification`}
        </button>
      </form>

      <aside className="h-fit rounded-card bg-mist p-6 lg:col-span-2">
        <h2 className="font-medium">Your order</h2>
        <ul className="mt-4 space-y-3 text-sm">
          {items.map((item) => (
            <li key={item.id} className="flex justify-between gap-3">
              <span>{item.name}{item.qty > 1 ? ` × ${item.qty}` : ""}</span>
              <span>{gbp(item.price * item.qty)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 flex justify-between text-sm text-muted">
          <span>Delivery</span>
          <span>{ship.price === 0 ? "Free" : gbp(ship.price)}</span>
        </p>
        <p className="mt-4 flex justify-between border-t border-line pt-4 font-semibold">
          <span>Due after verification</span>
          <span>{gbp(total)}</span>
        </p>
      </aside>
    </div>
  );
}
