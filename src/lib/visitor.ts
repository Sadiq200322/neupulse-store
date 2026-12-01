export type Visitor = {
  id: string;
  name: string;
  email: string;
};

const KEY = "neupulse-visitor";
const YEAR = 60 * 60 * 24 * 365 * 10;

function write(visitor: Visitor) {
  localStorage.setItem(KEY, JSON.stringify(visitor));
  document.cookie = `np_visitor=${encodeURIComponent(visitor.id)}; Max-Age=${YEAR}; Path=/; SameSite=Lax`;
}

export function loadVisitor(): Visitor {
  if (typeof localStorage === "undefined") {
    return { id: "pending", name: "", email: "" };
  }
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Visitor;
      if (parsed?.id) {
        const visitor = { id: parsed.id, name: parsed.name || "", email: parsed.email || "" };
        write(visitor);
        return visitor;
      }
    }
  } catch {
    /* keep a fresh visitor */
  }
  const created = { id: crypto.randomUUID(), name: "", email: "" };
  write(created);
  return created;
}

export function saveVisitor(patch: Partial<Visitor>): Visitor {
  const next = { ...loadVisitor(), ...patch, id: patch.id || loadVisitor().id };
  write(next);
  return next;
}
