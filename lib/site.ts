export const site = {
  name: "VezeWire",
  legalName: "VezeWire Technologies Private Limited",
  tagline: "VEZEWIRE - Empowering Data Transmission",
  url: "https://vezewire.com",
  description:
    "VezeWire is a leading wire harness and cable harness manufacturer in Bengaluru, offering custom cable assembly and wire harness solutions in Bangalore.",
  logo: "/images/logo.png",
  isoBadge: "/images/iso-9001-2015-certified-company-vezewire.jpg",
  social: {
    facebook: "https://www.facebook.com/114129261179901",
    instagram: "https://www.instagram.com/vezewire",
    linkedin:
      "https://www.linkedin.com/company/vezewire-technologies-private-limited/",
    x: "https://www.x.com/vezewire",
    whatsapp: "https://wa.me/919880270087",
  },
  analytics: {
    gaId: "G-FQ6T6J0MH9",
    facebookPixel: "1008172397816042",
  },
} as const;

export const phones = [
  { label: "US +1 (279) 278-4126", href: "tel:12792784126", display: "+1 (279) 278-4126" },
  { label: "+91 9108045699", href: "tel:+919108045699", display: "+91 9108045699" },
  { label: "+91 9880270087", href: "tel:+919880270087", display: "+91 9880270087" },
] as const;

export const emails = [
  { label: "sales@vezewire.com", href: "mailto:sales@vezewire.com" },
  { label: "giri@vezewire.com", href: "mailto:giri@vezewire.com" },
  { label: "mp@vezewire.com", href: "mailto:mp@vezewire.com" },
] as const;

export const addresses = {
  headquarters: {
    label: "VezeWire Technologies Private Limited",
    lines: [
      "22/5, 16th main, Patel Pilla Reddy Road,Hosur Rd, AECS Layout, Singasandra, Bengaluru, Karnataka 560068, India",
    ],
    maps: "https://www.google.com/maps/search/?api=1&query=22/5%2C%2016th%20main%2C%20Patel%20Pilla%20Reddy%20Road%2C%20Hosur%20Rd%2C%20AECS%20Layout%2C%20Singasandra%2C%20Bengaluru%2C%20Karnataka%20560068",
  },
  development: {
    label: "Development Center",
    lines: [
      "37/1, 6th Main Rd, AECS Layout - A Block, Yellama Layout, Singasandra, Bengaluru, Karnataka 560068",
    ],
    maps: "https://www.google.com/maps/search/?api=1&query=37/1%2C%206th%20Main%20Rd%2C%20AECS%20Layout%20-%20A%20Block%2C%20Yellama%20Layout%2C%20Singasandra%2C%20Bengaluru%2C%20Karnataka%20560068",
  },
} as const;

export const hours = {
  openToday: "09:00 am – 06:00 pm",
  weekly: "Monday - Saturday: 9am - 6pm",
  note: "(Except Designated Holidays)",
};

export const industriesNav = [
  { href: "/drone-wiring-harness", label: "Drone Wiring harness" },
  { href: "/aerospace-industry", label: "Aerospace industry" },
  { href: "/defence-wiring-harness", label: "Defence Wiring Harness" },
  { href: "/medical-wiring-harness", label: "Medical Wiring Harness" },
  { href: "/power-panel-harness", label: "Power Panel Harness" },
  { href: "/solar-panel-wire-harness", label: "Solar Panel wire harness" },
  { href: "/agriculture-wire-harness", label: "Agriculture Wire harness" },
] as const;

export const productsNav = [
  { href: "/wire-harness-assembly", label: "Wire Harness Assembly" },
  { href: "/crimping-assembly", label: "Crimping Assembly" },
] as const;

export const mainNav = [
  { href: "/", label: "Home" },
  { href: "/about-us", label: "About Us" },
  { href: "/industries-we-serve", label: "Industries", children: industriesNav },
  { href: "/wire-harness-assembly", label: "Products", children: productsNav },
  { href: "/why-vezewire", label: "Why VEZEWIRE" },
  { href: "/contact-us", label: "Contact Us" },
  { href: "/blogs-1", label: "Blogs" },
  { href: "/industries-we-serve", label: "industries we serve" },
] as const;
